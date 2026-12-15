import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CacheService } from './cache.service';

/**
 * Session Service - Session Management Implementation
 * 
 * Servicio real de gestión de sesiones de usuario
 * Soporte para timeout, device tracking, concurrent sessions
 */
export interface SessionInfo {
  sessionId: string;
  userId: string;
  deviceInfo: {
    userAgent: string;
    ip: string;
    platform?: string;
    browser?: string;
    os?: string;
  };
  loginTime: Date;
  lastActivity: Date;
  expiresAt: Date;
  isActive: boolean;
}

export interface SessionOptions {
  maxConcurrentSessions?: number;
  sessionTimeout?: number; // in minutes
  rememberMe?: boolean;
  deviceTracking?: boolean;
}

@Injectable()
export class SessionService {
  private readonly logger = new Logger(SessionService.name);
  private readonly defaultSessionTimeout: number;
  private readonly maxConcurrentSessions: number;

  constructor(
    private readonly configService: ConfigService,
    private readonly cacheService: CacheService
  ) {
    this.defaultSessionTimeout = this.configService.get<number>('SESSION_TIMEOUT', 30); // 30 minutes
    this.maxConcurrentSessions = this.configService.get<number>('MAX_CONCURRENT_SESSIONS', 3);
    this.logger.log(`SessionService initialized with timeout: ${this.defaultSessionTimeout}min`);
  }

  /**
   * Crear nueva sesión de usuario
   */
  async createSession(userId: string, deviceInfo: any, options?: SessionOptions): Promise<SessionInfo> {
    try {
      const sessionId = this.generateSessionId();
      const now = new Date();
      const timeout = options?.sessionTimeout || this.defaultSessionTimeout;
      
      const session: SessionInfo = {
        sessionId,
        userId,
        deviceInfo: {
          userAgent: deviceInfo.userAgent || 'Unknown',
          ip: deviceInfo.ip || 'Unknown',
          platform: deviceInfo.platform,
          browser: deviceInfo.browser,
          os: deviceInfo.os
        },
        loginTime: now,
        lastActivity: now,
        expiresAt: new Date(now.getTime() + timeout * 60 * 1000),
        isActive: true
      };

      // Verificar límite de sesiones concurrentes
      if (options?.deviceTracking !== false) {
        await this.enforceConcurrentSessionLimit(userId, options?.maxConcurrentSessions);
      }

      // Almacenar sesión
      await this.cacheService.set(`session:${sessionId}`, session, timeout * 60);
      await this.cacheService.set(`user_session:${userId}:${sessionId}`, session, timeout * 60);
      
      // Actualizar lista de sesiones del usuario
      await this.updateUserSessionsList(userId, sessionId, 'add');

      this.logger.log(`Session created for user ${userId}: ${sessionId}`);
      return session;
    } catch (error) {
      this.logger.error(`Failed to create session for user ${userId}:`, error);
      throw error;
    }
  }

  /**
   * Obtener información de sesión
   */
  async getSession(sessionId: string): Promise<SessionInfo | null> {
    try {
      const session = await this.cacheService.get(`session:${sessionId}`);
      
      if (!session) {
        return null;
      }

      // Verificar si la sesión ha expirado
      if (new Date() > session.expiresAt) {
        await this.invalidateSession(sessionId);
        return null;
      }

      // Actualizar última actividad
      session.lastActivity = new Date();
      await this.cacheService.set(`session:${sessionId}`, session, this.defaultSessionTimeout * 60);
      
      return session;
    } catch (error) {
      this.logger.error(`Failed to get session ${sessionId}:`, error);
      return null;
    }
  }

  /**
   * Invalidar sesión específica
   */
  async invalidateSession(sessionId: string): Promise<void> {
    try {
      const session = await this.cacheService.get(`session:${sessionId}`);
      
      if (session) {
        // Eliminar de caché
        await this.cacheService.delete(`session:${sessionId}`);
        await this.cacheService.delete(`user_session:${session.userId}:${sessionId}`);
        
        // Actualizar lista de sesiones del usuario
        await this.updateUserSessionsList(session.userId, sessionId, 'remove');
        
        this.logger.log(`Session invalidated: ${sessionId}`);
      }
    } catch (error) {
      this.logger.error(`Failed to invalidate session ${sessionId}:`, error);
      throw error;
    }
  }

  /**
   * Invalidar todas las sesiones de un usuario
   */
  async invalidateAllSessions(userId: string): Promise<void> {
    try {
      const userSessions = await this.getUserSessions(userId);
      
      for (const sessionId of userSessions) {
        await this.invalidateSession(sessionId);
      }
      
      this.logger.log(`All sessions invalidated for user: ${userId}`);
    } catch (error) {
      this.logger.error(`Failed to invalidate all sessions for user ${userId}:`, error);
      throw error;
    }
  }

  /**
   * Extender sesión
   */
  async extendSession(sessionId: string, extendMinutes?: number): Promise<boolean> {
    try {
      const session = await this.getSession(sessionId);
      
      if (!session) {
        return false;
      }

      const extension = extendMinutes || this.defaultSessionTimeout;
      session.expiresAt = new Date(session.expiresAt.getTime() + extension * 60 * 1000);
      session.lastActivity = new Date();
      
      await this.cacheService.set(`session:${sessionId}`, session, extension * 60);
      
      this.logger.log(`Session extended: ${sessionId} by ${extension} minutes`);
      return true;
    } catch (error) {
      this.logger.error(`Failed to extend session ${sessionId}:`, error);
      return false;
    }
  }

  /**
   * Obtener todas las sesiones activas de un usuario
   */
  async getUserSessions(userId: string): Promise<string[]> {
    try {
      const sessionsKey = `user_sessions:${userId}`;
      const sessions = await this.cacheService.get(sessionsKey);
      
      return sessions || [];
    } catch (error) {
      this.logger.error(`Failed to get user sessions for ${userId}:`, error);
      return [];
    }
  }

  /**
   * Obtener información detallada de todas las sesiones de un usuario
   */
  async getUserSessionsDetails(userId: string): Promise<SessionInfo[]> {
    try {
      const sessionIds = await this.getUserSessions(userId);
      const sessions: SessionInfo[] = [];
      
      for (const sessionId of sessionIds) {
        const session = await this.getSession(sessionId);
        if (session) {
          sessions.push(session);
        }
      }
      
      return sessions;
    } catch (error) {
      this.logger.error(`Failed to get user sessions details for ${userId}:`, error);
      return [];
    }
  }

  /**
   * Limpiar sesiones expiradas
   */
  async cleanupExpiredSessions(): Promise<number> {
    try {
      // Esta implementación depende de la configuración del cache
      // Si el cache soporta TTL automático, las sesiones expiradas se eliminan automáticamente
      
      this.logger.log('Session cleanup completed (handled by cache TTL)');
      return 0;
    } catch (error) {
      this.logger.error('Failed to cleanup expired sessions:', error);
      return 0;
    }
  }

  /**
   * Forzar límite de sesiones concurrentes
   */
  private async enforceConcurrentSessionLimit(userId: string, maxSessions?: number): Promise<void> {
    const limit = maxSessions || this.maxConcurrentSessions;
    const activeSessions = await this.getUserSessionsDetails(userId);
    
    if (activeSessions.length >= limit) {
      // Eliminar la sesión más antigua
      const oldestSession = activeSessions.reduce((oldest, current) => 
        current.loginTime < oldest.loginTime ? current : oldest
      );
      
      await this.invalidateSession(oldestSession.sessionId);
      this.logger.log(`Removed oldest session for user ${userId} due to concurrent session limit`);
    }
  }

  /**
   * Actualizar lista de sesiones del usuario
   */
  private async updateUserSessionsList(userId: string, sessionId: string, action: 'add' | 'remove'): Promise<void> {
    const sessionsKey = `user_sessions:${userId}`;
    let sessions = await this.cacheService.get(sessionsKey) || [];
    
    if (action === 'add') {
      if (!sessions.includes(sessionId)) {
        sessions.push(sessionId);
      }
    } else {
      sessions = sessions.filter((id: string) => id !== sessionId);
    }
    
    await this.cacheService.set(sessionsKey, sessions, this.defaultSessionTimeout * 60);
  }

  /**
   * Generar ID de sesión único
   */
  private generateSessionId(): string {
    const timestamp = Date.now().toString(36);
    const randomPart = Math.random().toString(36).substring(2, 15);
    return `${timestamp}_${randomPart}`;
  }

  /**
   * Verificar configuración del servicio
   */
  async healthCheck(): Promise<{ status: string; activeSessions: number; timeout: number }> {
    try {
      // No hay una forma directa de contar sesiones activas sin recorrer todas
      // Esto es una aproximación
      return {
        status: 'healthy',
        activeSessions: 0, // Would need implementation to count active sessions
        timeout: this.defaultSessionTimeout
      };
    } catch (error) {
      this.logger.error('Health check failed:', error);
      return {
        status: 'error',
        activeSessions: 0,
        timeout: this.defaultSessionTimeout
      };
    }
  }
}
