import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as path from 'path';
import * as sharp from 'sharp';
import { Resend } from 'resend';
import { buildProfessionalOrderEmail } from './templates/professional-order.template';

@Injectable()
export class EmailService implements OnModuleInit {
  private readonly logger = new Logger(EmailService.name);
  private resend: Resend;
  private isConfigured: boolean = false;
  private defaultFromEmail: string;
  private logoBase64: string = '';

  constructor(private configService: ConfigService) {
    const apiKey = this.configService.get<string>('RESEND_API_KEY');
    this.defaultFromEmail = this.configService.get<string>('RESEND_FROM_EMAIL') || 'no-reply@frutossecos.erp';

    if (apiKey) {
      this.resend = new Resend(apiKey);
      this.isConfigured = true;
      this.logger.log('🚀 Resend Email Service configured successfully.');
    } else {
      this.logger.warn('⚠️ RESEND_API_KEY is not defined. Emails will only be logged, not sent.');
    }
  }

  async onModuleInit() {
    try {
      const logoPath = path.resolve('C:/ERP/frontend/public/logo-real.png');
      const compressedBuffer = await sharp(logoPath)
        .resize(200, null, { withoutEnlargement: true })
        .png({ compressionLevel: 9 })
        .toBuffer();
      this.logoBase64 = `data:image/png;base64,${compressedBuffer.toString('base64')}`;
      this.logger.log(`✅ Logo cargado y comprimido (${Math.round(compressedBuffer.length / 1024)}KB).`);
    } catch (err) {
      this.logger.warn(`⚠️ No se pudo cargar el logo: ${err.message}. Los correos se enviarán sin logo.`);
      this.logoBase64 = '';
    }
  }

  async sendOrderNotification(
    to: string,
    data: {
      orderId: string;
      customerName: string;
      status: string;
      itemsCount: number;
      totalAmount: number;
      items?: any[];
      shippingAddress?: string;
      deliveryDate?: string;
    },
  ) {
    const subject = `🥜 Novedades de tu Orden ${data.orderId} - ERP Frutos Secos`;
    
    try {
      this.logger.debug('Building professional HTML email template...');
      const htmlString = buildProfessionalOrderEmail(data, this.logoBase64);
      this.logger.debug('Email template ready');
      return this.sendEmail(to, subject, htmlString);
    } catch (error) {
      this.logger.error(`Error building email template: ${error.message}`);
      throw error;
    }
  }

  /**
   * Universal method to send emails via Resend
   */
  private async sendEmail(to: string, subject: string, html: string) {
    if (!this.isConfigured) {
      this.logger.log(`📧 [MOCK EMAIL] To: ${to} | Subject: ${subject}`);
      // Dev mode: return success even if not sent
      return { success: true, message: 'Mock email logged (no API key configured)' };
    }

    try {
      this.logger.debug(`Sending email to ${to}...`);
      
      const { data, error } = await this.resend.emails.send({
        from: this.defaultFromEmail,
        to: [to],
        subject,
        html,
      });

      if (error) {
        this.logger.error(`❌ Failed to send email to ${to}: ${error.message}`);
        throw new Error(`Email sending failed: ${error.message}`);
      }

      this.logger.log(`✅ Email sent successfully to ${to} (ID: ${data?.id})`);
      return { success: true, data };
    } catch (error) {
      this.logger.error(`Exception while sending email: ${error.message}`);
      throw error;
    }
  }
}
