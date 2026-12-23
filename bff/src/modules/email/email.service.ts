import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as path from 'path';
import * as fs from 'fs';
import * as sharp from 'sharp';
import * as nodemailer from 'nodemailer';
import { Resend } from 'resend';
import { buildProfessionalOrderEmail } from './templates/professional-order.template';
import {
  DEFAULT_EMAIL_MODULES,
  EmailConfigEntity,
  EmailModuleKey,
  EmailModulesConfig,
} from './entities/email-config.entity';
import { EmailLogEntity, EmailLogStatus } from './entities/email-log.entity';

const MODULE_LABELS: Record<EmailModuleKey, string> = {
  compras: 'Compras',
  produccion: 'Producción',
  inventario: 'Inventario',
  ventas: 'Ventas y Facturación',
  calidad: 'Calidad y Lotes FEFO',
  auditoria: 'Auditoría y Seguridad',
};

export interface ModuleEmailEventPayload {
  module: EmailModuleKey;
  eventKey: string;
  title: string;
  summary: string;
  referenceId?: string;
  actor?: string;
}

@Injectable()
export class EmailService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(EmailService.name);
  private resend: Resend | null = null;
  private defaultFromEmail: string;
  private logoBase64: string = '';
  private digestTimer: NodeJS.Timeout | null = null;
  private isDispatchingQueue = false;

  constructor(
    private readonly configService: ConfigService,
    @InjectRepository(EmailConfigEntity)
    private readonly configRepo: Repository<EmailConfigEntity>,
    @InjectRepository(EmailLogEntity)
    private readonly logRepo: Repository<EmailLogEntity>,
  ) {
    const apiKey = this.configService.get<string>('RESEND_API_KEY');
    this.defaultFromEmail =
      this.configService.get<string>('RESEND_FROM_EMAIL') ||
      this.configService.get<string>('SMTP_USER') ||
      'no-reply@maniscastle.local';

    if (apiKey) {
      this.resend = new Resend(apiKey);
    }
  }

  async onModuleInit() {
    await this.loadLogo();
    await this.ensureConfig();

    // Revisar cola agrupada cada 60 segundos para evitar saturar la bandeja
    this.digestTimer = setInterval(() => {
      this.checkAndDispatchDueDigests().catch((err) => {
        this.logger.warn(`Digest scheduler error: ${err?.message || err}`);
      });
    }, 60_000);
  }

  onModuleDestroy() {
    if (this.digestTimer) {
      clearInterval(this.digestTimer);
      this.digestTimer = null;
    }
  }

  private async loadLogo() {
    const candidates = [
      path.resolve(process.cwd(), 'assets', 'logo-real.png'),
      path.resolve(__dirname, '..', '..', '..', 'assets', 'logo-real.png'),
      path.resolve(process.cwd(), '..', 'frontend', 'public', 'logo-real.png'),
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate)) {
        try {
          const compressedBuffer = await sharp(candidate)
            .resize(180, null, { withoutEnlargement: true })
            .png({ compressionLevel: 9 })
            .toBuffer();
          this.logoBase64 = `data:image/png;base64,${compressedBuffer.toString('base64')}`;
          this.logger.log(
            `Logo cargado para correos desde ${candidate} (${Math.round(compressedBuffer.length / 1024)}KB).`,
          );
          return;
        } catch (err: any) {
          this.logger.warn(`No se pudo procesar logo ${candidate}: ${err?.message}`);
        }
      }
    }
    this.logoBase64 = '';
  }

  private mergeModules(raw?: Partial<EmailModulesConfig> | null): EmailModulesConfig {
    const base = structuredClone(DEFAULT_EMAIL_MODULES);
    if (!raw || typeof raw !== 'object') return base;
    for (const key of Object.keys(base) as EmailModuleKey[]) {
      const incoming = raw[key];
      if (incoming) {
        base[key] = {
          enabled: typeof incoming.enabled === 'boolean' ? incoming.enabled : base[key].enabled,
          mode: incoming.mode === 'immediate' || incoming.mode === 'digest' ? incoming.mode : base[key].mode,
          recipients: Array.isArray(incoming.recipients)
            ? incoming.recipients.map((r) => String(r || '').trim()).filter(Boolean)
            : base[key].recipients,
        };
      }
    }
    return base;
  }

  async ensureConfig(): Promise<EmailConfigEntity> {
    let cfg = await this.configRepo.findOne({ where: { id: 'default' } });
    if (!cfg) {
      cfg = this.configRepo.create({
        id: 'default',
        enabled: true,
        provider: 'gmail',
        smtpHost: this.configService.get<string>('SMTP_HOST') || 'smtp.gmail.com',
        smtpPort: Number(this.configService.get<string>('SMTP_PORT') || 465),
        smtpSecure: true,
        smtpUser: this.configService.get<string>('SMTP_USER') || '',
        smtpPass: this.configService.get<string>('SMTP_PASS') || '',
        fromName: "Mani's Castle ERP",
        fromEmail: this.configService.get<string>('SMTP_USER') || '',
        digestIntervalMinutes: 30,
        modules: structuredClone(DEFAULT_EMAIL_MODULES),
      });
      await this.configRepo.save(cfg);
    } else {
      cfg.modules = this.mergeModules(cfg.modules);
    }
    return cfg;
  }

  async getPublicConfig() {
    const cfg = await this.ensureConfig();
    const hasSmtpPass = Boolean(cfg.smtpPass?.trim() || this.configService.get<string>('SMTP_PASS'));
    const hasResendKey = Boolean(this.configService.get<string>('RESEND_API_KEY'));
    return {
      enabled: cfg.enabled,
      provider: cfg.provider,
      smtpHost: cfg.smtpHost,
      smtpPort: cfg.smtpPort,
      smtpSecure: cfg.smtpSecure,
      smtpUser: cfg.smtpUser,
      hasPassword: hasSmtpPass,
      hasResendKey,
      fromName: cfg.fromName,
      fromEmail: cfg.fromEmail || cfg.smtpUser,
      digestIntervalMinutes: cfg.digestIntervalMinutes,
      modules: this.mergeModules(cfg.modules),
      updatedAt: cfg.updatedAt,
    };
  }

  async updateConfig(payload: {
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
  }) {
    const cfg = await this.ensureConfig();

    if (typeof payload.enabled === 'boolean') cfg.enabled = payload.enabled;
    if (payload.provider) cfg.provider = payload.provider;
    if (payload.provider === 'gmail') {
      cfg.smtpHost = 'smtp.gmail.com';
      cfg.smtpPort = Number(payload.smtpPort || 465);
      cfg.smtpSecure = cfg.smtpPort === 465;
    } else {
      if (payload.smtpHost !== undefined) cfg.smtpHost = payload.smtpHost.trim();
      if (payload.smtpPort !== undefined) cfg.smtpPort = Number(payload.smtpPort) || 587;
      if (typeof payload.smtpSecure === 'boolean') cfg.smtpSecure = payload.smtpSecure;
    }

    if (payload.smtpUser !== undefined) cfg.smtpUser = payload.smtpUser.trim();
    // Solo sobrescribir contraseña si se envió una nueva real (no vacía ni máscara)
    if (
      typeof payload.smtpPass === 'string' &&
      payload.smtpPass.trim().length > 0 &&
      !payload.smtpPass.includes('••••')
    ) {
      cfg.smtpPass = payload.smtpPass.replace(/\s+/g, '');
    }
    if (payload.fromName !== undefined) cfg.fromName = payload.fromName.trim() || "Mani's Castle ERP";
    if (payload.fromEmail !== undefined) cfg.fromEmail = payload.fromEmail.trim();
    if (payload.digestIntervalMinutes !== undefined) {
      cfg.digestIntervalMinutes = Math.max(5, Math.min(1440, Number(payload.digestIntervalMinutes) || 30));
    }
    if (payload.modules) {
      cfg.modules = this.mergeModules(payload.modules);
    }

    await this.configRepo.save(cfg);
    return this.getPublicConfig();
  }

  async getLogs(query: {
    module?: string;
    status?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(5, Number(query.limit) || 20));
    const qb = this.logRepo.createQueryBuilder('log').orderBy('log.createdAt', 'DESC');

    if (query.module && query.module !== 'ALL') {
      qb.andWhere('log.module = :module', { module: query.module });
    }
    if (query.status && query.status !== 'ALL') {
      qb.andWhere('log.status = :status', { status: query.status });
    }

    const [items, total] = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    const [sentCount, queuedCount, failedCount, mockedCount] = await Promise.all([
      this.logRepo.count({ where: { status: 'SENT' } }),
      this.logRepo.count({ where: { status: 'QUEUED' } }),
      this.logRepo.count({ where: { status: 'FAILED' } }),
      this.logRepo.count({ where: { status: 'MOCKED' } }),
    ]);

    return {
      data: items.map((l) => ({
        id: l.id,
        module: l.module,
        eventKey: l.eventKey,
        recipient: l.recipient,
        subject: l.subject,
        summaryText: l.summaryText,
        mode: l.mode,
        status: l.status,
        errorMessage: l.errorMessage,
        providerMessageId: l.providerMessageId,
        sentAt: l.sentAt,
        createdAt: l.createdAt,
      })),
      total,
      page,
      limit,
      stats: {
        sent: sentCount,
        queued: queuedCount,
        failed: failedCount,
        mocked: mockedCount,
      },
    };
  }

  /**
   * Notifica un evento operativo respetando el interruptor individual del módulo
   * y su modo (inmediato vs resumen agrupado anti-spam).
   */
  async notifyModuleEvent(payload: ModuleEmailEventPayload): Promise<{
    queued: number;
    sent: number;
    skippedReason?: string;
  }> {
    const cfg = await this.ensureConfig();
    if (!cfg.enabled) {
      return { queued: 0, sent: 0, skippedReason: 'Gestor de correos desactivado globalmente' };
    }

    const rule = cfg.modules[payload.module];
    if (!rule || !rule.enabled) {
      return { queued: 0, sent: 0, skippedReason: `Módulo ${payload.module} desactivado` };
    }

    const recipients = (rule.recipients || []).filter((r) => r.includes('@'));
    if (recipients.length === 0) {
      return { queued: 0, sent: 0, skippedReason: `Sin destinatarios configurados para ${payload.module}` };
    }

    const moduleLabel = MODULE_LABELS[payload.module] || payload.module;
    const subject = `[Mani's Castle · ${moduleLabel}] ${payload.title}`;
    const html = this.buildEventHtml({
      moduleLabel,
      title: payload.title,
      summary: payload.summary,
      referenceId: payload.referenceId,
      actor: payload.actor,
    });

    if (rule.mode === 'digest') {
      const entries = recipients.map((recipient) =>
        this.logRepo.create({
          module: payload.module,
          eventKey: payload.eventKey,
          recipient,
          subject,
          summaryText: `${payload.title}${payload.referenceId ? ` (${payload.referenceId})` : ''}: ${payload.summary}`,
          htmlBody: html,
          mode: 'digest',
          status: 'QUEUED',
          errorMessage: null,
          sentAt: null,
        }),
      );
      await this.logRepo.save(entries);
      return { queued: entries.length, sent: 0 };
    }

    let sent = 0;
    for (const recipient of recipients) {
      const result = await this.deliverRawEmail(cfg, recipient, subject, html);
      await this.logRepo.save(
        this.logRepo.create({
          module: payload.module,
          eventKey: payload.eventKey,
          recipient,
          subject,
          summaryText: payload.summary,
          htmlBody: html,
          mode: 'immediate',
          status: result.status,
          errorMessage: result.errorMessage || null,
          providerMessageId: result.messageId || null,
          sentAt: result.status === 'SENT' || result.status === 'MOCKED' ? new Date() : null,
        }),
      );
      if (result.status === 'SENT' || result.status === 'MOCKED') sent++;
    }

    return { queued: 0, sent };
  }

  async checkAndDispatchDueDigests(): Promise<void> {
    if (this.isDispatchingQueue) return;
    const cfg = await this.ensureConfig();
    if (!cfg.enabled) return;

    const oldestQueued = await this.logRepo.findOne({
      where: { status: 'QUEUED' },
      order: { createdAt: 'ASC' },
    });
    if (!oldestQueued) return;

    const ageMinutes = (Date.now() - new Date(oldestQueued.createdAt).getTime()) / 60_000;
    if (ageMinutes >= Math.max(5, cfg.digestIntervalMinutes || 30)) {
      await this.dispatchQueuedDigests();
    }
  }

  /**
   * Agrupa todos los correos QUEUED por (módulo + destinatario) en 1 solo correo resumen.
   */
  async dispatchQueuedDigests(): Promise<{
    processedItems: number;
    emailsDispatched: number;
    failed: number;
  }> {
    if (this.isDispatchingQueue) {
      return { processedItems: 0, emailsDispatched: 0, failed: 0 };
    }
    this.isDispatchingQueue = true;
    try {
      const cfg = await this.ensureConfig();
      const queued = await this.logRepo.find({
        where: { status: 'QUEUED' },
        order: { createdAt: 'ASC' },
      });

      if (queued.length === 0) {
        return { processedItems: 0, emailsDispatched: 0, failed: 0 };
      }

      const groups = new Map<string, EmailLogEntity[]>();
      for (const item of queued) {
        const key = `${item.module}::${item.recipient}`;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key)!.push(item);
      }

      let emailsDispatched = 0;
      let failed = 0;

      for (const [, items] of groups.entries()) {
        const first = items[0];
        const moduleLabel =
          MODULE_LABELS[first.module as EmailModuleKey] || first.module;
        const subject = `[Mani's Castle · ${moduleLabel}] Resumen de actividad (${items.length} ${items.length === 1 ? 'evento' : 'eventos'})`;
        const html = this.buildDigestHtml(moduleLabel, items);

        const result = await this.deliverRawEmail(cfg, first.recipient, subject, html);
        const now = new Date();
        for (const row of items) {
          row.status = result.status;
          row.errorMessage = result.errorMessage || null;
          row.providerMessageId = result.messageId || null;
          row.sentAt = result.status === 'SENT' || result.status === 'MOCKED' ? now : null;
        }
        await this.logRepo.save(items);

        if (result.status === 'FAILED') failed++;
        else emailsDispatched++;
      }

      return {
        processedItems: queued.length,
        emailsDispatched,
        failed,
      };
    } finally {
      this.isDispatchingQueue = false;
    }
  }

  async sendTestEmail(to: string) {
    const cfg = await this.ensureConfig();
    const cleanTo = (to || cfg.smtpUser || '').trim();
    if (!cleanTo || !cleanTo.includes('@')) {
      throw new Error('Ingresa un correo destinatario válido para la prueba.');
    }

    const subject = "Prueba de conexión · Gestor de Correos Mani's Castle ERP";
    const html = this.buildEventHtml({
      moduleLabel: 'Prueba de Conexión',
      title: '¡Conexión configurada correctamente!',
      summary: `Este es un correo de verificación enviado desde el Gestor de Correos de Mani's Castle ERP usando el proveedor ${cfg.provider.toUpperCase()}.`,
      referenceId: 'TEST-SMTP',
      actor: cfg.smtpUser || 'Sistema ERP',
    });

    const result = await this.deliverRawEmail(cfg, cleanTo, subject, html);
    const saved = await this.logRepo.save(
      this.logRepo.create({
        module: 'sistema',
        eventKey: 'test_email',
        recipient: cleanTo,
        subject,
        summaryText: 'Correo de prueba manual desde el Gestor de Correos',
        htmlBody: html,
        mode: 'immediate',
        status: result.status,
        errorMessage: result.errorMessage || null,
        providerMessageId: result.messageId || null,
        sentAt: result.status === 'SENT' || result.status === 'MOCKED' ? new Date() : null,
      }),
    );

    return {
      success: result.status !== 'FAILED',
      status: result.status,
      delivered: result.status === 'SENT',
      message:
        result.status === 'SENT'
          ? `Correo de prueba enviado exitosamente a ${cleanTo}.`
          : result.status === 'MOCKED'
            ? `Guardado en modo simulación (falta ingresar tu correo Gmail y Contraseña de Aplicación para envío real).`
            : `Error al enviar: ${result.errorMessage}`,
      logId: saved.id,
    };
  }

  async retryLog(logId: string) {
    const log = await this.logRepo.findOne({ where: { id: logId } });
    if (!log) {
      throw new Error('Registro de correo no encontrado.');
    }
    const cfg = await this.ensureConfig();
    const html =
      log.htmlBody ||
      this.buildEventHtml({
        moduleLabel: log.module,
        title: log.subject,
        summary: log.summaryText || log.subject,
      });

    const result = await this.deliverRawEmail(cfg, log.recipient, log.subject, html);
    log.status = result.status;
    log.errorMessage = result.errorMessage || null;
    log.providerMessageId = result.messageId || null;
    log.sentAt = result.status === 'SENT' || result.status === 'MOCKED' ? new Date() : null;
    await this.logRepo.save(log);

    return {
      success: result.status !== 'FAILED',
      status: result.status,
      errorMessage: result.errorMessage,
    };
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
    const cfg = await this.ensureConfig();
    const subject = `Novedades de tu Orden ${data.orderId} - Mani's Castle ERP`;
    const htmlString = buildProfessionalOrderEmail(data, this.logoBase64);
    const result = await this.deliverRawEmail(cfg, to, subject, htmlString);
    await this.logRepo.save(
      this.logRepo.create({
        module: 'ventas',
        eventKey: 'order_notification',
        recipient: to,
        subject,
        summaryText: `Orden ${data.orderId} (${data.status}) - ${data.customerName}`,
        htmlBody: htmlString,
        mode: 'immediate',
        status: result.status,
        errorMessage: result.errorMessage || null,
        providerMessageId: result.messageId || null,
        sentAt: result.status === 'SENT' || result.status === 'MOCKED' ? new Date() : null,
      }),
    );
    return { success: result.status !== 'FAILED', status: result.status };
  }

  async sendPasswordResetEmail(
    to: string,
    code: string,
    expiresMinutes: number,
  ): Promise<{ success: boolean; delivered: boolean; message?: string }> {
    const cfg = await this.ensureConfig();
    const subject = "Recuperación de contraseña - Mani's Castle ERP";
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px; background: #ffffff;">
        ${this.logoBase64 ? `<div style="margin-bottom: 16px;"><img src="${this.logoBase64}" alt="Mani's Castle" style="height: 40px;" /></div>` : ''}
        <h2 style="color: #047857; margin-top: 0;">Mani's Castle · ERP Frutos Secos</h2>
        <p style="color: #374151; font-size: 14px;">
          Recibimos una solicitud para restablecer la contraseña de tu cuenta.
        </p>
        <p style="color: #374151; font-size: 14px;">
          Ingresa el siguiente código de verificación en la pantalla de recuperación:
        </p>
        <div style="text-align: center; margin: 24px 0; padding: 16px; background: #f0fdf4; border: 1px dashed #059669; border-radius: 10px;">
          <span style="font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #065f46;">${code}</span>
        </div>
        <p style="color: #6b7280; font-size: 12px;">
          Este código vence en <strong>${expiresMinutes} minutos</strong>. Si no solicitaste este cambio, puedes ignorar este correo.
        </p>
      </div>
    `;

    const result = await this.deliverRawEmail(cfg, to, subject, html);
    await this.logRepo.save(
      this.logRepo.create({
        module: 'auditoria',
        eventKey: 'password_reset',
        recipient: to,
        subject,
        summaryText: `Código de recuperación enviado a ${to}`,
        htmlBody: html,
        mode: 'immediate',
        status: result.status,
        errorMessage: result.errorMessage || null,
        providerMessageId: result.messageId || null,
        sentAt: result.status === 'SENT' || result.status === 'MOCKED' ? new Date() : null,
      }),
    );

    return {
      success: result.status !== 'FAILED',
      delivered: result.status === 'SENT',
      message:
        result.status === 'SENT'
          ? 'Código enviado por correo electrónico.'
          : result.status === 'MOCKED'
            ? 'Correo registrado en modo local (configura Gmail en Gestor de Correos para envío real).'
            : result.errorMessage,
    };
  }

  private async deliverRawEmail(
    cfg: EmailConfigEntity,
    to: string,
    subject: string,
    html: string,
  ): Promise<{ status: EmailLogStatus; messageId?: string; errorMessage?: string }> {
    const smtpUser = cfg.smtpUser?.trim() || this.configService.get<string>('SMTP_USER') || '';
    const smtpPass = cfg.smtpPass?.trim() || this.configService.get<string>('SMTP_PASS') || '';
    const fromEmail = cfg.fromEmail?.trim() || smtpUser || this.defaultFromEmail;
    const fromHeader = cfg.fromName ? `"${cfg.fromName}" <${fromEmail}>` : fromEmail;

    // 1. Gmail / SMTP via Nodemailer
    if (cfg.provider === 'gmail' || cfg.provider === 'smtp') {
      if (!smtpUser || !smtpPass) {
        this.logger.log(`[MOCK EMAIL] To: ${to} | Subject: ${subject}`);
        return { status: 'MOCKED' };
      }

      try {
        const transporter = nodemailer.createTransport({
          host: cfg.provider === 'gmail' ? 'smtp.gmail.com' : cfg.smtpHost || 'smtp.gmail.com',
          port: Number(cfg.smtpPort || 465),
          secure: cfg.provider === 'gmail' ? Number(cfg.smtpPort || 465) === 465 : Boolean(cfg.smtpSecure),
          auth: {
            user: smtpUser,
            pass: smtpPass,
          },
          connectionTimeout: 12_000,
          greetingTimeout: 10_000,
        });

        const info = await transporter.sendMail({
          from: fromHeader,
          to,
          subject,
          html,
        });

        this.logger.log(`Correo enviado vía ${cfg.provider.toUpperCase()} a ${to} (ID: ${info.messageId})`);
        return { status: 'SENT', messageId: info.messageId };
      } catch (err: any) {
        const msg = err?.message || 'Error desconocido al conectar con SMTP';
        this.logger.error(`Error SMTP enviando a ${to}: ${msg}`);
        return { status: 'FAILED', errorMessage: msg };
      }
    }

    // 2. Resend fallback
    if (cfg.provider === 'resend' && this.resend) {
      try {
        const { data, error } = await this.resend.emails.send({
          from: fromHeader,
          to: [to],
          subject,
          html,
        });
        if (error) {
          return { status: 'FAILED', errorMessage: error.message };
        }
        return { status: 'SENT', messageId: data?.id };
      } catch (err: any) {
        return { status: 'FAILED', errorMessage: err?.message || 'Error Resend' };
      }
    }

    this.logger.log(`[MOCK EMAIL] To: ${to} | Subject: ${subject}`);
    return { status: 'MOCKED' };
  }

  private buildEventHtml(params: {
    moduleLabel: string;
    title: string;
    summary: string;
    referenceId?: string;
    actor?: string;
  }) {
    const timestamp = new Date().toLocaleString('es-CO', {
      timeZone: 'America/Bogota',
    });
    return `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 580px; margin: 0 auto; padding: 24px; background: #f8fafc;">
        <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px;">
          ${this.logoBase64 ? `<div style="margin-bottom: 14px;"><img src="${this.logoBase64}" alt="Mani's Castle" style="height: 42px;" /></div>` : ''}
          <div style="display: inline-block; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #047857; background: #ecfdf5; border: 1px solid #a7f3d0; padding: 3px 10px; border-radius: 999px;">
            ${params.moduleLabel}
          </div>
          <h2 style="margin: 12px 0 8px; font-size: 18px; color: #0f172a;">${params.title}</h2>
          <p style="margin: 0 0 16px; font-size: 14px; line-height: 1.5; color: #334155;">${params.summary}</p>
          <div style="border-top: 1px solid #e2e8f0; padding-top: 12px; font-size: 12px; color: #64748b;">
            ${params.referenceId ? `<div><strong>Documento:</strong> ${params.referenceId}</div>` : ''}
            ${params.actor ? `<div><strong>Registrado por:</strong> ${params.actor}</div>` : ''}
            <div><strong>Fecha:</strong> ${timestamp}</div>
          </div>
        </div>
      </div>
    `;
  }

  private buildDigestHtml(moduleLabel: string, items: EmailLogEntity[]) {
    const rowsHtml = items
      .map((item) => {
        const time = new Date(item.createdAt).toLocaleTimeString('es-CO', {
          hour: '2-digit',
          minute: '2-digit',
          timeZone: 'America/Bogota',
        });
        return `
          <tr>
            <td style="padding: 10px 12px; border-bottom: 1px solid #f1f5f9; font-size: 12px; color: #64748b; white-space: nowrap;">${time}</td>
            <td style="padding: 10px 12px; border-bottom: 1px solid #f1f5f9; font-size: 13px; color: #0f172a;">${item.summaryText || item.subject}</td>
          </tr>
        `;
      })
      .join('');

    return `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 640px; margin: 0 auto; padding: 24px; background: #f8fafc;">
        <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px;">
          ${this.logoBase64 ? `<div style="margin-bottom: 14px;"><img src="${this.logoBase64}" alt="Mani's Castle" style="height: 42px;" /></div>` : ''}
          <div style="display: inline-block; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #047857; background: #ecfdf5; border: 1px solid #a7f3d0; padding: 3px 10px; border-radius: 999px;">
            Resumen Agrupado · ${moduleLabel}
          </div>
          <h2 style="margin: 12px 0 6px; font-size: 18px; color: #0f172a;">
            ${items.length} ${items.length === 1 ? 'novedad registrada' : 'novedades registradas'} en ${moduleLabel}
          </h2>
          <p style="margin: 0 0 16px; font-size: 13px; color: #64748b;">
            Este resumen consolida automáticamente las solicitudes recientes para evitar múltiples correos sueltos.
          </p>
          <table style="width: 100%; border-collapse: collapse; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden;">
            <thead>
              <tr style="background: #f8fafc;">
                <th style="padding: 8px 12px; text-align: left; font-size: 11px; text-transform: uppercase; color: #64748b;">Hora</th>
                <th style="padding: 8px 12px; text-align: left; font-size: 11px; text-transform: uppercase; color: #64748b;">Detalle</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>
    `;
  }
}
