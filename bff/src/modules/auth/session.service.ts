import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CacheService } from '../users/services/cache.service';
import { EventBusService } from '../events/event-bus.service';

export interface SessionData {
  sessionId: string;
  userEmail: string;
  deviceInfo?: {
    userAgent: string;
    ip: string;
    device: string;
    browser: string;
    os: string;
  };
  loginTime: Date;
  lastActivity: Date;
  expiresAt: Date;
  isActive: boolean;
  location?: {
    country?: string;
    city?: string;
    timezone?: string;
  };
}

export interface SessionConfig {
  timeout: number; // minutos
  maxConcurrentSessions: number;
  allowMultipleDevices: boolean;
  requireReauthAfter: number; // minutos
  trackDeviceChanges: boolean;
  enableGeolocation: boolean;
}

/**
 * Session Management Service - Gestión real de sesiones
 * Control de timeout, dispositivos concurrentes, invalidación real
 */
@Injectable()
export class SessionService {
  private readonly logger = new Logger(SessionService.name);
  private readonly config: SessionConfig;

  constructor(
    private readonly configService: ConfigService,
    private readonly cacheService: CacheService,
    private readonly eventBus: EventBusService
  ) {
    this.config = {
      timeout: parseInt(this.configService.get('SESSION_TIMEOUT', '120')), // 2 horas default
      maxConcurrentSessions: parseInt(this.configService.get('MAX_CONCURRENT_SESSIONS', '3')),
      allowMultipleDevices: this.configService.get('ALLOW_MULTIPLE_DEVICES', 'true') === 'true',
      requireReauthAfter: parseInt(this.configService.get('REAUTH_AFTER', '480')), // 8 horas
      trackDeviceChanges: this.configService.get('TRACK_DEVICE_CHANGES', 'true') === 'true',
      enableGeolocation: this.configService.get('ENABLE_GEOLOCATION', 'false') === 'true'
    };

    // Iniciar cleanup de sesiones expiradas
    this.startSessionCleanup();
  }

  /**
   * Crear nueva sesión para usuario
   */
  async createSession(
    userEmail: string,
    deviceInfo: SessionData['deviceInfo'],
    location?: SessionData['location']
  ): Promise<SessionData> {
    try {
      // Verificar límite de sesiones concurrentes
      await this.checkSessionLimit(userEmail);

      const sessionId = this.generateSessionId();
      const now = new Date();
      const expiresAt = new Date(now.getTime() + this.config.timeout * 60000);

      const sessionData: SessionData = {
        sessionId,
        userEmail,
        deviceInfo,
        loginTime: now,
        lastActivity: now,
        expiresAt,
        isActive: true,
        location
      };

      // Guardar sesión en caché
      await this.cacheService.set(`session:${sessionId}`, sessionData, this.config.timeout * 60);

      // Guardar referencia de sesiones del usuario
      const userSessions = await this.getUserSessions(userEmail);
      userSessions.push(sessionId);
      await this.cacheService.set(`user_sessions:${userEmail}`, userSessions, this.config.timeout * 60);

      // Publicar evento de sesión creada
      await this.eventBus.publishUserEvent({
        type: 'session_created',
        payload: {
          userEmail,
          sessionId,
          deviceInfo,
          loginTime: now.toISOString(),
          expiresAt: expiresAt.toISOString(),
          triggered_by: 'system'
        }
      });

      this.logger.log(`Session created for user ${userEmail}: ${sessionId}`);
      return sessionData;
    } catch (error) {
      this.logger.error(`Failed to create session for ${userEmail}:`, error);
      throw error;
    }
  }

  /**
   * Obtener sesión por ID
   */
  async getSession(sessionId: string): Promise<SessionData | null> {
    try {
      const session = await this.cacheService.get(`session:${sessionId}`);
      
      if (!session) {
        return null;
      }

      // Verificar si la sesión está expirada
      if (new Date() > new Date(session.expiresAt)) {
        await this.invalidateSession(sessionId, 'expired');
        return null;
      }

      // Actualizar last activity
      session.lastActivity = new Date();
      await this.cacheService.set(`session:${sessionId}`, session, this.config.timeout * 60);

      return session;
    } catch (error) {
      this.logger.error(`Failed to get session ${sessionId}:`, error);
      return null;
    }
  }

  /**
   * Invalidar sesión específica
   */
  async invalidateSession(sessionId: string, reason: string = 'manual'): Promise<boolean> {
    try {
      const session = await this.cacheService.get(`session:${sessionId}`);
      
      if (!session) {
        return false;
      }

      // Marcar como inactiva
      session.isActive = false;
      session.expiresAt = new Date(); // Expirar inmediatamente

      // Actualizar caché
      await this.cacheService.set(`session:${sessionId}`, session, 60);

      // Remover de sesiones activas del usuario
      const userSessions = await this.getUserSessions(session.userEmail);
      const updatedSessions = userSessions.filter(id => id !== sessionId);
      await this.cacheService.set(`user_sessions:${session.userEmail}`, updatedSessions, this.config.timeout * 60);

      // Invalidar cachés relacionadas
      await this.cacheService.delete(`auth:${session.userEmail}`);
      await this.cacheService.delete(`permissions:${session.userEmail}`);
      await this.cacheService.delete(`menu:${session.userEmail}`);

      // Publicar evento de sesión invalidada
      await this.eventBus.publishUserEvent({
        type: 'session_invalidated',
        payload: {
          userEmail: session.userEmail,
          sessionId,
          reason,
          invalidatedAt: new Date().toISOString(),
          triggered_by: 'system'
        }
      });

      this.logger.log(`Session ${sessionId} invalidated for ${session.userEmail} (${reason})`);
      return true;
    } catch (error) {
      this.logger.error(`Failed to invalidate session ${sessionId}:`, error);
      return false;
    }
  }

  /**
   * Invalidar TODAS las sesiones de un usuario
   */
  async invalidateAllUserSessions(userEmail: string, reason: string = 'manual'): Promise<number> {
    try {
      const userSessions = await this.getUserSessions(userEmail);
      let invalidatedCount = 0;

      for (const sessionId of userSessions) {
        if (await this.invalidateSession(sessionId, reason)) {
          invalidatedCount++;
        }
      }

      // Limpiar lista de sesiones del usuario
      await this.cacheService.delete(`user_sessions:${userEmail}`);

      // Publicar evento de todas las sesiones invalidadas
      await this.eventBus.publishUserEvent({
        type: 'all_sessions_invalidated',
        payload: {
          userEmail,
          count: invalidatedCount,
          reason,
          invalidatedAt: new Date().toISOString(),
          triggered_by: 'system'
        }
      });

      this.logger.log(`All ${invalidatedCount} sessions invalidated for ${userEmail} (${reason})`);
      return invalidatedCount;
    } catch (error) {
      this.logger.error(`Failed to invalidate all sessions for ${userEmail}:`, error);
      return 0;
    }
  }

  /**
   * Obtener sesiones activas de usuario
   */
  async getUserSessions(userEmail: string): Promise<string[]> {
    try {
      const sessions = await this.cacheService.get(`user_sessions:${userEmail}`);
      return sessions || [];
    } catch (error) {
      this.logger.error(`Failed to get user sessions for ${userEmail}:`, error);
      return [];
    }
  }

  /**
   * Obtener detalles de todas las sesiones activas de usuario
   */
  async getUserSessionDetails(userEmail: string): Promise<SessionData[]> {
    try {
      const sessionIds = await this.getUserSessions(userEmail);
      const sessions: SessionData[] = [];

      for (const sessionId of sessionIds) {
        const session = await this.getSession(sessionId);
        if (session && session.isActive) {
          sessions.push(session);
        }
      }

      return sessions;
    } catch (error) {
      this.logger.error(`Failed to get user session details for ${userEmail}:`, error);
      return [];
    }
  }

  /**
   * Verificar límite de sesiones concurrentes
   */
  private async checkSessionLimit(userEmail: string): Promise<void> {
    if (!this.config.allowMultipleDevices) {
      // Si no permite múltiples dispositivos, invalidar todas las sesiones existentes
      await this.invalidateAllUserSessions(userEmail, 'new_login');
      return;
    }

    const activeSessions = await this.getUserSessionDetails(userEmail);
    
    if (activeSessions.length >= this.config.maxConcurrentSessions) {
      // Invalidar la sesión más antigua
      const oldestSession = activeSessions.reduce((oldest, current) => 
        new Date(oldest.loginTime) < new Date(current.loginTime) ? oldest : current
      );

      await this.invalidateSession(oldestSession.sessionId, 'session_limit_reached');
    }
  }

  /**
   * Generar ID de sesión único
   */
  private generateSessionId(): string {
    const timestamp = Date.now().toString(36);
    const randomPart = Math.random().toString(36).substr(2, 9);
    return `sess_${timestamp}_${randomPart}`;
  }

  /**
   * Iniciar cleanup automático de sesiones expiradas
   */
  private startSessionCleanup(): void {
    // Ejecutar cleanup cada 5 minutos
    setInterval(async () => {
      await this.cleanupExpiredSessions();
    }, 5 * 60 * 1000);

    this.logger.log('Session cleanup started (every 5 minutes)');
  }

  /**
   * Limpiar sesiones expiradas
   */
  private async cleanupExpiredSessions(): Promise<void> {
    try {
      // Esta es una implementación básica
      // En producción, podrías usar Redis keys con TTL o un índice de sesiones
      this.logger.debug('Running session cleanup...');
      
      // Aquí podrías iterar sobre todas las sesiones activas
      // y limpiar las expiradas. Por ahora, solo logueamos.
    } catch (error) {
      this.logger.error('Session cleanup failed:', error);
    }
  }

  /**
   * Extender sesión
   */
  async extendSession(sessionId: string, additionalMinutes: number = this.config.timeout): Promise<boolean> {
    try {
      const session = await this.getSession(sessionId);
      
      if (!session || !session.isActive) {
        return false;
      }

      // Verificar si requiere re-autenticación
      const timeSinceLogin = Date.now() - new Date(session.loginTime).getTime();
      const reauthRequired = timeSinceLogin > this.config.requireReauthAfter * 60000;

      if (reauthRequired) {
        await this.invalidateSession(sessionId, 'reauth_required');
        return false;
      }

      // Extender tiempo de expiración
      session.expiresAt = new Date(Date.now() + additionalMinutes * 60000);
      session.lastActivity = new Date();

      await this.cacheService.set(`session:${sessionId}`, session, additionalMinutes * 60);

      // Publicar evento de sesión extendida
      await this.eventBus.publishUserEvent({
        type: 'session_extended',
        payload: {
          userEmail: session.userEmail,
          sessionId,
          newExpiresAt: session.expiresAt.toISOString(),
          extendedBy: additionalMinutes,
          triggered_by: 'system'
        }
      });

      this.logger.log(`Session ${sessionId} extended by ${additionalMinutes} minutes`);
      return true;
    } catch (error) {
      this.logger.error(`Failed to extend session ${sessionId}:`, error);
      return false;
    }
  }

  /**
   * Obtener configuración de sesiones
   */
  getConfig(): SessionConfig {
    return { ...this.config };
  }

  /**
   * Actualizar configuración de sesiones
   */
  updateConfig(updates: Partial<SessionConfig>): void {
    Object.assign(this.config, updates);
    this.logger.log('Session configuration updated:', updates);
  }
}
