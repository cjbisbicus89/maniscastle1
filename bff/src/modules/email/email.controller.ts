import {
  Controller,
  Get,
  Put,
  Post,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { EmailService } from './email.service';
import { EmailModulesConfig } from './entities/email-config.entity';

@ApiTags('Email')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('email')
export class EmailController {
  constructor(private readonly emailService: EmailService) {}

  @Get('config')
  @ApiOperation({ summary: 'Obtener configuración del Gestor de Correos (contraseña enmascarada)' })
  async getConfig() {
    const data = await this.emailService.getPublicConfig();
    return { success: true, data };
  }

  @Put('config')
  @ApiOperation({ summary: 'Actualizar configuración Gmail/SMTP e interruptores por módulo' })
  async updateConfig(
    @Body()
    body: {
      enabled?: boolean;
      provider?: 'gmail' | 'smtp' | 'resend';
      smtpHost?: string;
      smtpPort?: number;
      smtpSecure?: boolean;
      smtpUser?: string;
      smtpPass?: string;
      fromName?: string;
      fromEmail?: string;
      digestIntervalMinutes?: number;
      modules?: Partial<EmailModulesConfig>;
    },
  ) {
    const data = await this.emailService.updateConfig(body);
    return { success: true, data };
  }

  @Get('logs')
  @ApiOperation({ summary: 'Listar bandeja de salida e historial de correos' })
  async getLogs(
    @Query('module') module?: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const result = await this.emailService.getLogs({
      module,
      status,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
    });
    return { success: true, ...result };
  }

  @Post('test')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Enviar correo de prueba para validar conexión Gmail/SMTP' })
  async sendTest(@Body() body: { to?: string }) {
    return this.emailService.sendTestEmail(body?.to || '');
  }

  @Post('dispatch-queue')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Consolidar y enviar ahora mismo los correos agrupados en cola' })
  async dispatchQueue() {
    const data = await this.emailService.dispatchQueuedDigests();
    return { success: true, data };
  }

  @Post('logs/:id/retry')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reintentar envío de un correo fallido' })
  async retryLog(@Param('id') id: string) {
    return this.emailService.retryLog(id);
  }

  @Post('alerts/fefo-stock')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Ejecutar alerta de Lotes FEFO por vencer y Stock Bajo ahora' })
  async runFefoStockAlert(
    @Body() body?: { expiryDays?: number; lowStockThreshold?: number },
  ) {
    return this.emailService.runFefoAndLowStockAlert(body);
  }
}
