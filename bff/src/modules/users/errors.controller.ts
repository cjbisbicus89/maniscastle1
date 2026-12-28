import { Controller, Post, Body, HttpCode, HttpStatus, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

interface ErrorLogRequest {
  error: {
    message: string;
    stack?: string;
    name: string;
  };
  errorInfo?: {
    componentStack?: string;
  };
  timestamp: string;
  userAgent: string;
  url: string;
  source?: string;
}

@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@ApiTags('errors')
@Controller('api/v1/errors')
export class ErrorsController {
  private readonly logger = console;

  @Post('log')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Log client-side error' })
  @ApiResponse({ status: 200, description: 'Error logged successfully' })
  async logError(@Body() errorData: ErrorLogRequest): Promise<{ success: boolean }> {
    try {
      // Log estructurado para fácil análisis
      this.logger.error('Client-side error logged:', {
        timestamp: errorData.timestamp,
        source: errorData.source || 'unknown',
        error: {
          name: errorData.error.name,
          message: errorData.error.message,
          stack: errorData.error.stack
        },
        context: {
          userAgent: errorData.userAgent,
          url: errorData.url,
          componentStack: errorData.errorInfo?.componentStack
        }
      });

      // En producción, enviar a servicio externo (Sentry, LogRocket, etc.)
      if (process.env.NODE_ENV === 'production') {
        await this.sendToExternalService(errorData);
      }

      return { success: true };
    } catch (error) {
      this.logger.error('Failed to log client error:', error);
      return { success: false };
    }
  }

  private async sendToExternalService(errorData: ErrorLogRequest): Promise<void> {
    // TODO: Integrar con servicio externo de logging
    // Ejemplo: Sentry, LogRocket, Datadog, etc.
    
    // Ejemplo con Sentry (requiere @sentry/node)
    /*
    import * as Sentry from '@sentry/node';
    
    Sentry.captureException(new Error(errorData.error.message), {
      tags: {
        source: errorData.source || 'frontend'
      },
      extra: {
        userAgent: errorData.userAgent,
        url: errorData.url,
        stack: errorData.error.stack,
        componentStack: errorData.errorInfo?.componentStack
      }
    });
    */
    
    // Ejemplo con webhook genérico
    if (process.env.ERROR_WEBHOOK_URL) {
      try {
        await fetch(process.env.ERROR_WEBHOOK_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(errorData)
        });
      } catch (webhookError) {
        this.logger.error('Failed to send error to webhook:', webhookError);
      }
    }
  }
}
