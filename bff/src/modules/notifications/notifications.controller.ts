import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  Request,
  UseGuards,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AuthService } from '../auth/auth.service';
import { NotificationsService } from './notifications.service';

@ApiTags('notifications')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('api/v1/notifications')
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
    private readonly authService: AuthService,
  ) {}

  private extractUserEmail(req: any): string {
    if (req?.user?.user) {
      return String(req.user.user);
    }
    const authHeader: string | undefined = req?.headers?.authorization;
    if (authHeader?.startsWith('Bearer ')) {
      const payload = this.authService.decodeToken(authHeader.slice(7));
      if (payload?.user) return payload.user;
    }
    throw new UnauthorizedException('Sesión inválida o ausente.');
  }

  private extractActiveRoleId(req: any, queryRoleId?: string): string | undefined {
    const headerVal = req?.headers?.['x-active-role-id'];
    const roleId = queryRoleId || (Array.isArray(headerVal) ? headerVal[0] : headerVal);
    return roleId ? String(roleId) : undefined;
  }

  @Get()
  @ApiOperation({ summary: 'Obtener alertas y notificaciones reales del ERP filtradas por RBAC' })
  async getNotifications(@Request() req: any, @Query('roleId') roleId?: string, @Query('refresh') refresh?: string) {
    const userEmail = this.extractUserEmail(req);
    const activeRoleId = this.extractActiveRoleId(req, roleId);
    const forceRefresh = refresh === '1' || refresh === 'true';
    const data = await this.notificationsService.getNotifications(userEmail, activeRoleId, forceRefresh);
    return { success: true, data };
  }

  @Post('read')
  @ApiOperation({ summary: 'Marcar una o varias notificaciones como leídas en PostgreSQL' })
  async markAsRead(
    @Request() req: any,
    @Body() body: { id?: string; ids?: string[] },
  ) {
    const userEmail = this.extractUserEmail(req);
    const ids = Array.isArray(body?.ids)
      ? body.ids
      : body?.id
        ? [body.id]
        : [];
    const data = await this.notificationsService.markAsRead(userEmail, ids);
    return { success: true, data };
  }

  @Post('read-all')
  @ApiOperation({ summary: 'Marcar todas las notificaciones visibles del usuario como leídas' })
  async markAllAsRead(
    @Request() req: any,
    @Body() body?: { ids?: string[] },
    @Query('roleId') roleId?: string,
  ) {
    const userEmail = this.extractUserEmail(req);
    const activeRoleId = this.extractActiveRoleId(req, roleId);
    const data = await this.notificationsService.markAllAsRead(
      userEmail,
      activeRoleId,
      body?.ids,
    );
    return { success: true, data };
  }
}
