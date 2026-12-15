import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { 
  User,
  Role,
  BulkOperation,
  BulkOperationResult,
  ApiResponse
} from '../interfaces/user-interfaces';
import { ErpNextClientService } from '../erpnext/erpnext-client.service';
import { EventBusService } from '../../events/event-bus.service';
import { CacheService } from './cache.service';

/**
 * Bulk Operations Service - Sprint 2 T2.3
 * Backend Specialist Implementation
 * 
 * Operaciones masivas de usuarios y roles
 * Importación/exportación en lote
 */
@Injectable()
export class BulkOperationsService {
  private readonly logger = new Logger(BulkOperationsService.name);
  private readonly erpNextBaseUrl: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService,
    private readonly erpNextClient: ErpNextClientService,
    private readonly eventBus: EventBusService,
    private readonly cacheService: CacheService
  ) {
    this.erpNextBaseUrl = this.configService.get<string>('ERPNEXT_API_URL') || 'http://erpnext-app:8000';
    this.logger.log(`BulkOperationsService initialized with ERPNext URL: ${this.erpNextBaseUrl}`);
  }

  // ============================================================================
  // OPERACIONES MASIVAS DE USUARIOS
  // ============================================================================

  /**
   * Crear usuarios en lote
   * Endpoint: POST /api/bulk/users/create
   */
  async bulkCreateUsers(users: Partial<User>[]): Promise<BulkOperationResult<User>> {
    this.logger.log(`Bulk creating ${users.length} users`);

    const operation: BulkOperation = {
      type: 'bulk_create_users',
      total: users.length,
      successful: [],
      failed: [],
      warnings: []
    };

    for (const userData of users) {
      try {
        // Validar datos requeridos
        if (!userData.email || !userData.first_name) {
          operation.failed.push({
            index: operation.successful.length + operation.failed.length,
            data: userData,
            error: 'Email and first_name are required'
          });
          continue;
        }

        // Verificar si el usuario ya existe
        const existingUser = await this.checkUserExists(userData.email);
        if (existingUser) {
          operation.warnings.push({
            index: operation.successful.length + operation.failed.length,
            data: userData,
            warning: `User ${userData.email} already exists`
          });
          continue;
        }

        // Crear usuario en ERPNext
        const erpNextData = this.transformUserToErpNext(userData);
        const response = await this.erpNextClient.insert('User', erpNextData);
        const createdUser = this.transformErpNextUser(response.data);

        operation.successful.push({
          index: operation.successful.length,
          data: createdUser
        });

        // Invalidar caché
        await this.cacheService.delete('users:list');

        // Publicar evento
        await this.eventBus.publishUserEvent({
          type: 'user_created',
          payload: {
            user: createdUser,
            timestamp: new Date().toISOString(),
            triggered_by: 'bulk_operation'
          }
        });

      } catch (error) {
        operation.failed.push({
          index: operation.successful.length + operation.failed.length,
          data: userData,
          error: (error as Error).message
        });
      }
    }

    this.logger.log(`Bulk create users completed. Success: ${operation.successful.length}, Failed: ${operation.failed.length}`);
    return operation;
  }

  /**
   * Actualizar usuarios en lote
   * Endpoint: PUT /api/bulk/users/update
   */
  async bulkUpdateUsers(updates: Array<{ email: string; data: Partial<User> }>): Promise<BulkOperationResult<User>> {
    this.logger.log(`Bulk updating ${updates.length} users`);

    const operation: BulkOperation = {
      type: 'bulk_update_users',
      total: updates.length,
      successful: [],
      failed: [],
      warnings: []
    };

    for (const update of updates) {
      try {
        // Verificar que el usuario exista
        const existingUser = await this.getUserByEmail(update.email);
        if (!existingUser) {
          operation.failed.push({
            index: operation.successful.length + operation.failed.length,
            data: update,
            error: `User ${update.email} not found`
          });
          continue;
        }

        // Actualizar usuario en ERPNext
        const erpNextData = this.transformUserToErpNext({ ...existingUser, ...update.data });
        const response = await this.erpNextClient.update('User', update.email, erpNextData);
        const updatedUser = this.transformErpNextUser(response.data);

        operation.successful.push({
          index: operation.successful.length,
          data: updatedUser
        });

        // Invalidar caché
        await this.cacheService.delete(`user:${update.email}`);
        await this.cacheService.delete('users:list');

        // Publicar evento
        await this.eventBus.publishUserEvent({
          type: 'user_updated',
          payload: {
            user: updatedUser,
            timestamp: new Date().toISOString(),
            triggered_by: 'bulk_operation'
          }
        });

      } catch (error) {
        operation.failed.push({
          index: operation.successful.length + operation.failed.length,
          data: update,
          error: (error as Error).message
        });
      }
    }

    this.logger.log(`Bulk update users completed. Success: ${operation.successful.length}, Failed: ${operation.failed.length}`);
    return operation;
  }

  /**
   * Eliminar usuarios en lote
   * Endpoint: DELETE /api/bulk/users/delete
   */
  async bulkDeleteUsers(emails: string[]): Promise<BulkOperationResult<string>> {
    this.logger.log(`Bulk deleting ${emails.length} users`);

    const operation: BulkOperation = {
      type: 'bulk_delete_users',
      total: emails.length,
      successful: [],
      failed: [],
      warnings: []
    };

    for (const email of emails) {
      try {
        // No permitir eliminar usuarios críticos
        if (this.isCriticalUser(email)) {
          operation.warnings.push({
            index: operation.successful.length + operation.failed.length,
            data: email,
            warning: `Cannot delete critical user ${email}`
          });
          continue;
        }

        // Verificar que el usuario exista
        const existingUser = await this.getUserByEmail(email);
        if (!existingUser) {
          operation.warnings.push({
            index: operation.successful.length + operation.failed.length,
            data: email,
            warning: `User ${email} not found`
          });
          continue;
        }

        // Eliminar usuario de ERPNext
        await this.erpNextClient.delete('User', email);

        operation.successful.push({
          index: operation.successful.length,
          data: email
        });

        // Invalidar caché
        await this.cacheService.delete(`user:${email}`);
        await this.cacheService.delete('users:list');

        // Publicar evento
        await this.eventBus.publishUserEvent({
          type: 'user_deleted',
          payload: {
            user: existingUser,
            timestamp: new Date().toISOString(),
            triggered_by: 'bulk_operation'
          }
        });

      } catch (error) {
        operation.failed.push({
          index: operation.successful.length + operation.failed.length,
          data: email,
          error: (error as Error).message
        });
      }
    }

    this.logger.log(`Bulk delete users completed. Success: ${operation.successful.length}, Failed: ${operation.failed.length}`);
    return operation;
  }

  /**
   * Habilitar/deshabilitar usuarios en lote
   * Endpoint: PUT /api/bulk/users/toggle-status
   */
  async bulkToggleUserStatus(emails: string[], enabled: boolean): Promise<BulkOperationResult<User>> {
    this.logger.log(`Bulk toggling status for ${emails.length} users to ${enabled ? 'enabled' : 'disabled'}`);

    const operation: BulkOperation = {
      type: 'bulk_toggle_user_status',
      total: emails.length,
      successful: [],
      failed: [],
      warnings: []
    };

    for (const email of emails) {
      try {
        // Verificar que el usuario exista
        const existingUser = await this.getUserByEmail(email);
        if (!existingUser) {
          operation.failed.push({
            index: operation.successful.length + operation.failed.length,
            data: email,
            error: `User ${email} not found`
          });
          continue;
        }

        // Actualizar estado en ERPNext
        const response = await this.erpNextClient.update('User', email, {
          enabled: enabled ? 1 : 0
        });
        const updatedUser = this.transformErpNextUser(response.data);

        operation.successful.push({
          index: operation.successful.length,
          data: updatedUser
        });

        // Invalidar caché
        await this.cacheService.delete(`user:${email}`);
        await this.cacheService.delete('users:list');

        // Publicar evento
        await this.eventBus.publishUserEvent({
          type: enabled ? 'user_enabled' : 'user_disabled',
          payload: {
            user: updatedUser,
            timestamp: new Date().toISOString(),
            triggered_by: 'bulk_operation'
          }
        });

      } catch (error) {
        operation.failed.push({
          index: operation.successful.length + operation.failed.length,
          data: email,
          error: (error as Error).message
        });
      }
    }

    this.logger.log(`Bulk toggle user status completed. Success: ${operation.successful.length}, Failed: ${operation.failed.length}`);
    return operation;
  }

  /**
   * Asignar roles a usuarios en lote
   * Endpoint: POST /api/bulk/users/assign-roles
   */
  async bulkAssignRoles(assignments: Array<{ email: string; roles: string[] }>): Promise<BulkOperationResult<User>> {
    this.logger.log(`Bulk assigning roles to ${assignments.length} users`);

    const operation: BulkOperation = {
      type: 'bulk_assign_roles',
      total: assignments.length,
      successful: [],
      failed: [],
      warnings: []
    };

    for (const assignment of assignments) {
      try {
        // Verificar que el usuario exista
        const existingUser = await this.getUserByEmail(assignment.email);
        if (!existingUser) {
          operation.failed.push({
            index: operation.successful.length + operation.failed.length,
            data: assignment,
            error: `User ${assignment.email} not found`
          });
          continue;
        }

        // Remover roles existentes
        await this.removeAllRolesFromUser(assignment.email);

        // Asignar nuevos roles
        for (const roleName of assignment.roles) {
          await this.assignRoleToUser(assignment.email, roleName);
        }

        // Obtener usuario actualizado
        const updatedUser = await this.getUserByEmail(assignment.email);

        operation.successful.push({
          index: operation.successful.length,
          data: updatedUser
        });

        // Invalidar caché
        await this.cacheService.delete(`user:${assignment.email}`);
        await this.cacheService.delete(`user_roles:${assignment.email}`);
        await this.cacheService.delete('users:list');

        // Publicar evento
        await this.eventBus.publishRoleEvent({
          type: 'role_assigned',
          payload: {
            user: assignment.email,
            timestamp: new Date().toISOString(),
            triggered_by: 'bulk_operation'
          }
        });

      } catch (error) {
        operation.failed.push({
          index: operation.successful.length + operation.failed.length,
          data: assignment,
          error: (error as Error).message
        });
      }
    }

    this.logger.log(`Bulk assign roles completed. Success: ${operation.successful.length}, Failed: ${operation.failed.length}`);
    return operation;
  }

  // ============================================================================
  // OPERACIONES MASIVAS DE ROLES
  // ============================================================================

  /**
   * Crear roles en lote
   * Endpoint: POST /api/bulk/roles/create
   */
  async bulkCreateRoles(roles: Partial<Role>[]): Promise<BulkOperationResult<Role>> {
    this.logger.log(`Bulk creating ${roles.length} roles`);

    const operation: BulkOperation = {
      type: 'bulk_create_roles',
      total: roles.length,
      successful: [],
      failed: [],
      warnings: []
    };

    for (const roleData of roles) {
      try {
        // Validar datos requeridos
        if (!roleData.name) {
          operation.failed.push({
            index: operation.successful.length + operation.failed.length,
            data: roleData,
            error: 'Role name is required'
          });
          continue;
        }

        // Verificar si el rol ya existe
        const existingRole = await this.checkRoleExists(roleData.name);
        if (existingRole) {
          operation.warnings.push({
            index: operation.successful.length + operation.failed.length,
            data: roleData,
            warning: `Role ${roleData.name} already exists`
          });
          continue;
        }

        // Crear rol en ERPNext
        const erpNextData = this.transformRoleToErpNext(roleData);
        const response = await this.erpNextClient.insert('Role', erpNextData);
        const createdRole = this.transformErpNextRole(response.data);

        operation.successful.push({
          index: operation.successful.length,
          data: createdRole
        });

        // Invalidar caché
        await this.cacheService.delete('roles:list');

        // Publicar evento
        await this.eventBus.publishRoleEvent({
          type: 'role_created',
          payload: {
            role: createdRole,
            timestamp: new Date().toISOString(),
            triggered_by: 'bulk_operation'
          }
        });

      } catch (error) {
        operation.failed.push({
          index: operation.successful.length + operation.failed.length,
          data: roleData,
          error: (error as Error).message
        });
      }
    }

    this.logger.log(`Bulk create roles completed. Success: ${operation.successful.length}, Failed: ${operation.failed.length}`);
    return operation;
  }

  /**
   * Eliminar roles en lote
   * Endpoint: DELETE /api/bulk/roles/delete
   */
  async bulkDeleteRoles(roleNames: string[]): Promise<BulkOperationResult<string>> {
    this.logger.log(`Bulk deleting ${roleNames.length} roles`);

    const operation: BulkOperation = {
      type: 'bulk_delete_roles',
      total: roleNames.length,
      successful: [],
      failed: [],
      warnings: []
    };

    for (const roleName of roleNames) {
      try {
        // No permitir eliminar roles críticos
        if (this.isCriticalRole(roleName)) {
          operation.warnings.push({
            index: operation.successful.length + operation.failed.length,
            data: roleName,
            warning: `Cannot delete critical role ${roleName}`
          });
          continue;
        }

        // Verificar que no haya usuarios asignados
        const usersWithRole = await this.getUsersWithRole(roleName);
        if (usersWithRole.length > 0) {
          operation.warnings.push({
            index: operation.successful.length + operation.failed.length,
            data: roleName,
            warning: `Cannot delete role ${roleName}. It has ${usersWithRole.length} users assigned`
          });
          continue;
        }

        // Eliminar rol de ERPNext
        await this.erpNextClient.delete('Role', roleName);

        operation.successful.push({
          index: operation.successful.length,
          data: roleName
        });

        // Invalidar caché
        await this.cacheService.delete(`role:${roleName}`);
        await this.cacheService.delete('roles:list');

        // Publicar evento
        await this.eventBus.publishRoleEvent({
          type: 'role_deleted',
          payload: {
            role: { 
  name: roleName,
  disabled: false,
  desk_access: true,
  is_custom: false,
  permissions: [],
  blocked_modules: [],
  creation: new Date().toISOString(),
  modified: new Date().toISOString()
},
            timestamp: new Date().toISOString(),
            triggered_by: 'bulk_operation'
          }
        });

      } catch (error) {
        operation.failed.push({
          index: operation.successful.length + operation.failed.length,
          data: roleName,
          error: (error as Error).message
        });
      }
    }

    this.logger.log(`Bulk delete roles completed. Success: ${operation.successful.length}, Failed: ${operation.failed.length}`);
    return operation;
  }

  /**
   * Actualizar permisos de roles en lote
   * Endpoint: PUT /api/bulk/roles/update-permissions
   */
  async bulkUpdateRolePermissions(updates: Array<{ roleName: string; permissions: any[] }>): Promise<BulkOperationResult<Role>> {
    this.logger.log(`Bulk updating permissions for ${updates.length} roles`);

    const operation: BulkOperation = {
      type: 'bulk_update_role_permissions',
      total: updates.length,
      successful: [],
      failed: [],
      warnings: []
    };

    for (const update of updates) {
      try {
        // Verificar que el rol exista
        const existingRole = await this.getRoleByName(update.roleName);
        if (!existingRole) {
          operation.failed.push({
            index: operation.successful.length + operation.failed.length,
            data: update,
            error: `Role ${update.roleName} not found`
          });
          continue;
        }

        // Actualizar permisos
        await this.updateRolePermissions(update.roleName, update.permissions);

        // Obtener rol actualizado
        const updatedRole = await this.getRoleByName(update.roleName);

        operation.successful.push({
          index: operation.successful.length,
          data: updatedRole
        });

        // Invalidar caché
        await this.cacheService.delete(`role:${update.roleName}`);
        await this.cacheService.delete('roles:list');

        // Publicar evento
        await this.eventBus.publishPermissionEvent({
          type: 'permission_updated',
          payload: {
            target_type: 'role',
            target_name: update.roleName,
            doctype: 'multiple',
            permissions: update.permissions,
            timestamp: new Date().toISOString(),
            triggered_by: 'bulk_operation'
          }
        });

      } catch (error) {
        operation.failed.push({
          index: operation.successful.length + operation.failed.length,
          data: update,
          error: (error as Error).message
        });
      }
    }

    this.logger.log(`Bulk update role permissions completed. Success: ${operation.successful.length}, Failed: ${operation.failed.length}`);
    return operation;
  }

  // ============================================================================
  // UTILIDADES Y VALIDACIONES
  // ============================================================================

  /**
   * Validar datos de usuarios para operación masiva
   */
  async validateBulkUserData(users: Partial<User>[]): Promise<{
    valid: Partial<User>[];
    invalid: Array<{ index: number; data: Partial<User>; errors: string[] }>;
  }> {
    const valid: Partial<User>[] = [];
    const invalid: Array<{ index: number; data: Partial<User>; errors: string[] }> = [];

    users.forEach((user, index) => {
      const errors: string[] = [];

      // Validaciones requeridas
      if (!user.email) errors.push('Email is required');
      else if (!this.isValidEmail(user.email)) errors.push('Invalid email format');

      if (!user.first_name) errors.push('First name is required');
      else if (!this.isValidName(user.first_name)) errors.push('Invalid first name format');

      if (user.last_name && !this.isValidName(user.last_name)) {
        errors.push('Invalid last name format');
      }

      if (errors.length > 0) {
        invalid.push({ index, data: user, errors });
      } else {
        valid.push(user);
      }
    });

    return { valid, invalid };
  }

  /**
   * Previsualizar operación masiva
   */
  async previewBulkOperation(type: string, data: any[]): Promise<{
    preview: Array<{ data: any; warnings: string[]; errors: string[] }>;
    summary: { total: number; estimatedTime: number; risks: string[] };
  }> {
    this.logger.log(`Previewing bulk operation: ${type} with ${data.length} items`);

    const preview = [];
    const risks: string[] = [];
    let estimatedTime = 0;

    switch (type) {
      case 'bulk_create_users':
        estimatedTime = data.length * 2; // 2 segundos por usuario
        for (const user of data) {
          const warnings: string[] = [];
          const errors: string[] = [];

          if (!user.email) errors.push('Email required');
          else if (await this.checkUserExists(user.email)) warnings.push('User already exists');

          preview.push({ data: user, warnings, errors });
        }
        break;

      case 'bulk_delete_users':
        estimatedTime = data.length * 1; // 1 segundo por usuario
        risks.push('Users with active sessions will be logged out');
        
        for (const email of data) {
          const warnings: string[] = [];
          const errors: string[] = [];

          if (this.isCriticalUser(email)) warnings.push('Critical user - deletion not recommended');
          else if (!(await this.getUserByEmail(email))) errors.push('User not found');

          preview.push({ data: email, warnings, errors });
        }
        break;

      case 'bulk_create_roles':
        estimatedTime = data.length * 1.5; // 1.5 segundos por rol
        for (const role of data) {
          const warnings: string[] = [];
          const errors: string[] = [];

          if (!role.name) errors.push('Role name required');
          else if (await this.checkRoleExists(role.name)) warnings.push('Role already exists');

          preview.push({ data: role, warnings, errors });
        }
        break;

      default:
        throw new BadRequestException(`Unknown bulk operation type: ${type}`);
    }

    return {
      preview,
      summary: {
        total: data.length,
        estimatedTime,
        risks
      }
    };
  }

  /**
   * Obtener estado de operación masiva
   */
  async getBulkOperationStatus(operationId: string): Promise<{
    operation: BulkOperation;
    status: 'pending' | 'running' | 'completed' | 'failed';
    progress: number;
    estimatedTimeRemaining: number;
  }> {
    // Mock de estado de operación
    // En producción, esto vendría de una base de datos de operaciones
    return {
      operation: {
        type: 'bulk_create_users',
        total: 100,
        successful: [],
        failed: [],
        warnings: []
      },
      status: 'running',
      progress: 45,
      estimatedTimeRemaining: 55
    };
  }

  // ============================================================================
  // MÉTODOS PRIVADOS
  // ============================================================================

  /**
   * Verificar si usuario existe
   */
  private async checkUserExists(email: string): Promise<boolean> {
    try {
      await this.erpNextClient.get('User', email, { fields: ['name'] });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Verificar si rol existe
   */
  private async checkRoleExists(name: string): Promise<boolean> {
    try {
      await this.erpNextClient.get('Role', name, { fields: ['name'] });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Obtener usuario por email
   */
  private async getUserByEmail(email: string): Promise<User> {
    const response = await this.erpNextClient.get('User', email, { fields: ['*'] });
    return this.transformErpNextUser(response.data);
  }

  /**
   * Obtener rol por nombre
   */
  private async getRoleByName(name: string): Promise<Role> {
    const response = await this.erpNextClient.get('Role', name, { fields: ['*'] });
    return this.transformErpNextRole(response.data);
  }

  /**
   * Obtener usuarios con rol específico
   */
  private async getUsersWithRole(roleName: string): Promise<string[]> {
    const response = await this.erpNextClient.get('Has Role', {
      filters: [['role', '=', roleName]],
      fields: ['parent']
    });

    return response.data.map((hr: any) => hr.parent);
  }

  /**
   * Remover todos los roles de usuario
   */
  private async removeAllRolesFromUser(email: string): Promise<void> {
    const userRoles = await this.erpNextClient.get('Has Role', {
      filters: [['parent', '=', email]],
      fields: ['name']
    });

    for (const userRole of userRoles.data) {
      await this.erpNextClient.delete('Has Role', userRole.name);
    }
  }

  /**
   * Asignar rol a usuario
   */
  private async assignRoleToUser(email: string, roleName: string): Promise<void> {
    await this.erpNextClient.insert('Has Role', {
      parent: email,
      role: roleName,
      parenttype: 'User'
    });
  }

  /**
   * Actualizar permisos de rol
   */
  private async updateRolePermissions(roleName: string, permissions: any[]): Promise<void> {
    // Implementar lógica de actualización de permisos
    await this.erpNextClient.call('frappe.core.page.permission_manager.permission_manager.update', {
      role: roleName,
      permissions: permissions
    });
  }

  /**
   * Verificar si es usuario crítico
   */
  private isCriticalUser(email: string): boolean {
    const criticalUsers = ['administrator', 'admin', 'guest'];
    return criticalUsers.includes(email.toLowerCase());
  }

  /**
   * Verificar si es rol crítico
   */
  private isCriticalRole(roleName: string): boolean {
    const criticalRoles = ['Administrator', 'System Manager', 'All', 'Guest'];
    return criticalRoles.includes(roleName);
  }

  /**
   * Validar formato de email
   */
  private isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  /**
   * Validar formato de nombre
   */
  private isValidName(name: string): boolean {
    const nameRegex = /^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s'-]+$/;
    return nameRegex.test(name);
  }

  /**
   * Transformar usuario a formato ERPNext
   */
  private transformUserToErpNext(user: Partial<User>): any {
    return {
      email: user.email,
      first_name: user.first_name,
      last_name: user.last_name || '',
      full_name: `${user.first_name} ${user.last_name || ''}`.trim(),
      enabled: user.enabled ? 1 : 0,
      user_type: user.user_type || 'System User',
      two_factor_auth: user.two_factor_auth ? 1 : 0,
      phone: user.phone || '',
      mobile_no: user.mobile_no || '',
      gender: user.gender || '',
      birth_date: user.birth_date || '',
      bio: user.bio || '',
      location: user.location || '',
      simultaneous_sessions: user.simultaneous_sessions || 1,
      restrict_ip: user.restrict_ip || '',
      login_after: user.login_after || '',
      login_before: user.login_before || '',
      bypass_restrict_ip_check_if_2fa: user.bypass_restrict_ip_check_if_2fa ? 1 : 0,
      role_profile_name: user.role_profile_name || '',
      module_profile: user.module_profile || ''
    };
  }

  /**
   * Transformar usuario de formato ERPNext
   */
  private transformErpNextUser(erpUser: any): User {
    return {
      name: erpUser.name,
      email: erpUser.email,
      first_name: erpUser.first_name,
      last_name: erpUser.last_name || '',
      full_name: erpUser.full_name || '',
      enabled: erpUser.enabled === 1,
      user_type: erpUser.user_type,
      two_factor_auth: erpUser.two_factor_auth === 1,
      roles: erpUser.roles || [],
      user_emails: erpUser.user_emails || [],
      social_logins: erpUser.social_logins || [],
      user_permissions: erpUser.user_permissions || [],
      block_modules: erpUser.block_modules || [],
      phone: erpUser.phone || '',
      mobile_no: erpUser.mobile_no || '',
      gender: erpUser.gender || '',
      birth_date: erpUser.birth_date || '',
      bio: erpUser.bio || '',
      location: erpUser.location || '',
      simultaneous_sessions: erpUser.simultaneous_sessions || 1,
      restrict_ip: erpUser.restrict_ip || '',
      login_after: erpUser.login_after || '',
      login_before: erpUser.login_before || '',
      bypass_restrict_ip_check_if_2fa: erpUser.bypass_restrict_ip_check_if_2fa === 1,
      role_profile_name: erpUser.role_profile_name || '',
      module_profile: erpUser.module_profile || '',
      creation: erpUser.creation,
      modified: erpUser.modified,
      docstatus: erpUser.docstatus
    };
  }

  /**
   * Transformar rol a formato ERPNext
   */
  private transformRoleToErpNext(role: Partial<Role>): any {
    return {
      name: role.name,
      disabled: role.disabled ? 1 : 0,
      desk_access: role.desk_access ? 1 : 0,
      is_custom: role.is_custom ? 1 : 0,
      restrict_to_domain: role.restrict_to_domain || '',
      search_bar: role.search_bar !== false ? 1 : 0,
      notifications: role.notifications !== false ? 1 : 0,
      list_sidebar: role.list_sidebar !== false ? 1 : 0,
      bulk_actions: role.bulk_actions !== false ? 1 : 0,
      view_switcher: role.view_switcher !== false ? 1 : 0,
      form_sidebar: role.form_sidebar !== false ? 1 : 0,
      two_factor_auth: role.two_factor_auth ? 1 : 0
    };
  }

  /**
   * Transformar rol de formato ERPNext
   */
  private transformErpNextRole(erpRole: any): Role {
    return {
      name: erpRole.name,
      disabled: erpRole.disabled === 1,
      desk_access: erpRole.desk_access === 1,
      is_custom: erpRole.is_custom === 1,
      restrict_to_domain: erpRole.restrict_to_domain || '',
      search_bar: erpRole.search_bar === 1,
      notifications: erpRole.notifications === 1,
      list_sidebar: erpRole.list_sidebar === 1,
      bulk_actions: erpRole.bulk_actions === 1,
      view_switcher: erpRole.view_switcher === 1,
      form_sidebar: erpRole.form_sidebar === 1,
      two_factor_auth: erpRole.two_factor_auth === 1,
      permissions: erpRole.permissions || [],
      blocked_modules: erpRole.blocked_modules || [],
      creation: erpRole.creation,
      modified: erpRole.modified
    };
  }
}
