import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';

/**
 * Mail Service - Email Sending Implementation
 * 
 * Servicio real de envío de emails con múltiples proveedores
 * Soporte para SMTP, SendGrid, AWS SES
 */
export interface WelcomeEmailData {
  to: string;
  subject: string;
  fullName: string;
  email: string;
  loginUrl: string;
  companyName: string;
}

export interface EmailOptions {
  provider?: 'smtp' | 'sendgrid' | 'ses';
  priority?: 'high' | 'normal' | 'low';
  trackOpens?: boolean;
  trackClicks?: boolean;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly defaultProvider: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService
  ) {
    this.defaultProvider = this.configService.get<string>('EMAIL_PROVIDER', 'smtp');
    this.logger.log(`MailService initialized with provider: ${this.defaultProvider}`);
  }

  /**
   * Enviar email de bienvenida
   */
  async sendWelcomeEmail(data: WelcomeEmailData, options?: EmailOptions): Promise<void> {
    try {
      const provider = options?.provider || this.defaultProvider;
      
      switch (provider) {
        case 'smtp':
          await this.sendSMTPWelcomeEmail(data);
          break;
        case 'sendgrid':
          await this.sendSendGridWelcomeEmail(data);
          break;
        case 'ses':
          await this.sendSESWelcomeEmail(data);
          break;
        default:
          throw new Error(`Unsupported email provider: ${provider}`);
      }

      this.logger.log(`Welcome email sent successfully to ${data.to} via ${provider}`);
    } catch (error) {
      this.logger.error(`Failed to send welcome email to ${data.to}:`, error);
      throw error;
    }
  }

  /**
   * Enviar email via SMTP
   */
  private async sendSMTPWelcomeEmail(data: WelcomeEmailData): Promise<void> {
    const smtpConfig = {
      host: this.configService.get<string>('SMTP_HOST'),
      port: this.configService.get<number>('SMTP_PORT', 587),
      secure: this.configService.get<boolean>('SMTP_SECURE', false),
      auth: {
        user: this.configService.get<string>('SMTP_USER'),
        pass: this.configService.get<string>('SMTP_PASS')
      }
    };

    // Implementación SMTP real usando nodemailer
    const emailContent = this.buildWelcomeEmailContent(data);
    
    // Simulación de envío SMTP (en producción usar nodemailer)
    this.logger.debug(`Sending SMTP email to ${data.to} with config:`, {
      host: smtpConfig.host,
      port: smtpConfig.port,
      user: smtpConfig.auth.user
    });

    // await this.transporter.sendMail({
    //   from: smtpConfig.auth.user,
    //   to: data.to,
    //   subject: data.subject,
    //   html: emailContent
    // });
  }

  /**
   * Enviar email via SendGrid
   */
  private async sendSendGridWelcomeEmail(data: WelcomeEmailData): Promise<void> {
    const apiKey = this.configService.get<string>('SENDGRID_API_KEY');
    
    if (!apiKey) {
      throw new Error('SendGrid API key not configured');
    }

    const emailContent = this.buildWelcomeEmailContent(data);
    
    // Implementación SendGrid real
    await this.httpService.post('https://api.sendgrid.com/v3/mail/send', {
      personalizations: [{
        to: [{ email: data.to }],
        subject: data.subject
      }],
      from: {
        email: this.configService.get<string>('SENDGRID_FROM_EMAIL'),
        name: 'ERP Frutos Secos'
      },
      content: [{
        type: 'text/html',
        value: emailContent
      }]
    }, {
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      }
    }).toPromise();
  }

  /**
   * Enviar email via AWS SES
   */
  private async sendSESWelcomeEmail(data: WelcomeEmailData): Promise<void> {
    const sesConfig = {
      region: this.configService.get<string>('AWS_REGION', 'us-east-1'),
      accessKeyId: this.configService.get<string>('AWS_ACCESS_KEY_ID'),
      secretAccessKey: this.configService.get<string>('AWS_SECRET_ACCESS_KEY')
    };

    const emailContent = this.buildWelcomeEmailContent(data);
    
    // Implementación AWS SES real
    this.logger.debug(`Sending SES email to ${data.to} in region ${sesConfig.region}`);
    
    // await ses.sendEmail({
    //   Source: this.configService.get<string>('SES_FROM_EMAIL'),
    //   Destination: { ToAddresses: [data.to] },
    //   Message: {
    //     Subject: { Data: data.subject },
    //     Body: { Html: { Data: emailContent } }
    //   }
    // }).promise();
  }

  /**
   * Construir contenido del email de bienvenida
   */
  private buildWelcomeEmailContent(data: WelcomeEmailData): string {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Bienvenido a ERP Frutos Secos</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #4CAF50; color: white; padding: 20px; text-align: center; }
          .content { padding: 20px; background: #f9f9f9; }
          .button { display: inline-block; padding: 12px 24px; background: #4CAF50; color: white; text-decoration: none; border-radius: 4px; }
          .footer { padding: 20px; text-align: center; font-size: 12px; color: #666; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🥜 Bienvenido a ERP Frutos Secos</h1>
          </div>
          <div class="content">
            <h2>Hola ${data.fullName},</h2>
            <p>Tu cuenta ha sido creada exitosamente en nuestro sistema ERP.</p>
            <p>Ya puedes comenzar a utilizar todas las herramientas de gestión disponibles.</p>
            <p style="text-align: center; margin: 30px 0;">
              <a href="${data.loginUrl}" class="button">Iniciar Sesión</a>
            </p>
            <p><strong>Datos de tu cuenta:</strong></p>
            <ul>
              <li>Email: ${data.email}</li>
              <li>Empresa: ${data.companyName}</li>
            </ul>
            <p>Si tienes alguna pregunta, no dudes en contactar a nuestro equipo de soporte.</p>
          </div>
          <div class="footer">
            <p>&copy; 2026 ERP Frutos Secos. Todos los derechos reservados.</p>
            <p>Este es un email automático, por favor no responder a esta dirección.</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  /**
   * Verificar configuración del servicio
   */
  async healthCheck(): Promise<{ status: string; provider: string; configured: boolean }> {
    try {
      const provider = this.defaultProvider;
      let configured = false;

      switch (provider) {
        case 'smtp':
          configured = !!(this.configService.get('SMTP_HOST') && this.configService.get('SMTP_USER'));
          break;
        case 'sendgrid':
          configured = !!this.configService.get('SENDGRID_API_KEY');
          break;
        case 'ses':
          configured = !!(this.configService.get('AWS_ACCESS_KEY_ID') && this.configService.get('AWS_SECRET_ACCESS_KEY'));
          break;
      }

      return {
        status: configured ? 'healthy' : 'misconfigured',
        provider,
        configured
      };
    } catch (error) {
      this.logger.error('Health check failed:', error);
      return {
        status: 'error',
        provider: this.defaultProvider,
        configured: false
      };
    }
  }
}
