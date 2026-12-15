import { Injectable, Logger, NotFoundException, ConflictException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { 
  UserPermission,
  UserPermissionFilters,
  UserPermissionEvent
} from '../interfaces/user-interfaces';
import { EventBusService } from '../../events/event-bus.service';
import { ErpNextClientService } from '../erpnext/erpnext-client.service';

/**
 * User Permission Service - Sprint 2 T2.1
 * Backend Specialist Implementation
 * 
 * Gestión de permisos granulares por usuario
 * Validaciones de negocio y seguridad
 * Publicación de eventos a NATS
 */
@Injectable()
export class UserPermissionService {
  private readonly logger = new Logger(UserPermissionService.name);
  private readonly erpNextBaseUrl: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService,
    private readonly eventBus: EventBusService,
    private readonly erpNextClient: ErpNextClientService
  ) {
    this.erpNextBaseUrl = this.configService.get<string>('ERPNEXT_API_URL') || 'http://erpnext-app:8000';
    this.logger.log(`UserPermissionService initialized with ERPNext URL: ${this.erpNextBaseUrl}`);
  }

  /**
   * Obtener permisos específicos de un usuario
   * Endpoint: GET /api/user-permissions/:userEmail
   */
  async getUserPermissions(userEmail: string, filters?: UserPermissionFilters): Promise<{ data: UserPermission[]; total: number }> {
    this.logger.log(`Getting user permissions for ${userEmail} with filters: ${JSON.stringify(filters)}`);

    try {
      // Construir filtros para ERPNext API
      const erpFilters = this.buildErpNextFilters(filters, userEmail);
      
      // Llamar a ERPNext API
      const response = await this.erpNextClient.get('User Permission', {
        filters: erpFilters,
        fields: ['name', 'user', 'allow', 'for_value', 'applicable_for', 'is_default', 'hide_descendants'],
        limit: filters?.limit || 100,
        start: filters?.offset || 0
      });

      const permissions: UserPermission[] = response.data.data.map((perm: any) => ({
        name: perm.name,
        user: perm.user,
        allow: perm.allow,
        for_value: perm.for_value,
        applicable_for: perm.applicable_for,
        is_default: perm.is_default,
        hide_descendants: perm.hide_descendants,
        creation: perm.creation,
        modified: perm.modified,
        owner: perm.owner,
        modified_by: perm.modified_by
      }));

      this.logger.log(`Retrieved ${permissions.length} user permissions for ${userEmail}`);
      return {
        data: permissions,
        total: response.data.total_count || permissions.length
      };
    } catch (error) {
      this.logger.error(`Error getting user permissions for ${userEmail}:`, error);
      throw error;
    }
  }

  /**
   * Conceder permiso específico a usuario
   * Endpoint: POST /api/user-permissions
   */
  async grantUserPermission(permission: Partial<UserPermission>): Promise<UserPermission> {
    this.logger.log(`Granting user permission: ${JSON.stringify(permission)}`);

    try {
      // Validaciones de negocio
      await this.validatePermissionData(permission);

      // Verificar si el permiso ya existe
      const existing = await this.checkExistingPermission(permission);
      if (existing) {
        throw new ConflictException('Permission already exists for this user');
      }

      // Crear permiso en ERPNext
      const response = await this.erpNextClient.insert('User Permission', {
        user: permission.user,
        allow: permission.allow,
        for_value: permission.for_value,
        applicable_for: permission.applicable_for,
        is_default: permission.is_default || false,
        hide_descendants: permission.hide_descendants || false
      });

      const newPermission: UserPermission = {
        name: response.data.name,
        user: response.data.user,
        allow: response.data.allow,
        for_value: response.data.for_value,
        applicable_for: response.data.applicable_for,
        is_default: response.data.is_default,
        hide_descendants: response.data.hide_descendants,
        creation: response.data.creation,
        modified: response.data.modified,
        owner: response.data.owner,
        modified_by: response.data.modified_by
      };

      // Publicar evento
      await this.publishPermissionEvent('permission_granted', newPermission);

      this.logger.log(`User permission granted successfully: ${newPermission.name}`);
      return newPermission;
    } catch (error) {
      this.logger.error(`Error granting user permission:`, error);
      throw error;
    }
  }

  /**
   * Revocar permiso específico de usuario
   * Endpoint: DELETE /api/user-permissions/:name
   */
  async revokeUserPermission(name: string): Promise<void> {
    this.logger.log(`Revoking user permission: ${name}`);

    try {
      // Obtener permiso antes de eliminar para el evento
      const permission = await this.erpNextClient.get('User Permission', name);
      
      // Eliminar permiso en ERPNext
      await this.erpNextClient.delete('User Permission', name);

      // Publicar evento
      await this.publishPermissionEvent('permission_revoked', permission.data);

      this.logger.log(`User permission revoked successfully: ${name}`);
    } catch (error) {
      this.logger.error(`Error revoking user permission ${name}:`, error);
      throw error;
    }
  }

  /**
   * Actualizar permiso existente
   * Endpoint: PUT /api/user-permissions/:name
   */
  async updateUserPermission(name: string, updates: Partial<UserPermission>): Promise<UserPermission> {
    this.logger.log(`Updating user permission ${name}: ${JSON.stringify(updates)}`);

    try {
      // Validaciones
      await this.validatePermissionData(updates);

      // Actualizar en ERPNext
      const response = await this.erpNextClient.update('User Permission', name, updates);

      const updatedPermission: UserPermission = {
        name: response.data.name,
        user: response.data.user,
        allow: response.data.allow,
        for_value: response.data.for_value,
        applicable_for: response.data.applicable_for,
        is_default: response.data.is_default,
        hide_descendants: response.data.hide_descendants,
        creation: response.data.creation,
        modified: response.data.modified,
        owner: response.data.owner,
        modified_by: response.data.modified_by
      };

      // Publicar evento
      await this.publishPermissionEvent('permission_updated', updatedPermission);

      this.logger.log(`User permission updated successfully: ${name}`);
      return updatedPermission;
    } catch (error) {
      this.logger.error(`Error updating user permission ${name}:`, error);
      throw error;
    }
  }

  /**
   * Verificar si usuario tiene permiso específico
   * Endpoint: POST /api/user-permissions/check
   */
  async checkUserPermission(userEmail: string, doctype: string, permission: string, documentId?: string): Promise<boolean> {
    this.logger.log(`Checking permission for user ${userEmail} on ${doctype}:${permission}`);

    try {
      // Lógica de validación de permisos
      // 1. Verificar permisos específicos de usuario
      const userPerms = await this.getUserPermissions(userEmail, {
        allow: doctype,
        for_value: documentId
      });

      if (userPerms.data.length > 0) {
        return true; // Usuario tiene permiso específico
      }

      // 2. Verificar permisos de rol (llamar a PermissionManagementService)
      // Esto se implementaría con inyección de dependencias
      
      // 3. Verificar permisos estándar del sistema
      const hasStandardPermission = await this.checkStandardPermission(userEmail, doctype, permission);
      
      this.logger.log(`Permission check result for ${userEmail}: ${hasStandardPermission}`);
      return hasStandardPermission;
    } catch (error) {
      this.logger.error(`Error checking user permission:`, error);
      return false;
    }
  }

  /**
   * Obtener permisos efectivos de un usuario (combinados)
   * Endpoint: GET /api/user-permissions/:userEmail/effective
   */
  async getEffectivePermissions(userEmail: string): Promise<{
    userPermissions: UserPermission[];
    rolePermissions: any[];
    effectivePermissions: string[];
  }> {
    this.logger.log(`Getting effective permissions for user: ${userEmail}`);

    try {
      // Obtener permisos específicos del usuario
      const userPerms = await this.getUserPermissions(userEmail);
      
      // Obtener permisos de rol (simulado)
      const rolePerms = await this.getUserRolePermissions(userEmail);
      
      // Combinar permisos efectivos
      const effectivePermissions = this.combinePermissions(userPerms.data, rolePerms);

      return {
        userPermissions: userPerms.data,
        rolePermissions: rolePerms,
        effectivePermissions
      };
    } catch (error) {
      this.logger.error(`Error getting effective permissions:`, error);
      throw error;
    }
  }

  // Métodos privados

  private buildErpNextFilters(filters?: UserPermissionFilters, userEmail?: string): any[] {
    const erpFilters: any[] = [];
    
    if (userEmail) {
      erpFilters.push(['user', '=', userEmail]);
    }
    
    if (filters?.allow) {
      erpFilters.push(['allow', '=', filters.allow]);
    }
    
    if (filters?.applicable_for) {
      erpFilters.push(['applicable_for', '=', filters.applicable_for]);
    }
    
    if (filters?.is_default !== undefined) {
      erpFilters.push(['is_default', '=', filters.is_default]);
    }

    return erpFilters;
  }

  private async validatePermissionData(permission: Partial<UserPermission>): Promise<void> {
    if (!permission.user) {
      throw new Error('User is required');
    }
    
    if (!permission.allow) {
      throw new Error('Allow (doctype) is required');
    }

    // Validar que el usuario exista
    try {
      await this.erpNextClient.get('User', permission.user);
    } catch (error) {
      throw new NotFoundException(`User ${permission.user} not found`);
    }

    // Validar que el doctype exista
    try {
      await this.erpNextClient.get('DocType', permission.allow);
    } catch (error) {
      throw new NotFoundException(`DocType ${permission.allow} not found`);
    }
  }

  private async checkExistingPermission(permission: Partial<UserPermission>): Promise<boolean> {
    try {
      const filters = this.buildErpNextFilters({
        allow: permission.allow,
        for_value: permission.for_value,
        applicable_for: permission.applicable_for
      }, permission.user);

      const response = await this.erpNextClient.get('User Permission', {
        filters: filters,
        limit: 1
      });

      return response.data.data.length > 0;
    } catch (error) {
      return false;
    }
  }

  private async checkStandardPermission(userEmail: string, doctype: string, permission: string): Promise<boolean> {
    // Lógica simplificada - en producción esto llamaría a los métodos estándar de ERPNext
    try {
      const result = await this.erpNextClient.call('frappe.client.has_permission', {
        doctype: doctype,
        ptype: permission,
        user: userEmail
      });
      
      return result.data || false;
    } catch (error) {
      return false;
    }
  }

  private async getUserRolePermissions(userEmail: string): Promise<any[]> {
    // Simulado - en producción esto obtendría los permisos de los roles del usuario
    return [];
  }

  private combinePermissions(userPerms: UserPermission[], rolePerms: any[]): string[] {
    // Combinar permisos de usuario y rol
    const permissions = new Set<string>();
    
    userPerms.forEach(perm => {
      permissions.add(`${perm.allow}:${perm.for_value || '*'}`);
    });
    
    rolePerms.forEach(perm => {
      permissions.add(`${perm.doctype}:${perm.permission}`);
    });
    
    return Array.from(permissions);
  }

  private async publishPermissionEvent(type: 'permission_granted' | 'permission_revoked' | 'permission_updated', permission: any): Promise<void> {
    const event: UserPermissionEvent = {
      type,
      payload: {
        target_type: 'user',
        target_name: permission.user,
        doctype: permission.allow,
        permissions: [permission.for_value || '*'],
        timestamp: new Date().toISOString(),
        triggered_by: 'system' // En producción sería el usuario actual
      }
    };

    await this.eventBus.publishPermissionEvent(event);
    this.logger.log(`Permission event published: ${type}`);
  }
}
