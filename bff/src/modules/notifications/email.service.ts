import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';

export interface EmailTemplate {
  to: string;
  subject: string;
  template: string;
  data: Record<string, any>;
  from?: string;
  replyTo?: string;
}

export interface EmailResponse {
  success: boolean;
  messageId?: string;
  error?: string;
  provider: string;
}

/**
 * Email Service - Implementación real de envío de emails
 * Soporta múltiples providers (SMTP, SendGrid, AWS SES)
 */
@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly defaultProvider: string;
  private readonly providers: Map<string, any> = new Map();

  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService
  ) {
    this.defaultProvider = this.configService.get<string>('EMAIL_PROVIDER', 'smtp');
    this.initializeProviders();
  }

  /**
   * Inicializar providers de email configurados
   */
  private initializeProviders(): void {
    // SMTP Configuration
    if (this.configService.get('SMTP_HOST')) {
      this.providers.set('smtp', {
        host: this.configService.get('SMTP_HOST'),
        port: parseInt(this.configService.get('SMTP_PORT', '587')),
        secure: this.configService.get('SMTP_SECURE', 'false') === 'true',
        auth: {
          user: this.configService.get('SMTP_USER'),
          pass: this.configService.get('SMTP_PASS')
        }
      });
    }

    // SendGrid Configuration
    if (this.configService.get('SENDGRID_API_KEY')) {
      this.providers.set('sendgrid', {
        apiKey: this.configService.get('SENDGRID_API_KEY'),
        url: 'https://api.sendgrid.com/v3/mail/send'
      });
    }

    // AWS SES Configuration
    if (this.configService.get('AWS_SES_REGION') && this.configService.get('AWS_ACCESS_KEY_ID')) {
      this.providers.set('ses', {
        region: this.configService.get('AWS_SES_REGION'),
        accessKeyId: this.configService.get('AWS_ACCESS_KEY_ID'),
        secretAccessKey: this.configService.get('AWS_SECRET_ACCESS_KEY')
      });
    }

    this.logger.log(`Email providers initialized: ${Array.from(this.providers.keys()).join(', ')}`);
  }

  /**
   * Enviar email usando el provider por defecto o específico
   */
  async sendEmail(template: EmailTemplate, provider?: string): Promise<EmailResponse> {
    const selectedProvider = provider || this.defaultProvider;
    
    if (!this.providers.has(selectedProvider)) {
      return {
        success: false,
        error: `Provider ${selectedProvider} not configured`,
        provider: selectedProvider
      };
    }

    try {
      switch (selectedProvider) {
        case 'smtp':
          return await this.sendSMTP(template);
        case 'sendgrid':
          return await this.sendSendGrid(template);
        case 'ses':
          return await this.sendSES(template);
        default:
          throw new Error(`Unsupported provider: ${selectedProvider}`);
      }
    } catch (error) {
      this.logger.error(`Failed to send email via ${selectedProvider}:`, error);
      return {
        success: false,
        error: (error as Error).message,
        provider: selectedProvider
      };
    }
  }

  /**
   * Enviar email via SMTP (usando nodemailer)
   */
  private async sendSMTP(template: EmailTemplate): Promise<EmailResponse> {
    // Importar nodemailer dinámicamente para evitar errores si no está instalado
    const nodemailer = require('nodemailer');
    
    const smtpConfig = this.providers.get('smtp');
    const transporter = nodemailer.createTransporter(smtpConfig);

    const mailOptions = {
      from: template.from || this.configService.get('EMAIL_FROM', 'noreply@frutossecos.com'),
      to: template.to,
      subject: template.subject,
      html: this.renderTemplate(template.template, template.data),
      replyTo: template.replyTo
    };

    const result = await transporter.sendMail(mailOptions);
    
    return {
      success: true,
      messageId: result.messageId,
      provider: 'smtp'
    };
  }

  /**
   * Enviar email via SendGrid
   */
  private async sendSendGrid(template: EmailTemplate): Promise<EmailResponse> {
    const sendgridConfig = this.providers.get('sendgrid');
    
    const payload = {
      personalizations: [{
        to: [{ email: template.to }],
        subject: template.subject
      }],
      from: { email: template.from || this.configService.get('EMAIL_FROM', 'noreply@frutossecos.com') },
      content: [{
        type: 'text/html',
        value: this.renderTemplate(template.template, template.data)
      }]
    };

    const headers = {
      'Authorization': `Bearer ${sendgridConfig.apiKey}`,
      'Content-Type': 'application/json'
    };

    const response = await firstValueFrom(
      this.httpService.post(sendgridConfig.url, payload, { headers })
    );

    return {
      success: true,
      messageId: response.headers['x-message-id'],
      provider: 'sendgrid'
    };
  }

  /**
   * Enviar email via AWS SES
   */
  private async sendSES(template: EmailTemplate): Promise<EmailResponse> {
    // Importar AWS SDK dinámicamente
    const AWS = require('aws-sdk');
    
    const sesConfig = this.providers.get('ses');
    AWS.config.update({
      region: sesConfig.region,
      accessKeyId: sesConfig.accessKeyId,
      secretAccessKey: sesConfig.secretAccessKey
    });

    const ses = new AWS.SES();
    
    const params = {
      Destination: {
        ToAddresses: [template.to]
      },
      Message: {
        Body: {
          Html: {
            Charset: 'UTF-8',
            Data: this.renderTemplate(template.template, template.data)
          }
        },
        Subject: {
          Charset: 'UTF-8',
          Data: template.subject
        }
      },
      Source: template.from || this.configService.get('EMAIL_FROM', 'noreply@frutossecos.com')
    };

    const result = await ses.sendEmail(params).promise();
    
    return {
      success: true,
      messageId: result.MessageId,
      provider: 'ses'
    };
  }

  /**
   * Renderizar template con datos
   */
  private renderTemplate(templateName: string, data: Record<string, any>): string {
    const templates: Record<string, string> = {
      'welcome-email': `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <title>Bienvenido a ERP Frutos Secos</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 0; padding: 20px; background-color: #f5f5f5; }
            .container { max-width: 600px; margin: 0 auto; background-color: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
            .header { text-align: center; margin-bottom: 30px; }
            .logo { font-size: 24px; color: #4CAF50; font-weight: bold; }
            .content { line-height: 1.6; color: #333; }
            .button { display: inline-block; padding: 12px 30px; background-color: #4CAF50; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0; }
            .footer { text-align: center; margin-top: 30px; color: #666; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div class="logo">🥜 ERP Frutos Secos</div>
              <h1>Bienvenido {{fullName}}!</h1>
            </div>
            <div class="content">
              <p>Tu cuenta ha sido creada exitosamente en ERP Frutos Secos.</p>
              <p>Email: <strong>{{email}}</strong></p>
              <p>Tipo de usuario: <strong>{{userType}}</strong></p>
              <p>Ya puedes comenzar a usar el sistema:</p>
              <p style="text-align: center;">
                <a href="{{loginUrl}}" class="button">Iniciar Sesión</a>
              </p>
              <p>Si tienes alguna pregunta, no dudes en contactarnos.</p>
            </div>
            <div class="footer">
              <p>&copy; 2026 ERP Frutos Secos. Todos los derechos reservados.</p>
            </div>
          </div>
        </body>
        </html>
      `,
      'password-reset': `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <title>Restablecimiento de Contraseña</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 0; padding: 20px; background-color: #f5f5f5; }
            .container { max-width: 600px; margin: 0 auto; background-color: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
            .header { text-align: center; margin-bottom: 30px; }
            .logo { font-size: 24px; color: #4CAF50; font-weight: bold; }
            .content { line-height: 1.6; color: #333; }
            .button { display: inline-block; padding: 12px 30px; background-color: #FF9800; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0; }
            .footer { text-align: center; margin-top: 30px; color: #666; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div class="logo">🥜 ERP Frutos Secos</div>
              <h1>Restablecimiento de Contraseña</h1>
            </div>
            <div class="content">
              <p>Hola {{fullName}},</p>
              <p>Recibimos una solicitud para restablecer tu contraseña.</p>
              <p>Haz clic en el siguiente enlace para crear una nueva contraseña:</p>
              <p style="text-align: center;">
                <a href="{{resetUrl}}" class="button">Restablecer Contraseña</a>
              </p>
              <p>Este enlace expirará en 24 horas.</p>
              <p>Si no solicitaste este cambio, ignora este email.</p>
            </div>
            <div class="footer">
              <p>&copy; 2026 ERP Frutos Secos. Todos los derechos reservados.</p>
            </div>
          </div>
        </body>
        </html>
      `,
      'user-disabled': `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <title>Cuenta Deshabilitada</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 0; padding: 20px; background-color: #f5f5f5; }
            .container { max-width: 600px; margin: 0 auto; background-color: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
            .header { text-align: center; margin-bottom: 30px; }
            .logo { font-size: 24px; color: #8D6E63; font-weight: bold; }
            .content { line-height: 1.6; color: #333; }
            .warning { background-color: #fff3cd; border: 1px solid #ffeaa7; padding: 15px; border-radius: 5px; margin: 20px 0; }
            .footer { text-align: center; margin-top: 30px; color: #666; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div class="logo">🥜 ERP Frutos Secos</div>
              <h1>Cuenta Deshabilitada</h1>
            </div>
            <div class="content">
              <p>Hola {{fullName}},</p>
              <div class="warning">
                <strong>Tu cuenta ha sido deshabilitada.</strong><br>
                Razón: {{reason}}
              </div>
              <p>Si crees que esto es un error, por favor contacta al administrador.</p>
              <p>Fecha de deshabilitación: {{disabledDate}}</p>
            </div>
            <div class="footer">
              <p>&copy; 2026 ERP Frutos Secos. Todos los derechos reservados.</p>
            </div>
          </div>
        </body>
        </html>
      `
    };

    let template = templates[templateName] || `
      <h1>{{title}}</h1>
      <p>{{message}}</p>
    `;

    // Reemplazar variables en el template
    Object.keys(data).forEach(key => {
      const regex = new RegExp(`{{${key}}}`, 'g');
      template = template.replace(regex, data[key] || '');
    });

    return template;
  }

  /**
   * Verificar conexión con provider
   */
  async testConnection(provider?: string): Promise<{ success: boolean; message: string }> {
    const selectedProvider = provider || this.defaultProvider;
    
    if (!this.providers.has(selectedProvider)) {
      return {
        success: false,
        message: `Provider ${selectedProvider} not configured`
      };
    }

    try {
      const testTemplate: EmailTemplate = {
        to: this.configService.get('EMAIL_TEST_TO', 'test@frutossecos.com'),
        subject: 'Test Connection',
        template: 'welcome-email',
        data: {
          fullName: 'Test User',
          email: 'test@frutossecos.com',
          userType: 'System User',
          loginUrl: 'http://localhost:3000/login'
        }
      };

      const result = await this.sendEmail(testTemplate, selectedProvider);
      
      return {
        success: result.success,
        message: result.success ? 
          `Connection successful to ${selectedProvider}` : 
          `Connection failed: ${result.error}`
      };
    } catch (error) {
      return {
        success: false,
        message: `Connection test failed: ${(error as Error).message}`
      };
    }
  }

  /**
   * Obtener providers configurados
   */
  getConfiguredProviders(): string[] {
    return Array.from(this.providers.keys());
  }
}
