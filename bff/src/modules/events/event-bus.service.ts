import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { connect, NatsConnection, StringCodec, JSONCodec } from 'nats';
import { 
  UserEvent, 
  RoleEvent, 
  PermissionEvent,
  WorkflowEvent,
  WebhookEvent
} from '../users/interfaces/user-interfaces';

/**
 * EventBus Service - Sprint 1 T1.6
 * Reactive Agent Implementation
 * 
 * Sistema de eventos reactivos via NATS
 * Publicación y suscripción a eventos del sistema de usuarios
 */
@Injectable()
export class EventBusService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(EventBusService.name);
  private readonly natsUrl: string;
  private connection: NatsConnection;
  private readonly stringCodec = StringCodec();
  private readonly jsonCodec = JSONCodec();

  // Subject para suscripciones internas
  private readonly userEventSubject = new Map<string, (event: UserEvent) => void>();
  private readonly roleEventSubject = new Map<string, (event: RoleEvent) => void>();
  private readonly permissionEventSubject = new Map<string, (event: PermissionEvent) => void>();

  constructor(private readonly configService: ConfigService) {
    this.natsUrl = this.configService.get<string>('NATS_URL') || 'nats://localhost:4222';
    this.logger.log(`EventBusService initialized with NATS URL: ${this.natsUrl}`);
  }

  /**
   * Inicializar conexión a NATS
   */
  async onModuleInit() {
    try {
      this.connection = await connect({
        servers: this.natsUrl,
        reconnect: true,
        maxReconnectAttempts: 10,
        reconnectTimeWait: 2000,
        timeout: 5000
      });

      this.logger.log('Connected to NATS server');

      // Configurar suscripciones por defecto
      await this.setupDefaultSubscriptions();
      
    } catch (error) {
      this.logger.error('Failed to connect to NATS:');
      this.logger.warn('NATS is not available. Event publishing will be disabled until reconnection.');
    }
  }

  /**
   * Cerrar conexión a NATS
   */
  async onModuleDestroy() {
    if (this.connection) {
      try {
        await this.connection.drain();
        await this.connection.close();
        this.logger.log('NATS connection closed');
      } catch (error) {
        this.logger.error('Error closing NATS connection:', error);
      }
    }
  }

  // ============================================================================
  // MÉTODOS DE PUBLICACIÓN DE EVENTOS
  // ============================================================================

  private hasConnection(): boolean {
    return !!this.connection;
  }

  /**
   * Publicar evento de usuario
   */
  async publishUserEvent(event: UserEvent): Promise<void> {
    if (!this.hasConnection()) { this.logger.warn('NATS not connected, skipping publishUserEvent'); return; }
    try {
      const subject = `users.${event.type}`;
      const payload = this.jsonCodec.encode(event);
      
      await this.connection.publish(subject, payload);
      
      this.logger.log(`Published user event: ${subject}`, event);
    } catch (error) {
      this.logger.error('Error publishing user event:', error);
      throw error;
    }
  }

  /**
   * Publicar evento de webhook
   */
  async publishWebhookEvent(event: WebhookEvent): Promise<void> {
    if (!this.hasConnection()) { this.logger.warn('NATS not connected, skipping publishWebhookEvent'); return; }
    try {
      const subject = `webhooks.${event.type}`;
      const payload = this.jsonCodec.encode(event);
      await this.connection.publish(subject, payload);
      this.logger.log(`Published webhook event: ${subject}`);
    } catch (error) {
      this.logger.error('Error publishing webhook event:', error);
      throw error;
    }
  }

  /**
   * Publicar evento de workflow
   */
  async publishWorkflowEvent(event: WorkflowEvent): Promise<void> {
    if (!this.hasConnection()) { this.logger.warn('NATS not connected, skipping publishWorkflowEvent'); return; }
    try {
      const subject = `workflows.${event.type}`;
      const payload = this.jsonCodec.encode(event);
      
      await this.connection.publish(subject, payload);
      
      this.logger.log(`Published workflow event: ${subject}`);
    } catch (error) {
      this.logger.error('Error publishing workflow event:', error);
      throw error;
    }
  }

  /**
   * Publicar evento de rol
   */
  async publishRoleEvent(event: RoleEvent): Promise<void> {
    if (!this.hasConnection()) { this.logger.warn('NATS not connected, skipping publishRoleEvent'); return; }
    try {
      const subject = `roles.${event.type}`;
      const payload = this.jsonCodec.encode(event);
      
      await this.connection.publish(subject, payload);
      
      this.logger.log(`Published role event: ${subject}`, event);
    } catch (error) {
      this.logger.error('Error publishing role event:', error);
      throw error;
    }
  }

  /**
   * Publicar evento de permiso
   */
  async publishPermissionEvent(event: PermissionEvent): Promise<void> {
    if (!this.hasConnection()) { this.logger.warn('NATS not connected, skipping publishPermissionEvent'); return; }
    try {
      const subject = `permissions.${event.type}`;
      const payload = this.jsonCodec.encode(event);
      
      await this.connection.publish(subject, payload);
      
      this.logger.log(`Published permission event: ${subject}`, event);
    } catch (error) {
      this.logger.error('Error publishing permission event:', error);
      throw error;
    }
  }

  /**
   * Publicar evento de sincronización
   */
  async publishSyncEvent(type: 'users_synced' | 'roles_synced' | 'permissions_synced'): Promise<void> {
    if (!this.hasConnection()) { this.logger.warn('NATS not connected, skipping publishSyncEvent'); return; }
    try {
      const subject = `sync.${type}`;
      const payload = this.jsonCodec.encode({
        type,
        timestamp: new Date().toISOString()
      });
      
      await this.connection.publish(subject, payload);
      
      this.logger.log(`Published sync event: ${subject}`);
    } catch (error) {
      this.logger.error('Error publishing sync event:', error);
      throw error;
    }
  }

  // ============================================================================
  // MÉTODOS DE SUSCRIPCIÓN A EVENTOS
  // ============================================================================

  /**
   * Suscribir a eventos de usuario
   */
  subscribeToUserEvents(callback: (event: UserEvent) => void): string {
    const subscriptionId = this.generateSubscriptionId();
    this.userEventSubject.set(subscriptionId, callback);
    
    // Crear suscripción activa a NATS
    this.setupUserEventSubscription();
    
    this.logger.log(`User event subscription created: ${subscriptionId}`);
    return subscriptionId;
  }

  /**
   * Suscribir a eventos de rol
   */
  subscribeToRoleEvents(callback: (event: RoleEvent) => void): string {
    const subscriptionId = this.generateSubscriptionId();
    this.roleEventSubject.set(subscriptionId, callback);
    
    // Crear suscripción activa a NATS
    this.setupRoleEventSubscription();
    
    this.logger.log(`Role event subscription created: ${subscriptionId}`);
    return subscriptionId;
  }

  /**
   * Suscribir a eventos de permiso
   */
  subscribeToPermissionEvents(callback: (event: PermissionEvent) => void): string {
    const subscriptionId = this.generateSubscriptionId();
    this.permissionEventSubject.set(subscriptionId, callback);
    
    // Crear suscripción activa a NATS
    this.setupPermissionEventSubscription();
    
    this.logger.log(`Permission event subscription created: ${subscriptionId}`);
    return subscriptionId;
  }

  /**
   * Suscribir a eventos de sincronización
   */
  subscribeToSyncEvents(callback: (event: { type: string; timestamp: string }) => void): string {
    if (!this.hasConnection()) { this.logger.warn('NATS not connected, skipping sync subscription'); return this.generateSubscriptionId(); }
    const subscription = this.connection.subscribe('sync.*');
    
    (async () => {
      for await (const message of subscription) {
        try {
          const event = this.jsonCodec.decode(message.data) as { type: string; timestamp: string };
          callback(event);
        } catch (error) {
          this.logger.error('Error processing sync event:', error);
        }
      }
    })();

    const subscriptionId = this.generateSubscriptionId();
    this.logger.log(`Sync event subscription created: ${subscriptionId}`);
    return subscriptionId;
  }

  /**
   * Cancelar suscripción
   */
  unsubscribe(subscriptionId: string): void {
    this.userEventSubject.delete(subscriptionId);
    this.roleEventSubject.delete(subscriptionId);
    this.permissionEventSubject.delete(subscriptionId);
    
    this.logger.log(`Subscription cancelled: ${subscriptionId}`);
  }

  /**
   * Suscribir genérico a eventos (para compatibilidad con servicios)
   */
  subscribe(subject: string, callback: (event: any) => void): string {
    const subscriptionId = this.generateSubscriptionId();
    
    // Route to appropriate subscription based on subject pattern
    if (subject.startsWith('users.')) {
      this.userEventSubject.set(subscriptionId, callback);
    } else if (subject.startsWith('roles.')) {
      this.roleEventSubject.set(subscriptionId, callback);
    } else if (subject.startsWith('permissions.')) {
      this.permissionEventSubject.set(subscriptionId, callback);
    } else if (this.hasConnection()) {
      // Generic subscription via NATS
      const sub = this.connection.subscribe(subject);
      (async () => {
        for await (const message of sub) {
          try {
            const event = this.jsonCodec.decode(message.data);
            callback(event);
          } catch (error) {
            this.logger.error(`Error processing ${subject} event:`, error);
          }
        }
      })();
    }
    
    this.logger.log(`Generic subscription created: ${subscriptionId} for ${subject}`);
    return subscriptionId;
  }

  // ============================================================================
  // MÉTODOS PRIVADOS - CONFIGURACIÓN
  // ============================================================================

  /**
   * Configurar suscripciones por defecto
   */
  private async setupDefaultSubscriptions(): Promise<void> {
    // Suscribir a eventos de usuario
    const userSub = this.connection.subscribe('users.*');
    (async () => {
      for await (const message of userSub) {
        await this.handleUserEvent(message);
      }
    })();

    // Suscribir a eventos de rol
    const roleSub = this.connection.subscribe('roles.*');
    (async () => {
      for await (const message of roleSub) {
        await this.handleRoleEvent(message);
      }
    })();

    // Suscribir a eventos de permiso
    const permissionSub = this.connection.subscribe('permissions.*');
    (async () => {
      for await (const message of permissionSub) {
        await this.handlePermissionEvent(message);
      }
    })();

    this.logger.log('Default NATS subscriptions configured');
  }

  /**
   * Manejar evento de usuario
   */
  private async handleUserEvent(message: any): Promise<void> {
    try {
      const event = this.jsonCodec.decode(message.data) as UserEvent;
      
      // Notificar a todos los suscriptores
      for (const [id, callback] of this.userEventSubject.entries()) {
        try {
          callback(event);
        } catch (error) {
          this.logger.error(`Error in user event subscriber ${id}:`, error);
        }
      }

      // Procesar automatizaciones según el tipo de evento
      await this.processUserAutomations(event);
      
    } catch (error) {
      this.logger.error('Error handling user event:', error);
    }
  }

  /**
   * Manejar evento de rol
   */
  private async handleRoleEvent(message: any): Promise<void> {
    try {
      const event = this.jsonCodec.decode(message.data) as RoleEvent;
      
      // Notificar a todos los suscriptores
      for (const [id, callback] of this.roleEventSubject.entries()) {
        try {
          callback(event);
        } catch (error) {
          this.logger.error(`Error in role event subscriber ${id}:`, error);
        }
      }

      // Procesar automatizaciones según el tipo de evento
      await this.processRoleAutomations(event);
      
    } catch (error) {
      this.logger.error('Error handling role event:', error);
    }
  }

  /**
   * Manejar evento de permiso
   */
  private async handlePermissionEvent(message: any): Promise<void> {
    try {
      const event = this.jsonCodec.decode(message.data) as PermissionEvent;
      
      // Notificar a todos los suscriptores
      for (const [id, callback] of this.permissionEventSubject.entries()) {
        try {
          callback(event);
        } catch (error) {
          this.logger.error(`Error in permission event subscriber ${id}:`, error);
        }
      }

      // Procesar automatizaciones según el tipo de evento
      await this.processPermissionAutomations(event);
      
    } catch (error) {
      this.logger.error('Error handling permission event:', error);
    }
  }

  /**
   * Procesar automatizaciones de eventos de usuario
   */
  private async processUserAutomations(event: UserEvent): Promise<void> {
    switch (event.type) {
      case 'user_created':
        await this.handleUserCreated(event);
        break;
      case 'user_updated':
        await this.handleUserUpdated(event);
        break;
      case 'user_enabled':
        await this.handleUserEnabled(event);
        break;
      case 'user_disabled':
        await this.handleUserDisabled(event);
        break;
      case 'user_deleted':
        await this.handleUserDeleted(event);
        break;
    }
  }

  /**
   * Procesar automatizaciones de eventos de rol
   */
  private async processRoleAutomations(event: RoleEvent): Promise<void> {
    switch (event.type) {
      case 'role_assigned':
        await this.handleRoleAssigned(event);
        break;
      case 'role_removed':
        await this.handleRoleRemoved(event);
        break;
      case 'role_updated':
        await this.handleRoleUpdated(event);
        break;
    }
  }

  /**
   * Procesar automatizaciones de eventos de permiso
   */
  private async processPermissionAutomations(event: PermissionEvent): Promise<void> {
    switch (event.type) {
      case 'permission_granted':
        await this.handlePermissionGranted(event);
        break;
      case 'permission_revoked':
        await this.handlePermissionRevoked(event);
        break;
      case 'permission_updated':
        await this.handlePermissionUpdated(event);
        break;
    }
  }

  // ============================================================================
  // AUTOMATIZACIONES ESPECÍFICAS
  // ============================================================================

  /**
   * Manejo de usuario creado
   * Acciones: enviar welcome email, asignar roles por defecto
   */
  private async handleUserCreated(event: UserEvent): Promise<void> {
    const userEmail = typeof event.payload.user === 'string' 
      ? event.payload.user 
      : event.payload.user.email;
    
    this.logger.log(`Processing user_created automation for: ${userEmail}`);
    
    // TODO: Implementar envío de welcome email
    // TODO: Asignar roles por defecto según user_type
    
    // Publicar evento de sincronización
    await this.publishSyncEvent('users_synced');
  }

  /**
   * Manejo de usuario actualizado
   * Acciones: invalidar caché, notificar cambios
   */
  private async handleUserUpdated(event: UserEvent): Promise<void> {
    const userEmail = typeof event.payload.user === 'string' 
      ? event.payload.user 
      : event.payload.user.email;
    
    this.logger.log(`Processing user_updated automation for: ${userEmail}`);
    
    // TODO: Invalidar caché de permisos del usuario
    // TODO: Notificar cambios relevantes
    
    await this.publishSyncEvent('users_synced');
  }

  /**
   * Manejo de usuario habilitado
   * Acciones: reactivar sesiones, notificar
   */
  private async handleUserEnabled(event: UserEvent): Promise<void> {
    const userEmail = typeof event.payload.user === 'string' 
      ? event.payload.user 
      : event.payload.user.email;
    
    this.logger.log(`Processing user_enabled automation for: ${userEmail}`);
    
    // TODO: Reactivar sesiones si aplica
    // TODO: Enviar notificación de reactivación
    
    await this.publishSyncEvent('users_synced');
  }

  /**
   * Manejo de usuario deshabilitado
   * Acciones: invalidar todas las sesiones activas
   */
  private async handleUserDisabled(event: UserEvent): Promise<void> {
    const userEmail = typeof event.payload.user === 'string' 
      ? event.payload.user 
      : event.payload.user.email;
    
    this.logger.log(`Processing user_disabled automation for: ${userEmail}`);
    
    // TODO: Invalidar todas las sesiones del usuario
    // TODO: Notificar desactivación
    
    await this.publishSyncEvent('users_synced');
  }

  /**
   * Manejo de usuario eliminado
   * Acciones: limpiar recursos, auditoría
   */
  private async handleUserDeleted(event: UserEvent): Promise<void> {
    const userEmail = typeof event.payload.user === 'string' 
      ? event.payload.user 
      : event.payload.user.email;
    
    this.logger.log(`Processing user_deleted automation for: ${userEmail}`);
    
    // TODO: Limpiar recursos asociados
    // TODO: Registrar en auditoría
    
    await this.publishSyncEvent('users_synced');
  }

  /**
   * Manejo de rol asignado
   * Acciones: actualizar caché de permisos, registrar actividad
   */
  private async handleRoleAssigned(event: RoleEvent): Promise<void> {
    this.logger.log(`Processing role_assigned automation for user: ${event.payload.user}`);
    
    // TODO: Actualizar caché de permisos del usuario
    // TODO: Registrar en activity log
    
    await this.publishSyncEvent('roles_synced');
  }

  /**
   * Manejo de rol removido
   * Acciones: reasignar rol por defecto, actualizar caché
   */
  private async handleRoleRemoved(event: RoleEvent): Promise<void> {
    this.logger.log(`Processing role_removed automation for user: ${event.payload.user}`);
    
    // TODO: Verificar si usuario queda sin roles y asignar "Desk User"
    // TODO: Actualizar caché de permisos
    
    await this.publishSyncEvent('roles_synced');
  }

  /**
   * Manejo de rol actualizado
   * Acciones: recalcular permisos de usuarios afectados
   */
  private async handleRoleUpdated(event: RoleEvent): Promise<void> {
    const roleName = typeof event.payload.role === 'string' 
      ? event.payload.role 
      : event.payload.role.name;
    
    this.logger.log(`Processing role_updated automation for: ${roleName}`);
    
    // TODO: Recalcular permisos de todos los usuarios con este rol
    // TODO: Invalidar caché de permisos
    
    await this.publishSyncEvent('roles_synced');
  }

  /**
   * Manejo de permiso otorgado
   * Acciones: actualizar caché, notificar
   */
  private async handlePermissionGranted(event: PermissionEvent): Promise<void> {
    this.logger.log(`Processing permission_granted automation for: ${event.payload.target_name}`);
    
    // TODO: Actualizar caché de permisos
    // TODO: Notificar si aplica
    
    await this.publishSyncEvent('permissions_synced');
  }

  /**
   * Manejo de permiso revocado
   * Acciones: actualizar caché, invalidar sesiones si es necesario
   */
  private async handlePermissionRevoked(event: PermissionEvent): Promise<void> {
    this.logger.log(`Processing permission_revoked automation for: ${event.payload.target_name}`);
    
    // TODO: Actualizar caché de permisos
    // TODO: Invalidar sesiones si se revocaron permisos críticos
    
    await this.publishSyncEvent('permissions_synced');
  }

  /**
   * Manejo de permiso actualizado
   * Acciones: invalidar caché, notificar usuarios afectados
   */
  private async handlePermissionUpdated(event: PermissionEvent): Promise<void> {
    this.logger.log(`Processing permission_updated automation for: ${event.payload.target_name}`);
    
    // TODO: Invalidar caché de permisos
    // TODO: Notificar usuarios afectados si aplica
    
    await this.publishSyncEvent('permissions_synced');
  }

  /**
   * Generar ID de suscripción único
   */
  private generateSubscriptionId(): string {
    return `sub_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Configurar suscripción activa a eventos de usuario
   */
  private setupUserEventSubscription(): void {
    if (!this.hasConnection()) { this.logger.warn('NATS not connected, skipping user event subscription'); return; }
    if (this.userEventSubject.size === 1) { // Solo la primera vez
      const subscription = this.connection.subscribe('users.*');
      
      (async () => {
        for await (const message of subscription) {
          try {
            const event = this.jsonCodec.decode(message.data) as UserEvent;
            
            // Ejecutar todos los callbacks registrados
            this.userEventSubject.forEach((callback) => {
              try {
                callback(event);
              } catch (error) {
                this.logger.error('Error in user event callback:', error);
              }
            });
          } catch (error) {
            this.logger.error('Error processing user event:', error);
          }
        }
      })();
      
      this.logger.log('User event subscription established on NATS');
    }
  }

  /**
   * Configurar suscripción activa a eventos de rol
   */
  private setupRoleEventSubscription(): void {
    if (!this.hasConnection()) { this.logger.warn('NATS not connected, skipping role event subscription'); return; }
    if (this.roleEventSubject.size === 1) { // Solo la primera vez
      const subscription = this.connection.subscribe('roles.*');
      
      (async () => {
        for await (const message of subscription) {
          try {
            const event = this.jsonCodec.decode(message.data) as RoleEvent;
            
            // Ejecutar todos los callbacks registrados
            this.roleEventSubject.forEach((callback) => {
              try {
                callback(event);
              } catch (error) {
                this.logger.error('Error in role event callback:', error);
              }
            });
          } catch (error) {
            this.logger.error('Error processing role event:', error);
          }
        }
      })();
      
      this.logger.log('Role event subscription established on NATS');
    }
  }

  /**
   * Configurar suscripción activa a eventos de permiso
   */
  private setupPermissionEventSubscription(): void {
    if (!this.hasConnection()) { this.logger.warn('NATS not connected, skipping permission event subscription'); return; }
    if (this.permissionEventSubject.size === 1) { // Solo la primera vez
      const subscription = this.connection.subscribe('permissions.*');
      
      (async () => {
        for await (const message of subscription) {
          try {
            const event = this.jsonCodec.decode(message.data) as PermissionEvent;
            
            // Ejecutar todos los callbacks registrados
            this.permissionEventSubject.forEach((callback) => {
              try {
                callback(event);
              } catch (error) {
                this.logger.error('Error in permission event callback:', error);
              }
            });
          } catch (error) {
            this.logger.error('Error processing permission event:', error);
          }
        }
      })();
      
      this.logger.log('Permission event subscription established on NATS');
    }
  }

  /**
   * Verificar conexión a NATS
   */
  async isConnected(): Promise<boolean> {
    try {
      if (!this.connection) return false;
      
      // Verificar estado de la conexión (isClosed() retorna boolean)
      return !this.connection.isClosed();
    } catch (error) {
      this.logger.error('Error checking NATS connection:', error);
      return false;
    }
  }

  /**
   * Obtener estadísticas de la conexión
   */
  getConnectionStats(): any {
    if (!this.connection) {
      return { connected: false };
    }

    return {
      connected: !this.connection.isClosed(),
      stats: this.connection.stats(),
      subscriptions: {
        users: this.userEventSubject.size,
        roles: this.roleEventSubject.size,
        permissions: this.permissionEventSubject.size
      }
    };
  }
}
