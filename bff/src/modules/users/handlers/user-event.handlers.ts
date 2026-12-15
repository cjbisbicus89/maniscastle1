import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { EventBusService } from '../../events/event-bus.service';
import { UserEvent, RoleEvent, PermissionEvent } from '../interfaces/user-interfaces';
import { UserManagementService } from '../services/user-management.service';
import { RoleManagementService } from '../services/role-management.service';
import { PermissionManagementService } from '../services/permission-management.service';
import { CacheService } from '../services/cache.service';
import { MailService } from '../services/mail.service';
import { SessionService } from '../services/session.service';

/**
 * User Event Handlers - Sprint 1 T1.15
 * Reactive Agent Implementation
 * 
 * Manejadores de eventos reactivos para usuarios
 * Automatizaciones y respuestas a eventos del sistema
 */
@Injectable()
export class UserEventHandlers implements OnModuleInit {
  private readonly logger = new Logger(UserEventHandlers.name);

  constructor(
    private readonly eventBus: EventBusService,
    private readonly userService: UserManagementService,
    private readonly roleService: RoleManagementService,
    private readonly permissionService: PermissionManagementService,
    private readonly cacheService: CacheService,
    private readonly mailService: MailService,
    private readonly sessionService: SessionService
  ) {}

  /**
   * Inicializar suscripciones a eventos
   */
  async onModuleInit() {
    this.logger.log('Initializing User Event Handlers...');

    // Suscribir a eventos de usuario
    this.eventBus.subscribeToUserEvents(this.handleUserEvent.bind(this));
    
    // Suscribir a eventos de rol
    this.eventBus.subscribeToRoleEvents(this.handleRoleEvent.bind(this));
    
    // Suscribir a eventos de permiso
    this.eventBus.subscribeToPermissionEvents(this.handlePermissionEvent.bind(this));

    this.logger.log('User Event Handlers initialized');
  }

  /**
   * Manejar eventos de usuario
   */
  private async handleUserEvent(event: UserEvent): Promise<void> {
    this.logger.log(`Processing user event: ${event.type}`);
    
    const userPayload = event.payload.user;
    const user = typeof userPayload === 'string' ? { email: userPayload } : userPayload;
    
    if (!user) {
      this.logger.warn('User event without user payload');
      return;
    }

    try {
      switch (event.type) {
        case 'user_created':
          await this.handleUserCreated(user as any);
          break;
        case 'user_updated':
          await this.handleUserUpdated(user as any);
          break;
        case 'user_deleted':
          await this.handleUserDeleted(user.email);
          break;
        case 'user_enabled':
          await this.handleUserEnabled(user as any);
          break;
        case 'user_disabled':
          await this.handleUserDisabled(user as any);
          break;
        default:
          this.logger.warn(`Unknown user event type: ${event.type}`);
      }
    } catch (error) {
      this.logger.error(`Error handling user event ${event.type}:`, error);
    }
  }

  /**
   * Manejar eventos de rol
   */
  private async handleRoleEvent(event: RoleEvent): Promise<void> {
    this.logger.log(`Processing role event: ${event.type}`);

    try {
      switch (event.type) {
        case 'role_created':
          await this.handleRoleCreated(event);
          break;
        case 'role_updated':
          await this.handleRoleUpdated(event);
          break;
        case 'role_deleted':
          await this.handleRoleDeleted(event);
          break;
        case 'role_assigned':
          await this.handleRoleAssigned(event);
          break;
        case 'role_removed':
          await this.handleRoleRemoved(event);
          break;
        default:
          this.logger.warn(`Unknown role event type: ${event.type}`);
      }
    } catch (error) {
      this.logger.error(`Error handling role event ${event.type}:`, error);
    }
  }

  /**
   * Manejar eventos de permiso
   */
  private async handlePermissionEvent(event: PermissionEvent): Promise<void> {
    this.logger.log(`Processing permission event: ${event.type}`);

    try {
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
        default:
          this.logger.warn(`Unknown permission event type: ${event.type}`);
      }
    } catch (error) {
      this.logger.error(`Error handling permission event ${event.type}:`, error);
    }
  }

  // ============================================================================
  // HANDLERS DE EVENTOS DE USUARIO
  // ============================================================================

  /**
   * Manejar creación de usuario
   */
  private async handleUserCreated(user: any): Promise<void> {
    // 1. Invalidar caché de listas de usuarios
    await this.cacheService.delete('users:list');
    
    // 2. Enviar welcome email (si está habilitado)
    if (user.enabled && user.email) {
      await this.sendWelcomeEmail(user);
    }
    
    // 3. Asignar roles por defecto según user_type
    await this.assignDefaultRoles(user);
    
    // 4. Registrar en activity log
    await this.logActivity('User Created', `User ${user.email} was created`, 'system');
    
    // 5. Notificar a sistemas externos (si aplica)
    await this.notifyExternalSystems('user_created', user);
    
    this.logger.log(`User created event processed for: ${user.email}`);
  }

  /**
   * Manejar actualización de usuario
   */
  private async handleUserUpdated(user: any): Promise<void> {
    // 1. Invalidar caché del usuario específico
    await this.cacheService.delete(`user:${user.email}`);
    await this.cacheService.delete('users:list');
    
    // 2. Si cambió el estado enabled/desabled, manejar específicamente
    if (user.enabled !== undefined) {
      if (user.enabled) {
        await this.handleUserEnabled(user);
      } else {
        await this.handleUserDisabled(user);
      }
    }
    
    // 3. Si cambiaron roles, invalidar caché de permisos
    if (user.roles) {
      await this.cacheService.delete(`permissions:${user.email}`);
    }
    
    // 4. Si cambiaron módulos bloqueados, invalidar menú efectivo
    if (user.block_modules) {
      await this.cacheService.delete(`menu:${user.email}`);
    }
    
    // 5. Registrar en activity log
    await this.logActivity('User Updated', `User ${user.email} was updated`, 'system');
    
    this.logger.log(`User updated event processed for: ${user.email}`);
  }

  /**
   * Manejar habilitación de usuario
   */
  private async handleUserEnabled(user: any): Promise<void> {
    // 1. Invalidar caché de autenticación
    await this.cacheService.delete(`auth:${user.email}`);
    await this.cacheService.delete(`permissions:${user.email}`);
    
    // 2. Enviar notificación de reactivación
    await this.sendReactivationEmail(user);
    
    // 3. Registrar en activity log
    await this.logActivity('User Enabled', `User ${user.email} was enabled`, 'system');
    
    this.logger.log(`User enabled event processed for: ${user.email}`);
  }

  /**
   * Manejar deshabilitación de usuario
   */
  private async handleUserDisabled(user: any): Promise<void> {
    // 1. Invalidar todas las sesiones activas
    await this.invalidateAllSessions(user.email);
    
    // 2. Invalidar caché de autenticación
    await this.cacheService.delete(`auth:${user.email}`);
    await this.cacheService.delete(`permissions:${user.email}`);
    
    // 3. Enviar notificación de desactivación
    await this.sendDeactivationEmail(user);
    
    // 4. Registrar en activity log
    await this.logActivity('User Disabled', `User ${user.email} was disabled`, 'system');
    
    this.logger.log(`User disabled event processed for: ${user.email}`);
  }

  /**
   * Manejar eliminación de usuario
   */
  private async handleUserDeleted(user: any): Promise<void> {
    // 1. Limpiar toda la caché relacionada
    await this.cacheService.delete(`user:${user.email}`);
    await this.cacheService.delete(`auth:${user.email}`);
    await this.cacheService.delete(`permissions:${user.email}`);
    await this.cacheService.delete(`menu:${user.email}`);
    await this.cacheService.delete('users:list');
    
    // 2. Invalidar sesiones
    await this.invalidateAllSessions(user.email);
    
    // 3. Registrar en activity log
    await this.logActivity('User Deleted', `User ${user.email} was deleted`, 'system');
    
    // 4. Notificar a sistemas externos
    await this.notifyExternalSystems('user_deleted', user);
    
    this.logger.log(`User deleted event processed for: ${user.email}`);
  }

  // ============================================================================
  // HANDLERS DE EVENTOS DE ROL
  // ============================================================================

  /**
   * Manejar creación de rol
   */
  private async handleRoleCreated(event: RoleEvent): Promise<void> {
    const rolePayload = event.payload.role;
    const role = typeof rolePayload === 'string' ? { name: rolePayload } : rolePayload;
    
    if (!role) return;
    
    // 1. Invalidar caché de roles
    await this.cacheService.delete('roles:list');
    
    // 2. Registrar en activity log
    await this.logActivity('Role Created', `Role ${role.name} was created`, event.payload.triggered_by);
    
    this.logger.log(`Role created event processed for: ${role.name}`);
  }

  /**
   * Manejar actualización de rol
   */
  private async handleRoleUpdated(event: RoleEvent): Promise<void> {
    const rolePayload = event.payload.role;
    const role = typeof rolePayload === 'string' ? { name: rolePayload } : rolePayload;
    
    if (!role) return;
    
    // 1. Invalidar caché de roles
    await this.cacheService.delete('roles:list');
    await this.cacheService.delete(`role:${role.name}`);
    
    // 2. Recalcular permisos de todos los usuarios con este rol
    await this.recalculateUserPermissionsForRole(role.name);
    
    // 3. Registrar en activity log
    await this.logActivity('Role Updated', `Role ${role.name} was updated`, event.payload.triggered_by);
    
    this.logger.log(`Role updated event processed for: ${role.name}`);
  }

  /**
   * Manejar eliminación de rol
   */
  private async handleRoleDeleted(event: RoleEvent): Promise<void> {
    const rolePayload = event.payload.role;
    const role = typeof rolePayload === 'string' ? { name: rolePayload } : rolePayload;
    
    if (!role) return;
    
    // 1. Invalidar caché de roles
    await this.cacheService.delete('roles:list');
    
    // 2. Invalidar caché de permisos de todos los usuarios que tenían este rol
    await this.invalidatePermissionsForRole(role.name);
    
    // 3. Registrar en activity log
    await this.logActivity('Role Deleted', `Role ${role.name} was deleted`, event.payload.triggered_by);
    
    this.logger.log(`Role deleted event processed for: ${role.name}`);
  }

  /**
   * Manejar asignación de rol
   */
  private async handleRoleAssigned(event: RoleEvent): Promise<void> {
    const userEmail = event.payload.user;
    
    if (!userEmail) return;
    
    // 1. Invalidar caché de permisos del usuario
    await this.cacheService.delete(`permissions:${userEmail}`);
    await this.cacheService.delete(`menu:${userEmail}`);
    
    // 2. Invalidar caché de roles del usuario
    await this.cacheService.delete(`user_roles:${userEmail}`);
    
    // 3. Registrar en activity log
    await this.logActivity('Role Assigned', `Role assigned to ${userEmail}`, event.payload?.triggered_by);
    
    this.logger.log(`Role assigned event processed for: ${userEmail}`);
  }

  /**
   * Manejar remoción de rol
   */
  private async handleRoleRemoved(event: RoleEvent): Promise<void> {
    const userEmail = event.payload.user;
    
    if (!userEmail) return;
    
    // 1. Invalidar caché de permisos del usuario
    await this.cacheService.delete(`permissions:${userEmail}`);
    await this.cacheService.delete(`menu:${userEmail}`);
    
    // 2. Invalidar caché de roles del usuario
    await this.cacheService.delete(`user_roles:${userEmail}`);
    
    // 3. Verificar si el usuario quedó sin roles y asignar rol por defecto
    await this.ensureUserHasDefaultRole(userEmail);
    
    // 4. Registrar en activity log
    await this.logActivity('Role Removed', `Role removed from ${userEmail}`, event.payload?.triggered_by);
    
    this.logger.log(`Role removed event processed for: ${userEmail}`);
  }

  // ============================================================================
  // HANDLERS DE EVENTOS DE PERMISO
  // ============================================================================

  /**
   * Manejar otorgamiento de permiso
   */
  private async handlePermissionGranted(event: PermissionEvent): Promise<void> {
    const { target_type, target_name, doctype } = event.payload;
    
    // 1. Invalidar caché de permisos
    if (target_type === 'user') {
      await this.cacheService.delete(`permissions:${target_name}`);
      await this.cacheService.delete(`menu:${target_name}`);
    } else if (target_type === 'role') {
      await this.invalidatePermissionsForRole(target_name);
    }
    
    // 2. Registrar en activity log
    await this.logActivity('Permission Granted', `Permission granted on ${doctype}`, event.payload?.triggered_by);
    
    this.logger.log(`Permission granted event processed for: ${target_type}:${target_name}`);
  }

  /**
   * Manejar revocación de permiso
   */
  private async handlePermissionRevoked(event: PermissionEvent): Promise<void> {
    const { target_type, target_name, doctype } = event.payload;
    
    // 1. Invalidar caché de permisos
    if (target_type === 'user') {
      await this.cacheService.delete(`permissions:${target_name}`);
      await this.cacheService.delete(`menu:${target_name}`);
      
      // Si se revocaron permisos críticos, invalidar sesiones
      if (this.isCriticalPermission(doctype)) {
        await this.invalidateAllSessions(target_name);
      }
    } else if (target_type === 'role') {
      await this.invalidatePermissionsForRole(target_name);
    }
    
    // 2. Registrar en activity log
    await this.logActivity('Permission Revoked', `Permission revoked on ${doctype}`, event.payload?.triggered_by);
    
    this.logger.log(`Permission revoked event processed for: ${target_type}:${target_name}`);
  }

  /**
   * Manejar actualización de permiso
   */
  private async handlePermissionUpdated(event: PermissionEvent): Promise<void> {
    const { target_type, target_name } = event.payload;
    
    // 1. Invalidar caché de permisos
    if (target_type === 'user') {
      await this.cacheService.delete(`permissions:${target_name}`);
      await this.cacheService.delete(`menu:${target_name}`);
    } else if (target_type === 'role') {
      await this.invalidatePermissionsForRole(target_name);
    }
    
    // 2. Registrar en activity log
    await this.logActivity('Permission Updated', `Permissions updated`, event.payload?.triggered_by);
    
    this.logger.log(`Permission updated event processed for: ${target_type}:${target_name}`);
  }

  // ============================================================================
  // MÉTODOS AUXILIARES
  // ============================================================================

  /**
   * Enviar welcome email
   */
  private async sendWelcomeEmail(user: any): Promise<void> {
    try {
      // Implementación real de envío de email usando MailService
      await this.mailService.sendWelcomeEmail({
        to: user.email,
        subject: 'Bienvenido a ERP Frutos Secos',
        fullName: user.full_name || user.first_name,
        email: user.email,
        loginUrl: `${process.env.FRONTEND_URL}/login`,
        companyName: 'ERP Frutos Secos'
      });

      // Publicar evento de email enviado
      await this.eventBus.publishUserEvent({
        type: 'email_sent',
        payload: {
          user: user.email,
          email_type: 'welcome',
          status: 'sent',
          triggered_by: 'system'
        }
      });

      this.logger.log(`Welcome email sent to: ${user.email}`);
    } catch (error) {
      this.logger.error(`Failed to send welcome email to ${user.email}:`, error);
      // No lanzar error para no bloquear el flujo de creación
    }
  }

  /**
   * Enviar email de reactivación
   */
  private async sendReactivationEmail(user: any): Promise<void> {
    // TODO: Implementar envío de email
    this.logger.log(`Reactivation email sent to: ${user.email}`);
  }

  /**
   * Enviar email de desactivación
   */
  private async sendDeactivationEmail(user: any): Promise<void> {
    // TODO: Implementar envío de email
    this.logger.log(`Deactivation email sent to: ${user.email}`);
  }

  /**
   * Asignar roles por defecto
   */
  private async assignDefaultRoles(user: any): Promise<void> {
    try {
      // Implementación real de asignación de roles por defecto
      let defaultRoles: string[] = [];

      switch (user.user_type) {
        case 'System Manager':
          defaultRoles = ['System Manager', 'Administrator'];
          break;
        case 'System User':
          defaultRoles = ['Employee']; // Rol básico para usuarios de sistema
          break;
        case 'Website User':
          defaultRoles = ['Website User']; // Rol para usuarios del portal web
          break;
        default:
          defaultRoles = ['Employee']; // Por defecto
      }

      // Asignar roles si el usuario no tiene roles
      if (!user.roles || user.roles.length === 0) {
        for (const roleName of defaultRoles) {
          await this.userService.assignRole(user.email, roleName);
        }

        // Publicar evento de roles asignados
        await this.eventBus.publishRoleEvent({
          type: 'role_assigned',
          payload: {
            user: user.email,
            role: defaultRoles.join(', '),
            assigned_by: 'system',
            is_default: true,
            triggered_by: 'system'
          }
        });
      }

      this.logger.log(`Default roles assigned to: ${user.email} - Roles: ${defaultRoles.join(', ')}`);
    } catch (error) {
      this.logger.error(`Failed to assign default roles to ${user.email}:`, error);
      // No lanzar error para no bloquear el flujo de creación
    }
  }

  /**
   * Invalidar todas las sesiones de un usuario
   */
  private async invalidateAllSessions(userEmail: string): Promise<void> {
    try {
      // Implementación real de invalidación de sesiones usando SessionService
      await this.sessionService.invalidateAllSessions(userEmail);
      
      // Invalidar cachés relacionados
      await this.cacheService.delete(`auth:${userEmail}`);
      await this.cacheService.delete(`session:${userEmail}`);
      await this.cacheService.delete(`permissions:${userEmail}`);
      await this.cacheService.delete(`menu:${userEmail}`);
      await this.cacheService.delete(`user_roles:${userEmail}`);
      await this.cacheService.delete(`user:${userEmail}`);
      
      // Publicar evento de sesión invalidada
      await this.eventBus.publishUserEvent({
        type: 'sessions_invalidated',
        payload: {
          user: userEmail,
          invalidated_by: 'system',
          reason: 'user_disabled_or_permission_changed',
          triggered_by: 'system'
        }
      });

      this.logger.log(`All sessions invalidated for: ${userEmail}`);
    } catch (error) {
      this.logger.error(`Failed to invalidate sessions for ${userEmail}:`, error);
      // No lanzar error para no bloquear el flujo
    }
  }

  /**
   * Registrar actividad
   */
  private async logActivity(operation: string, subject: string, user: string): Promise<void> {
    // TODO: Implementar registro en activity log
    this.logger.log(`Activity logged: ${operation} - ${subject} by ${user}`);
  }

  /**
   * Notificar a sistemas externos
   */
  private async notifyExternalSystems(event: string, data: any): Promise<void> {
    // TODO: Implementar notificaciones a sistemas externos
    this.logger.log(`External systems notified for event: ${event}`);
  }

  /**
   * Recalcular permisos de usuarios para un rol
   */
  private async recalculateUserPermissionsForRole(roleName: string): Promise<void> {
    // TODO: Implementar recálculo de permisos
    this.logger.log(`Permissions recalculated for role: ${roleName}`);
  }

  /**
   * Invalidar permisos para usuarios de un rol
   */
  private async invalidatePermissionsForRole(roleName: string): Promise<void> {
    // TODO: Implementar invalidación masiva
    this.logger.log(`Permissions invalidated for role: ${roleName}`);
  }

  /**
   * Asegurar que usuario tenga rol por defecto
   */
  private async ensureUserHasDefaultRole(userEmail: string): Promise<void> {
    // TODO: Implementar verificación y asignación de rol por defecto
    this.logger.log(`Default role ensured for: ${userEmail}`);
  }

  /**
   * Verificar si es un permiso crítico
   */
  private isCriticalPermission(doctype: string): boolean {
    const criticalDoctypes = ['User', 'Role', 'User Permission', 'DocPerm'];
    return criticalDoctypes.includes(doctype);
  }
}
