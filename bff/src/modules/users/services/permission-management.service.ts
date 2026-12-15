import { Injectable, Logger, NotFoundException, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { 
  UserPermission,
  PermissionEvent,
  DocPerm
} from '../interfaces/user-interfaces';
import { EventBusService } from '../../events/event-bus.service';
import { ErpNextClientService } from '../erpnext/erpnext-client.service';

/**
 * Permission Management Service - Sprint 1 T1.4
 * Backend Specialist Implementation
 * 
 * Gestión de permisos granulares y validación de acceso
 * Publicación de eventos a NATS
 * Validaciones de negocio y seguridad
 */
@Injectable()
export class PermissionManagementService {
  private readonly logger = new Logger(PermissionManagementService.name);
  private readonly erpNextBaseUrl: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService,
    private readonly eventBus: EventBusService,
    private readonly erpNextClient: ErpNextClientService
  ) {
    this.erpNextBaseUrl = this.configService.get<string>('ERPNEXT_API_URL') || 'http://erpnext-app:8000';
    this.logger.log(`PermissionManagementService initialized with ERPNext URL: ${this.erpNextBaseUrl}`);
  }

  /**
   * Verificar si un usuario tiene un permiso específico
   * Endpoint: POST /api/permissions/check
   */
  async hasPermission(user: string, doctype: string, permission: string): Promise<boolean> {
    this.logger.log(`Checking permission: ${user} -> ${doctype}.${permission}`);

    try {
      // Usar método de ERPNext para verificar permisos
      const response = await this.erpNextClient.call('frappe.client.has_permission', {
        doctype: doctype,
        docname: null,
        ptype: permission,
        user: user
      });

      const hasPermission = response.data === true || response.data === 1;
      
      this.logger.log(`Permission check result: ${user} -> ${doctype}.${permission} = ${hasPermission}`);
      return hasPermission;
    } catch (error) {
      this.logger.error(`Error checking permission ${user} -> ${doctype}.${permission}:`, error);
      return false;
    }
  }

  /**
   * Obtener permisos granulares de un usuario
   * Endpoint: GET /api/permissions/users/:user
   */
  async getUserPermissions(user: string): Promise<UserPermission[]> {
    this.logger.log(`Getting user permissions for: ${user}`);

    try {
      const response = await this.erpNextClient.get('User Permission', {
        filters: [['user', '=', user]],
        fields: ['*']
      });

      const permissions: UserPermission[] = response.data.map(this.transformErpNextUserPermission);
      
      this.logger.log(`Retrieved ${permissions.length} user permissions for ${user}`);
      return permissions;
    } catch (error) {
      this.logger.error(`Error getting user permissions for ${user}:`, error);
      throw error;
    }
  }

  /**
   * Otorgar permiso granular a usuario
   * Endpoint: POST /api/permissions/users/:user
   * Publica evento: permission_granted
   */
  async grantUserPermission(permission: Partial<UserPermission>): Promise<UserPermission> {
    this.logger.log(`Granting permission to user: ${permission.user} -> ${permission.allow}`);

    try {
      // Validaciones
      await this.validateUserPermission(permission);

      // Transformar a formato ERPNext
      const erpNextData = this.transformToErpNextUserPermission(permission);

      // Crear en ERPNext
      const response = await this.erpNextClient.insert('User Permission', erpNextData);
      const newPermission = this.transformErpNextUserPermission(response.data);

      // Publicar evento a NATS
      await this.eventBus.publishPermissionEvent({
        type: 'permission_granted',
        payload: {
          target_type: 'user',
          target_name: permission.user,
          doctype: permission.for_value || '*',
          permissions: [permission.allow],
          timestamp: new Date().toISOString(),
          triggered_by: 'system' // TODO: Obtener del contexto de autenticación
        }
      });

      this.logger.log(`Permission granted successfully: ${permission.user} -> ${permission.allow}`);
      return newPermission;
    } catch (error) {
      this.logger.error(`Error granting permission to ${permission.user}:`, error);
      throw error;
    }
  }

  /**
   * Revocar permiso granular de usuario
   * Endpoint: DELETE /api/permissions/users/:user/:permission
   * Publica evento: permission_revoked
   */
  async revokeUserPermission(name: string): Promise<void> {
    this.logger.log(`Revoking permission: ${name}`);

    try {
      // Obtener permiso antes de eliminar para el evento
      const permission = await this.getUserPermissionByName(name);

      // Eliminar en ERPNext
      await this.erpNextClient.delete('User Permission', name);

      // Publicar evento a NATS
      await this.eventBus.publishPermissionEvent({
        type: 'permission_revoked',
        payload: {
          target_type: 'user',
          target_name: permission.user,
          doctype: permission.for_value || '*',
          permissions: [permission.allow],
          timestamp: new Date().toISOString(),
          triggered_by: 'system'
        }
      });

      this.logger.log(`Permission revoked successfully: ${name}`);
    } catch (error) {
      this.logger.error(`Error revoking permission ${name}:`, error);
      throw error;
    }
  }

  /**
   * Obtener permisos de un rol
   * Endpoint: GET /api/permissions/roles/:role
   */
  async getRolePermissions(role: string): Promise<DocPerm[]> {
    this.logger.log(`Getting role permissions for: ${role}`);

    try {
      const response = await this.erpNextClient.get('DocPerm', {
        filters: [['parent', '=', role]],
        fields: ['*']
      });

      const permissions: DocPerm[] = response.data.map(this.transformErpNextDocPerm);
      
      this.logger.log(`Retrieved ${permissions.length} role permissions for ${role}`);
      return permissions;
    } catch (error) {
      this.logger.error(`Error getting role permissions for ${role}:`, error);
      throw error;
    }
  }

  /**
   * Actualizar permisos de un rol
   * Endpoint: PUT /api/permissions/roles/:role
   * Publica evento: permission_updated
   */
  async updateRolePermissions(role: string, permissions: DocPerm[]): Promise<void> {
    this.logger.log(`Updating permissions for role: ${role}`);

    try {
      // Validar que el rol exista
      await this.erpNextClient.get('Role', role);

      // Eliminar permisos existentes
      await this.erpNextClient.call('frappe.core.page.permission_manager.permission_manager.remove', {
        role: role,
        doctype: '*'
      });

      // Agregar nuevos permisos
      for (const perm of permissions) {
        await this.erpNextClient.call('frappe.core.page.permission_manager.permission_manager.add', {
          role: role,
          doctype: perm.parent,
          permlevel: perm.permlevel,
          read: perm.read ? 1 : 0,
          write: perm.write ? 1 : 0,
          create: perm.create ? 1 : 0,
          delete: perm.delete ? 1 : 0,
          submit: perm.submit ? 1 : 0,
          cancel: perm.cancel ? 1 : 0,
          amend: perm.amend ? 1 : 0,
          print: perm.print ? 1 : 0,
          email: perm.email ? 1 : 0,
          report: perm.report ? 1 : 0,
          import: perm.import ? 1 : 0,
          export: perm.export ? 1 : 0,
          share: perm.share ? 1 : 0,
          set_user_permissions: perm.set_user_permissions ? 1 : 0,
          if_owner: perm.if_owner ? 1 : 0
        });
      }

      // Publicar evento de permiso
      await this.eventBus.publishPermissionEvent({
        type: 'permission_updated',
        payload: {
          target_type: 'role',
          target_name: role,
          doctype: 'multiple',
          permissions: permissions.map(p => `${p.parent}:${this.getPermissionString(p)}`),
          timestamp: new Date().toISOString(),
          triggered_by: 'system'
        }
      });

      this.logger.log(`Permissions updated successfully for role: ${role}`);
    } catch (error) {
      this.logger.error(`Error updating permissions for role ${role}:`, error);
      throw error;
    }
  }

  /**
   * Validar permisos efectivos de un usuario (considerando jerarquía)
   * Endpoint: POST /api/permissions/effective
   */
  async getEffectivePermissions(user: string, doctype?: string): Promise<{
    user_permissions: UserPermission[];
    role_permissions: DocPerm[];
    effective_permissions: string[];
  }> {
    this.logger.log(`Getting effective permissions for user: ${user}`);

    try {
      // Obtener permisos directos del usuario
      const userPermissions = await this.getUserPermissions(user);

      // Obtener roles del usuario
      const userRolesResponse = await this.erpNextClient.get('Has Role', {
        filters: [['parent', '=', user]],
        fields: ['role']
      });
      const userRoles = userRolesResponse.data.map(hr => hr.role);

      // Obtener permisos de todos los roles del usuario
      const rolePermissions: DocPerm[] = [];
      for (const role of userRoles) {
        const perms = await this.getRolePermissions(role);
        rolePermissions.push(...perms);
      }

      // Calcular permisos efectivos (VR-007: Consistencia de permisos)
      const effectivePermissions = this.calculateEffectivePermissions(
        userPermissions,
        rolePermissions,
        doctype
      );

      return {
        user_permissions: userPermissions,
        role_permissions: rolePermissions,
        effective_permissions: effectivePermissions
      };
    } catch (error) {
      this.logger.error(`Error getting effective permissions for ${user}:`, error);
      throw error;
    }
  }

  /**
   * Invalidar caché de permisos de usuario
   * Endpoint: POST /api/permissions/cache/invalidate/:user
   */
  async invalidatePermissionCache(user: string): Promise<void> {
    this.logger.log(`Invalidating permission cache for user: ${user}`);

    try {
      // Invalidar caché en Redis (si está configurado)
      // TODO: Implementar cuando se agregue Redis
      
      // Publicar evento para que otros servicios invaliden su caché
      await this.eventBus.publishPermissionEvent({
        type: 'permission_updated',
        payload: {
          target_type: 'user',
          target_name: user,
          doctype: 'cache_invalidate',
          permissions: ['cache_invalidated'],
          timestamp: new Date().toISOString(),
          triggered_by: 'system'
        }
      });

      this.logger.log(`Permission cache invalidated for user: ${user}`);
    } catch (error) {
      this.logger.error(`Error invalidating permission cache for ${user}:`, error);
      throw error;
    }
  }

  // ============================================================================
  // MÉTODOS PRIVADOS - UTILIDADES
  // ============================================================================

  /**
   * Transformar UserPermission de ERPNext a nuestra interfaz
   */
  private transformErpNextUserPermission(erpPerm: any): UserPermission {
    return {
      name: erpPerm.name,
      user: erpPerm.user,
      allow: erpPerm.allow,
      for_value: erpPerm.for_value,
      is_default: erpPerm.is_default || false,
      hide_descendants: erpPerm.hide_descendants || false
    };
  }

  /**
   * Transformar nuestra interfaz a formato ERPNext
   */
  private transformToErpNextUserPermission(permission: Partial<UserPermission>): any {
    const erpData: any = {};

    if (permission.user) erpData.user = permission.user;
    if (permission.allow) erpData.allow = permission.allow;
    if (permission.for_value) erpData.for_value = permission.for_value;
    if (permission.is_default !== undefined) erpData.is_default = permission.is_default;
    if (permission.hide_descendants !== undefined) erpData.hide_descendants = permission.hide_descendants;

    return erpData;
  }

  /**
   * Transformar DocPerm de ERPNext a nuestra interfaz
   */
  private transformErpNextDocPerm(erpDocPerm: any): DocPerm {
    return {
      parent: erpDocPerm.parent,
      role: erpDocPerm.role,
      permlevel: erpDocPerm.permlevel,
      read: erpDocPerm.read === 1,
      write: erpDocPerm.write === 1,
      create: erpDocPerm.create === 1,
      delete: erpDocPerm.delete === 1,
      submit: erpDocPerm.submit === 1,
      cancel: erpDocPerm.cancel === 1,
      amend: erpDocPerm.amend === 1,
      print: erpDocPerm.print === 1,
      email: erpDocPerm.email === 1,
      report: erpDocPerm.report === 1,
      import: erpDocPerm.import === 1,
      export: erpDocPerm.export === 1,
      share: erpDocPerm.share === 1,
      set_user_permissions: erpDocPerm.set_user_permissions === 1,
      if_owner: erpDocPerm.if_owner === 1
    };
  }

  /**
   * Obtener permiso específico por nombre
   */
  private async getUserPermissionByName(name: string): Promise<UserPermission> {
    const response = await this.erpNextClient.get('User Permission', name);
    return this.transformErpNextUserPermission(response.data);
  }

  /**
   * Validar permiso de usuario
   */
  private async validateUserPermission(permission: Partial<UserPermission>): Promise<void> {
    if (!permission.user) {
      throw new ForbiddenException('User is required');
    }

    if (!permission.allow) {
      throw new ForbiddenException('Permission type is required');
    }

    // Verificar que el usuario exista
    try {
      await this.erpNextClient.get('User', permission.user);
    } catch (error) {
      throw new NotFoundException(`User ${permission.user} not found`);
    }

    // Verificar que no sea un permiso duplicado
    try {
      const existing = await this.erpNextClient.get('User Permission', {
        filters: [
          ['user', '=', permission.user],
          ['allow', '=', permission.allow],
          ['for_value', '=', permission.for_value || '']
        ]
      });

      if (existing.data.length > 0) {
        throw new ForbiddenException('Permission already exists for this user');
      }
    } catch (error) {
      if (error instanceof ForbiddenException) {
        throw error;
      }
      // OK, no existe
    }
  }

  /**
   * Calcular permisos efectivos considerando jerarquía
   * VR-007: Prioridad User Permission > Role Permission > DocPerm estándar
   */
  private calculateEffectivePermissions(
    userPermissions: UserPermission[],
    rolePermissions: DocPerm[],
    doctype?: string
  ): string[] {
    const effectivePermissions = new Set<string>();

    // 1. Permisos de rol (base)
    for (const perm of rolePermissions) {
      if (!doctype || perm.parent === doctype) {
        if (perm.read) effectivePermissions.add(`${perm.parent}:read`);
        if (perm.write) effectivePermissions.add(`${perm.parent}:write`);
        if (perm.create) effectivePermissions.add(`${perm.parent}:create`);
        if (perm.delete) effectivePermissions.add(`${perm.parent}:delete`);
        if (perm.submit) effectivePermissions.add(`${perm.parent}:submit`);
        if (perm.cancel) effectivePermissions.add(`${perm.parent}:cancel`);
        if (perm.amend) effectivePermissions.add(`${perm.parent}:amend`);
        if (perm.print) effectivePermissions.add(`${perm.parent}:print`);
        if (perm.email) effectivePermissions.add(`${perm.parent}:email`);
        if (perm.report) effectivePermissions.add(`${perm.parent}:report`);
        if (perm.import) effectivePermissions.add(`${perm.parent}:import`);
        if (perm.export) effectivePermissions.add(`${perm.parent}:export`);
        if (perm.share) effectivePermissions.add(`${perm.parent}:share`);
        if (perm.set_user_permissions) effectivePermissions.add(`${perm.parent}:set_user_permissions`);
      }
    }

    // 2. Permisos de usuario (sobreescriben a los de rol)
    for (const perm of userPermissions) {
      if (perm.is_default || !doctype || perm.for_value === doctype) {
        effectivePermissions.add(`${perm.for_value || '*'}:${perm.allow}`);
      }
    }

    // 3. Aplicar regla "most restrictive wins"
    return this.applyMostRestrictiveRule(Array.from(effectivePermissions));
  }

  /**
   * Aplicar regla "most restrictive wins"
   * Si hay deny y allow para el mismo permiso, deny gana
   */
  private applyMostRestrictiveRule(permissions: string[]): string[] {
    const permissionMap = new Map<string, boolean>();

    for (const perm of permissions) {
      const [doctype, action] = perm.split(':');
      const key = `${doctype}:${action}`;
      
      // Si ya existe un permiso, mantener el más restrictivo
      if (permissionMap.has(key)) {
        // Si el nuevo es deny, sobreescribir
        if (action === 'deny') {
          permissionMap.set(key, true);
        }
      } else {
        permissionMap.set(key, action === 'deny');
      }
    }

    // Convertir a array, eliminando los permisos denegados
    const result: string[] = [];
    for (const [perm, isDenied] of permissionMap.entries()) {
      if (!isDenied) {
        result.push(perm);
      }
    }

    return result;
  }

  /**
   * Obtener string de permisos para logging
   */
  private getPermissionString(perm: DocPerm): string {
    const permissions: string[] = [];
    if (perm.read) permissions.push('read');
    if (perm.write) permissions.push('write');
    if (perm.create) permissions.push('create');
    if (perm.delete) permissions.push('delete');
    if (perm.submit) permissions.push('submit');
    if (perm.cancel) permissions.push('cancel');
    if (perm.amend) permissions.push('amend');
    if (perm.print) permissions.push('print');
    if (perm.email) permissions.push('email');
    if (perm.report) permissions.push('report');
    if (perm.import) permissions.push('import');
    if (perm.export) permissions.push('export');
    if (perm.share) permissions.push('share');
    if (perm.set_user_permissions) permissions.push('set_user_permissions');
    return permissions.join(',');
  }

  /**
   * Obtener matriz de permisos completa
   * Endpoint: GET /api/permissions/matrix
   */
  async getPermissionMatrix(): Promise<{
    roles: string[];
    doctypes: string[];
    matrix: { [role: string]: { [doctype: string]: string[] } };
  }> {
    this.logger.log('Getting permission matrix');

    try {
      // Obtener todos los roles
      const rolesResponse = await this.erpNextClient.get('Role', {
        fields: ['name'],
        limit_page_length: 100
      });
      
      const roles = rolesResponse.data.map((role: any) => role.name);

      // Obtener todos los doctypes relevantes
      const doctypes = [
        'User', 'Role', 'User Permission', 'File', 'ToDo', 'Note',
        'Item', 'Sales Order', 'Purchase Order', 'Customer', 'Supplier'
      ];

      // Construir matriz de permisos
      const matrix: { [role: string]: { [doctype: string]: string[]; }; } = {};
      
      for (const role of roles) {
        matrix[role] = {};
        for (const doctype of doctypes) {
          matrix[role][doctype] = [];
        }
      }

      return {
        roles,
        doctypes,
        matrix
      };
    } catch (error) {
      this.logger.error('Error getting permission matrix:', error);
      throw error;
    }
  }
}
