import {
  Injectable,
  Logger,
  BadRequestException,
  UnauthorizedException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { DataSource, IsNull, Repository } from 'typeorm';
import * as crypto from 'crypto';
import { AuthLoginAttemptEntity } from './entities/auth-login-attempt.entity';
import { AuthPasswordResetEntity } from './entities/auth-password-reset.entity';
import { ErpNextClientService } from '../users/erpnext/erpnext-client.service';
import { EmailService } from '../email/email.service';

const HTTP_STATUS_LOCKED = 423;

@Injectable()
export class AuthSecurityService {
  private readonly logger = new Logger(AuthSecurityService.name);
  private readonly maxLoginAttempts: number;
  private readonly lockoutMinutes: number;
  private readonly resetTtlMinutes: number;

  constructor(
    @InjectRepository(AuthLoginAttemptEntity)
    private readonly attemptRepo: Repository<AuthLoginAttemptEntity>,
    @InjectRepository(AuthPasswordResetEntity)
    private readonly resetRepo: Repository<AuthPasswordResetEntity>,
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
    private readonly erpNextClient: ErpNextClientService,
    private readonly emailService: EmailService,
  ) {
    this.maxLoginAttempts = Number(this.configService.get('MAX_LOGIN_ATTEMPTS') || 5);
    this.lockoutMinutes = Number(this.configService.get('LOGIN_LOCKOUT_MINUTES') || 15);
    this.resetTtlMinutes = Number(this.configService.get('RESET_CODE_TTL_MINUTES') || 15);
  }

  private normalizeIdentifier(identifier: string): string {
    return (identifier || '').trim().toLowerCase();
  }

  private hashCode(code: string): string {
    return crypto.createHash('sha256').update(code.trim()).digest('hex');
  }

  private maskEmail(email: string): string {
    const [user, domain] = email.split('@');
    if (!domain) return email;
    const visible = user.length <= 2 ? user[0] || '*' : user.slice(0, 2);
    return `${visible}***@${domain}`;
  }

  // ============================================================================
  // CONTROL DE MÁXIMO DE INTENTOS FALLIDOS
  // ============================================================================

  async assertNotLocked(identifier: string): Promise<void> {
    const key = this.normalizeIdentifier(identifier);
    if (!key) return;

    const record = await this.attemptRepo.findOne({
      select: ['id', 'erpnextUserEmail', 'failedAttempts', 'lockedUntil'],
      where: { erpnextUserEmail: key },
    });

    if (!record || !record.lockedUntil) return;

    const now = new Date();
    if (record.lockedUntil > now) {
      const remainingMs = record.lockedUntil.getTime() - now.getTime();
      const remainingMinutes = Math.max(1, Math.ceil(remainingMs / 60000));
      throw new HttpException(
        {
          statusCode: HTTP_STATUS_LOCKED,
          error: 'AccountLocked',
          locked: true,
          remainingAttempts: 0,
          maxAttempts: this.maxLoginAttempts,
          remainingMinutes,
          lockedUntil: record.lockedUntil.toISOString(),
          message: `Acceso bloqueado temporalmente tras superar el máximo de ${this.maxLoginAttempts} intentos fallidos. Intenta nuevamente en ${remainingMinutes} minuto(s) o recupera tu contraseña por correo.`,
        },
        HTTP_STATUS_LOCKED,
      );
    }

    // El bloqueo expiró: reiniciar contador
    record.failedAttempts = 0;
    record.lockedUntil = null;
    await this.attemptRepo.save(record);
  }

  async recordFailedLoginAttempt(identifier: string): Promise<never> {
    const key = this.normalizeIdentifier(identifier);
    const now = new Date();

    let record = await this.attemptRepo.findOne({
      where: { erpnextUserEmail: key },
    });

    if (!record) {
      record = this.attemptRepo.create({
        erpnextUserEmail: key,
        failedAttempts: 0,
        lockedUntil: null,
        lastAttemptAt: now,
      });
    }

    // Si existía un bloqueo ya vencido, empezar desde 0
    if (record.lockedUntil && record.lockedUntil <= now) {
      record.failedAttempts = 0;
      record.lockedUntil = null;
    }

    record.failedAttempts += 1;
    record.lastAttemptAt = now;

    if (record.failedAttempts >= this.maxLoginAttempts) {
      const lockedUntil = new Date(now.getTime() + this.lockoutMinutes * 60 * 1000);
      record.lockedUntil = lockedUntil;
      await this.attemptRepo.save(record);

      this.logger.warn(
        `Usuario ${key} bloqueado por ${this.lockoutMinutes} min tras ${record.failedAttempts} intentos fallidos`,
      );

      throw new HttpException(
        {
          statusCode: HTTP_STATUS_LOCKED,
          error: 'AccountLocked',
          locked: true,
          failedAttempts: record.failedAttempts,
          remainingAttempts: 0,
          maxAttempts: this.maxLoginAttempts,
          remainingMinutes: this.lockoutMinutes,
          lockedUntil: lockedUntil.toISOString(),
          message: `Has alcanzado el máximo de ${this.maxLoginAttempts} intentos fallidos. Tu acceso quedó bloqueado por ${this.lockoutMinutes} minutos. Puedes restablecer tu contraseña por correo electrónico.`,
        },
        HTTP_STATUS_LOCKED,
      );
    }

    await this.attemptRepo.save(record);
    const remainingAttempts = Math.max(0, this.maxLoginAttempts - record.failedAttempts);

    throw new UnauthorizedException({
      statusCode: HttpStatus.UNAUTHORIZED,
      error: 'InvalidCredentials',
      locked: false,
      failedAttempts: record.failedAttempts,
      remainingAttempts,
      maxAttempts: this.maxLoginAttempts,
      message: `Usuario o contraseña incorrectos. Te ${remainingAttempts === 1 ? 'queda 1 intento' : `quedan ${remainingAttempts} intentos`} antes del bloqueo temporal.`,
    });
  }

  async resetLoginAttempts(identifier: string): Promise<void> {
    const key = this.normalizeIdentifier(identifier);
    if (!key) return;
    const record = await this.attemptRepo.findOne({
      where: { erpnextUserEmail: key },
    });
    if (record && (record.failedAttempts > 0 || record.lockedUntil)) {
      record.failedAttempts = 0;
      record.lockedUntil = null;
      record.lastAttemptAt = new Date();
      await this.attemptRepo.save(record);
    }
  }

  // ============================================================================
  // RECUPERACIÓN DE CONTRASEÑA POR CORREO ELECTRÓNICO
  // ============================================================================

  private async resolveErpNextUser(
    identifier: string,
  ): Promise<{ name: string; email: string; fullName: string } | null> {
    const clean = identifier.trim();
    try {
      const direct = await this.erpNextClient.get('User', clean, {
        fields: ['name', 'email', 'full_name', 'enabled'],
      });
      const u = direct?.data;
      if (u && u.enabled !== 0) {
        return {
          name: u.name || clean,
          email: u.email || clean,
          fullName: u.full_name || u.name || clean,
        };
      }
    } catch {
      // Buscar por lista filtrada por correo
    }

    try {
      const list = await this.erpNextClient.get('User', {
        fields: ['name', 'email', 'full_name', 'enabled'],
        filters: JSON.stringify([['email', '=', clean]]),
        limit_page_length: 1,
      });
      const found = Array.isArray(list?.data) ? list.data[0] : null;
      if (found && found.enabled !== 0) {
        return {
          name: found.name,
          email: found.email || found.name,
          fullName: found.full_name || found.name,
        };
      }
    } catch (err) {
      this.logger.warn(`Error buscando usuario en ERPNext: ${(err as Error).message}`);
    }

    return null;
  }

  async requestPasswordReset(identifier: string) {
    const clean = (identifier || '').trim();
    if (!clean) {
      throw new BadRequestException('Debes ingresar tu correo electrónico o usuario');
    }

    const erpUser = await this.resolveErpNextUser(clean);
    if (!erpUser) {
      throw new BadRequestException(
        'No encontramos un usuario activo en el ERP con ese correo o nombre de usuario.',
      );
    }

    const deliveryEmail = erpUser.email.includes('@') ? erpUser.email : clean;
    if (!deliveryEmail.includes('@')) {
      throw new BadRequestException(
        'Este usuario no tiene un correo electrónico configurado en ERPNext para recibir el código.',
      );
    }

    const code = String(crypto.randomInt(100000, 999999));
    const codeHash = this.hashCode(code);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + this.resetTtlMinutes * 60 * 1000);
    const normalizedKey = this.normalizeIdentifier(erpUser.name);

    await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(AuthPasswordResetEntity);
      // Invalidar códigos previos aún no usados
      await repo.update(
        { erpnextUserEmail: normalizedKey, usedAt: IsNull() },
        { usedAt: now },
      );

      await repo.save(
        repo.create({
          erpnextUserEmail: normalizedKey,
          deliveryEmail,
          codeHash,
          expiresAt,
          usedAt: null,
          attempts: 0,
        }),
      );
    });

    const mailResult = await this.emailService.sendPasswordResetEmail(
      deliveryEmail,
      code,
      this.resetTtlMinutes,
    );

    const isDevMode = this.configService.get('NODE_ENV') !== 'production' && !mailResult.delivered;

    return {
      success: true,
      message: mailResult.delivered
        ? `Enviamos un código de verificación de 6 dígitos a ${this.maskEmail(deliveryEmail)}.`
        : `Código de recuperación generado para ${this.maskEmail(deliveryEmail)} (modo local sin RESEND_API_KEY).`,
      deliveryEmailMasked: this.maskEmail(deliveryEmail),
      expiresInMinutes: this.resetTtlMinutes,
      deliveredByEmail: mailResult.delivered,
      ...(isDevMode ? { devCode: code } : {}),
    };
  }

  async confirmPasswordReset(identifier: string, code: string, newPassword: string) {
    const clean = (identifier || '').trim();
    const erpUser = await this.resolveErpNextUser(clean);
    if (!erpUser) {
      throw new BadRequestException('Usuario no encontrado en el ERP.');
    }

    const normalizedKey = this.normalizeIdentifier(erpUser.name);
    const now = new Date();

    const latestReset = await this.resetRepo.findOne({
      where: { erpnextUserEmail: normalizedKey, usedAt: IsNull() },
      order: { createdAt: 'DESC' },
    });

    if (!latestReset) {
      throw new BadRequestException(
        'No existe una solicitud de recuperación activa. Solicita un nuevo código.',
      );
    }

    if (latestReset.expiresAt <= now) {
      latestReset.usedAt = now;
      await this.resetRepo.save(latestReset);
      throw new BadRequestException(
        'El código de verificación ha expirado. Solicita uno nuevo.',
      );
    }

    if (latestReset.attempts >= 5) {
      latestReset.usedAt = now;
      await this.resetRepo.save(latestReset);
      throw new BadRequestException(
        'Superaste el máximo de intentos para este código. Solicita un código nuevo.',
      );
    }

    if (latestReset.codeHash !== this.hashCode(code)) {
      latestReset.attempts += 1;
      await this.resetRepo.save(latestReset);
      const left = Math.max(0, 5 - latestReset.attempts);
      throw new BadRequestException(
        `El código de verificación es incorrecto. Te quedan ${left} intento(s) con este código.`,
      );
    }

    // Actualizar contraseña en ERPNext (fuente única de verdad - 🔴_CRITICAL.md)
    try {
      await this.erpNextClient.update('User', erpUser.name, {
        new_password: newPassword,
      });
    } catch (error) {
      this.logger.error(`Error actualizando contraseña en ERPNext: ${(error as Error).message}`);
      throw new BadRequestException(
        'No se pudo actualizar la contraseña en ERPNext. Verifica que cumpla la política de seguridad (mínimo 6-8 caracteres).',
      );
    }

    // Transacción atómica: marcar código usado y desbloquear intentos fallidos
    await this.dataSource.transaction(async (manager) => {
      const resetManagerRepo = manager.getRepository(AuthPasswordResetEntity);
      const attemptManagerRepo = manager.getRepository(AuthLoginAttemptEntity);

      await resetManagerRepo.update({ id: latestReset.id }, { usedAt: now });

      const keysToUnlock = Array.from(
        new Set([normalizedKey, this.normalizeIdentifier(clean), this.normalizeIdentifier(erpUser.email)]),
      );
      for (const k of keysToUnlock) {
        await attemptManagerRepo.update(
          { erpnextUserEmail: k },
          { failedAttempts: 0, lockedUntil: null, lastAttemptAt: now },
        );
      }
    });

    this.logger.log(`Contraseña restablecida correctamente para ${erpUser.name}`);

    return {
      success: true,
      message: '¡Contraseña actualizada correctamente! Tu cuenta ha sido desbloqueada y ya puedes iniciar sesión.',
    };
  }

  // ============================================================================
  // RECUPERACIÓN ASISTIDA POR ADMINISTRADOR
  // ============================================================================

  /**
   * Genera un código de recuperación de 6 dígitos para un usuario (envía correo si
   * RESEND_API_KEY está configurada y entrega el código al Administrador para soporte directo).
   */
  async adminGenerateRecoveryCode(identifier: string) {
    const clean = (identifier || '').trim();
    if (!clean) {
      throw new BadRequestException('Debes indicar el correo o usuario.');
    }

    const erpUser = await this.resolveErpNextUser(clean);
    if (!erpUser) {
      throw new BadRequestException(
        'No encontramos un usuario activo en el sistema con ese correo o identificador.',
      );
    }

    const deliveryEmail = erpUser.email.includes('@') ? erpUser.email : clean;
    const code = String(crypto.randomInt(100000, 999999));
    const codeHash = this.hashCode(code);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + this.resetTtlMinutes * 60 * 1000);
    const normalizedKey = this.normalizeIdentifier(erpUser.name);

    await this.dataSource.transaction(async (manager) => {
      const repo = manager.getRepository(AuthPasswordResetEntity);
      await repo.update(
        { erpnextUserEmail: normalizedKey, usedAt: IsNull() },
        { usedAt: now },
      );
      await repo.save(
        repo.create({
          erpnextUserEmail: normalizedKey,
          deliveryEmail,
          codeHash,
          expiresAt,
          usedAt: null,
          attempts: 0,
        }),
      );
    });

    let delivered = false;
    if (deliveryEmail.includes('@')) {
      const mailResult = await this.emailService.sendPasswordResetEmail(
        deliveryEmail,
        code,
        this.resetTtlMinutes,
      );
      delivered = Boolean(mailResult.delivered);
    }

    this.logger.log(
      `[ADMIN-RECOVERY] Código generado para ${erpUser.email} (enviado por correo: ${delivered})`,
    );

    return {
      success: true,
      data: {
        userName: erpUser.fullName,
        userEmail: erpUser.email,
        recoveryCode: code,
        expiresInMinutes: this.resetTtlMinutes,
        deliveredByEmail: delivered,
        message: delivered
          ? `Código de 6 dígitos enviado al correo ${deliveryEmail} y disponible para entrega directa.`
          : `Código de 6 dígitos generado (correo saliente no configurado en .env; entrégalo directamente al usuario).`,
      },
    };
  }

  /**
   * Asigna una contraseña temporal directamente en ERPNext y desbloquea la cuenta
   * si estaba bloqueada por intentos fallidos.
   */
  async adminSetTemporaryPassword(identifier: string, newPassword: string) {
    const clean = (identifier || '').trim();
    const pwd = String(newPassword || '').trim();
    if (!clean) {
      throw new BadRequestException('Debes indicar el correo o usuario.');
    }
    if (pwd.length < 6) {
      throw new BadRequestException('La contraseña temporal debe tener al menos 6 caracteres.');
    }

    const erpUser = await this.resolveErpNextUser(clean);
    if (!erpUser) {
      throw new BadRequestException(
        'No encontramos un usuario activo en el sistema con ese correo o identificador.',
      );
    }

    try {
      await this.erpNextClient.update('User', erpUser.name, {
        new_password: pwd,
      });
    } catch (error) {
      this.logger.error(
        `Error asignando contraseña temporal en ERPNext para ${erpUser.name}: ${(error as Error).message}`,
      );
      throw new BadRequestException(
        'No se pudo actualizar la contraseña en ERPNext. Verifica que cumpla la política de complejidad (mínimo 6-8 caracteres, letras y números).',
      );
    }

    const now = new Date();
    const normalizedKey = this.normalizeIdentifier(erpUser.name);

    await this.dataSource.transaction(async (manager) => {
      const resetManagerRepo = manager.getRepository(AuthPasswordResetEntity);
      const attemptManagerRepo = manager.getRepository(AuthLoginAttemptEntity);

      await resetManagerRepo.update(
        { erpnextUserEmail: normalizedKey, usedAt: IsNull() },
        { usedAt: now },
      );

      const keysToUnlock = Array.from(
        new Set([
          normalizedKey,
          this.normalizeIdentifier(clean),
          this.normalizeIdentifier(erpUser.email),
        ]),
      );
      for (const k of keysToUnlock) {
        await attemptManagerRepo.update(
          { erpnextUserEmail: k },
          { failedAttempts: 0, lockedUntil: null, lastAttemptAt: now },
        );
      }
    });

    this.logger.log(`[ADMIN-RECOVERY] Contraseña temporal asignada y cuenta desbloqueada para ${erpUser.email}`);

    return {
      success: true,
      data: {
        userEmail: erpUser.email,
        unlocked: true,
        message: `Contraseña temporal actualizada para ${erpUser.email} y cuenta desbloqueada.`,
      },
    };
  }
}
