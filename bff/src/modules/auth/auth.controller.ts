import { Controller, Post, Body, Get, Request, UnauthorizedException, UseGuards } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthSecurityService } from './auth-security.service';
import { ForgotPasswordDto, ResetPasswordDto } from './dto/auth-security.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { UserManagementService } from '../users/services/user-management.service';
import { AuditService } from '../users/services/audit.service';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly authSecurityService: AuthSecurityService,
    private readonly userManagementService: UserManagementService,
    private readonly auditService: AuditService,
  ) {}

  @Post('login')
  @ApiOperation({ summary: 'User login con control de máximo de intentos' })
  @ApiResponse({ status: 201, description: 'Login successful' })
  @ApiResponse({ status: 401, description: 'Invalid credentials with remaining attempts' })
  @ApiResponse({ status: 423, description: 'Account temporarily locked' })
  async login(@Body() loginDto: { email: string; password: string }) {
    return this.authService.login({
      usr: loginDto.email,
      pwd: loginDto.password,
    });
  }

  @Post('forgot-password')
  @ApiOperation({ summary: 'Solicitar código de recuperación de contraseña por correo electrónico' })
  @ApiResponse({ status: 201, description: 'Código de recuperación enviado' })
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authSecurityService.requestPasswordReset(dto.email);
  }

  @Post('reset-password')
  @ApiOperation({ summary: 'Restablecer contraseña en ERPNext usando el código enviado por correo' })
  @ApiResponse({ status: 201, description: 'Contraseña restablecida correctamente' })
  async resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authSecurityService.confirmPasswordReset(dto.email, dto.code, dto.newPassword);
  }

  @UseGuards(JwtAuthGuard)
  @Post('admin/recovery-code')
  @ApiOperation({ summary: 'Administrador: generar y enviar código de recuperación de 6 dígitos para un usuario' })
  async adminGenerateRecoveryCode(@Body() body: { email: string }) {
    return this.authSecurityService.adminGenerateRecoveryCode(body?.email);
  }

  @UseGuards(JwtAuthGuard)
  @Post('admin/temporary-password')
  @ApiOperation({ summary: 'Administrador: asignar contraseña temporal directa y desbloquear cuenta' })
  async adminSetTemporaryPassword(@Body() body: { email: string; newPassword: string }) {
    return this.authSecurityService.adminSetTemporaryPassword(body?.email, body?.newPassword);
  }

  @Get('me')
  @ApiOperation({ summary: 'Get current user' })
  @ApiResponse({ status: 200, description: 'User retrieved successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getCurrentUser(@Request() req) {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) {
      throw new UnauthorizedException('No token provided');
    }

    const payload = this.authService.decodeToken(token);
    if (!payload || !payload.user) {
      throw new UnauthorizedException('Invalid token');
    }

    return this.authService.getCurrentUser(payload);
  }

  @Get('profile')
  @ApiOperation({ summary: 'Obtener perfil completo real del usuario autenticado (sin datos técnicos sensibles)' })
  async getCurrentProfile(@Request() req) {
    const token = req.headers.authorization?.replace('Bearer ', '');
    if (!token) {
      throw new UnauthorizedException('No token provided');
    }

    const payload = this.authService.decodeToken(token);
    if (!payload || !payload.user) {
      throw new UnauthorizedException('Invalid token');
    }

    let erpUser: any = null;
    try {
      erpUser = await this.userManagementService.getUser(payload.user);
    } catch {
      // Fallback a los datos del token si ERPNext no responde
    }

    // Buscar foto automática si aún no tiene foto guardada
    let avatarUrl = erpUser?.user_image || '';
    const emailForLookup = erpUser?.email || payload.user;
    if (!avatarUrl && emailForLookup && emailForLookup.includes('@')) {
      try {
        const lookup = await this.userManagementService.lookupAvatarByEmail(emailForLookup, true);
        if (lookup.found && lookup.url) {
          avatarUrl = lookup.url;
        }
      } catch {
        // Silencioso
      }
    }

    // Consultar actividad real reciente del usuario
    let recentActivitiesCount = 0;
    let todayLoginsCount = 0;
    let recentActivities: any[] = [];
    try {
      const activityRes = await this.auditService.getActivityLogs({
        user: erpUser?.name || payload.user,
        limit: 20,
      });
      recentActivities = Array.isArray(activityRes?.data) ? activityRes.data : [];
      recentActivitiesCount = activityRes?.total || recentActivities.length;
      const todayPrefix = new Date().toISOString().slice(0, 10);
      todayLoginsCount = recentActivities.filter(
        (a) =>
          String(a.creation || '').startsWith(todayPrefix) &&
          String(a.operation || '').toLowerCase().includes('login'),
      ).length;
    } catch {
      // Silencioso
    }

    const fullName =
      `${erpUser?.first_name || ''} ${erpUser?.last_name || ''}`.trim() ||
      erpUser?.full_name ||
      payload.fullName ||
      payload.user;

    return {
      success: true as const,
      data: {
        email: erpUser?.email || payload.user,
        username: erpUser?.username || erpUser?.name || payload.user,
        fullName,
        image: avatarUrl || undefined,
        enabled: erpUser ? Boolean(erpUser.enabled) : true,
        phone: erpUser?.phone || '',
        mobileNo: erpUser?.mobile_no || '',
        location: erpUser?.location || '',
        language: erpUser?.language || 'es',
        timeZone: erpUser?.time_zone || 'America/Bogota',
        twoFactorAuth: Boolean(erpUser?.two_factor_auth),
        simultaneousSessions: Number(erpUser?.simultaneous_sessions) || 1,
        lastLogin: erpUser?.last_login || null,
        lastActive: erpUser?.last_active || null,
        lastIp: erpUser?.last_ip || null,
        activityStats: {
          totalOperations: recentActivitiesCount,
          todayLogins: todayLoginsCount,
          recent: recentActivities.slice(0, 5),
        },
      },
    };
  }

  @Post('logout')
  @ApiOperation({ summary: 'User logout' })
  @ApiResponse({ status: 201, description: 'Logout successful' })
  async logout(@Request() req) {
    const token = req.headers.authorization?.replace('Bearer ', '');
    let sid = '';

    if (token) {
      const payload = this.authService.decodeToken(token);
      sid = payload?.sid || '';
    }

    return this.authService.logout(sid);
  }
}
