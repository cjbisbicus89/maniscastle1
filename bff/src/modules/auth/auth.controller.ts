import { Controller, Post, Body, Get, Request, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthSecurityService } from './auth-security.service';
import { ForgotPasswordDto, ResetPasswordDto } from './dto/auth-security.dto';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly authSecurityService: AuthSecurityService,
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
