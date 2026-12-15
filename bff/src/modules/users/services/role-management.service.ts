import { Injectable, Logger, NotFoundException, ConflictException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { 
  Role, 
  RoleFilters, 
  RoleEvent,
  DocPerm,
  BlockModule
} from '../interfaces/user-interfaces';
import { EventBusService } from '../../events/event-bus.service';
import { ErpNextClientService } from '../erpnext/erpnext-client.service';

/**
 * Role Management Service - Sprint 1 T1.3
 * Backend Specialist Implementation
 * 
 * Gestión completa de roles con integración a ERPNext
 * Publicación de eventos a NATS
 * Validaciones de negocio y seguridad
 */
@Injectable()
export class RoleManagementService {
  private readonly logger = new Logger(RoleManagementService.name);
  private readonly erpNextBaseUrl: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService,
    private readonly eventBus: EventBusService,
    private readonly erpNextClient: ErpNextClientService
  ) {
    this.erpNextBaseUrl = this.configService.get<string>('ERPNEXT_API_URL') || 'http://erpnext-app:8000';
    this.logger.log(`RoleManagementService initialized with ERPNext URL: ${this.erpNextBaseUrl}`);
  }

  /**
   * Obtener lista de roles con filtros
   * Endpoint: GET /api/roles
   */
  async getRoles(filters?: RoleFilters): Promise<{ data: Role[]; total: number }> {
    this.logger.log(`Getting roles with filters: ${JSON.stringify(filters)}`);

    try {
      // Construir filtros para ERPNext API
      const erpFilters = this.buildErpNextFilters(filters);
      
      // Llamar a ERPNext API
      const response = await this.erpNextClient.get('Role', {
        filters: erpFilters,
        fields: ['*'],
        limit_page_length: filters?.limit || 20,
        start: filters?.offset || 0
      });

      const roles: Role[] = response.data.map(this.transformErpNextRole);
      
      // Obtener total count
      const countResponse = await this.erpNextClient.count('Role', { filters: erpFilters });
      
      this.logger.log(`Retrieved ${roles.length} roles`);
      
      return {
        data: roles,
        total: countResponse
      };
    } catch (error) {
      this.logger.error('Error getting roles:', error);
      throw error;
    }
  }

  /**
   * Obtener rol específico por nombre
   * Endpoint: GET /api/roles/:name
   */
  async getRole(name: string): Promise<Role> {
    this.logger.log(`Getting role: ${name}`);

    try {
      const response = await this.erpNextClient.get('Role', name);
      const role = this.transformErpNextRole(response.data);
      
      this.logger.log(`Role retrieved: ${name}`);
      return role;
    } catch (error) {
      this.logger.error(`Error getting role ${name}:`, error);
      throw new NotFoundException(`Role ${name} not found`);
    }
  }

  /**
   * Crear nuevo rol
   * Endpoint: POST /api/roles
   * Publica evento: role_created
   */
  async createRole(roleData: Partial<Role>): Promise<Role> {
    this.logger.log(`Creating role: ${roleData.name}`);

    try {
      // Validaciones previas
      await this.validateRoleCreation(roleData);

      // Transformar a formato ERPNext
      const erpNextData = this.transformToErpNextRole(roleData);

      // Crear en ERPNext
      const response = await this.erpNextClient.insert('Role', erpNextData);
      const role = this.transformErpNextRole(response.data);

      // Publicar evento a NATS
      await this.eventBus.publishRoleEvent({
        type: 'role_created',
        payload: {
          role,
          timestamp: new Date().toISOString(),
          triggered_by: 'system' // TODO: Obtener del contexto de autenticación
        }
      });

      this.logger.log(`Role created successfully: ${role.name}`);
      return role;
    } catch (error) {
      this.logger.error('Error creating role:', error);
      
      if (error.response?.status === 409) {
        throw new ConflictException('Role with this name already exists');
      }
      
      throw error;
    }
  }

  /**
   * Actualizar rol existente
   * Endpoint: PUT /api/roles/:name
   * Publica evento: role_updated
   */
  async updateRole(name: string, roleData: Partial<Role>): Promise<Role> {
    this.logger.log(`Updating role: ${name}`);

    try {
      // Validaciones
      await this.validateRoleUpdate(name, roleData);

      // Transformar a formato ERPNext
      const erpNextData = this.transformToErpNextRole(roleData);

      // Actualizar en ERPNext
      const response = await this.erpNextClient.update('Role', name, erpNextData);
      const role = this.transformErpNextRole(response.data);

      // Publicar evento a NATS
      await this.eventBus.publishRoleEvent({
        type: 'role_updated',
        payload: {
          role,
          timestamp: new Date().toISOString(),
          triggered_by: 'system' // TODO: Obtener del contexto de autenticación
        }
      });

      this.logger.log(`Role updated successfully: ${name}`);
      return role;
    } catch (error) {
      this.logger.error(`Error updating role ${name}:`, error);
      throw error;
    }
  }

  /**
   * Eliminar rol
   * Endpoint: DELETE /api/roles/:name
   * Publica evento: role_deleted
   */
  async deleteRole(name: string): Promise<void> {
    this.logger.log(`Deleting role: ${name}`);

    try {
      // Validar que no sea un rol crítico
      if (['Administrator', 'System Manager', 'All', 'Guest'].includes(name)) {
        throw new ConflictException('Cannot delete system role');
      }

      // Verificar usuarios asignados (cascade validation VR-008)
      const assignedUsers = await this.getUsersWithRole(name);
      if (assignedUsers.length > 0) {
        throw new ConflictException(
          `VR-008: Cannot delete role with ${assignedUsers.length} assigned users. Reassign users first.`
        );
      }

      // Eliminar en ERPNext
      await this.erpNextClient.delete('Role', name);

      // Publicar evento a NATS
      await this.eventBus.publishRoleEvent({
        type: 'role_deleted',
        payload: {
          role: { name } as Role,
          timestamp: new Date().toISOString(),
          triggered_by: 'system'
        }
      });

      this.logger.log(`Role deleted successfully: ${name}`);
    } catch (error) {
      this.logger.error(`Error deleting role ${name}:`, error);
      throw error;
    }
  }

  /**
   * Obtener permisos de un rol
   * Endpoint: GET /api/roles/:name/permissions
   */
  async getRolePermissions(role: string): Promise<DocPerm[]> {
    this.logger.log(`Getting permissions for role: ${role}`);

    try {
      // Get Role object which includes permissions
      const roleResponse = await this.erpNextClient.get('Role', role);
      
      // Transform permissions array to DocPerm format
      const permissions: DocPerm[] = [];
      if (roleResponse.data && roleResponse.data.permissions) {
        for (const perm of roleResponse.data.permissions) {
          permissions.push({
            parent: perm.parent || role,
            role: perm.role || role,
            permlevel: perm.permlevel || 0,
            read: perm.read || false,
            write: perm.write || false,
            create: perm.create || false,
            delete: perm.delete || false,
            submit: perm.submit || false,
            cancel: perm.cancel || false,
            amend: perm.amend || false,
            print: perm.print || false,
            email: perm.email || false,
            report: perm.report || false,
            import: perm.import || false,
            export: perm.export || false,
            share: perm.share || false,
            set_user_permissions: perm.set_user_permissions || false,
            if_owner: perm.if_owner || false
          });
        }
      }
      
      this.logger.log(`Retrieved ${permissions.length} permissions for role ${role}`);
      return permissions;
    } catch (error) {
      this.logger.error(`Error getting permissions for role ${role}:`, error);
      throw error;
    }
  }

  /**
   * Actualizar permisos de un rol
   * Endpoint: PUT /api/roles/:name/permissions
   * Publica evento: permission_updated
   */
  async updateRolePermissions(role: string, permissions: DocPerm[]): Promise<void> {
    this.logger.log(`Updating permissions for role: ${role}`);

    try {
      // Validar que el rol exista
      await this.getRole(role);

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
          permissions: permissions.map(p => `${p.parent}:${p.read ? 'read' : ''}:${p.write ? 'write' : ''}`),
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
   * Clonar rol existente
   * Endpoint: POST /api/roles/:source/clone/:target
   */
  async cloneRole(source: string, target: string): Promise<Role> {
    this.logger.log(`Cloning role ${source} to ${target}`);

    try {
      // Obtener rol fuente
      const sourceRole = await this.getRole(source);
      const sourcePermissions = await this.getRolePermissions(source);

      // Crear nuevo rol con datos del fuente
      const newRoleData = {
        ...sourceRole,
        name: target,
        role_name: target,
        is_custom: true
      };
      delete newRoleData.creation;
      delete newRoleData.modified;

      const newRole = await this.createRole(newRoleData);

      // Copiar permisos
      await this.updateRolePermissions(target, sourcePermissions);

      this.logger.log(`Role cloned successfully: ${source} -> ${target}`);
      return newRole;
    } catch (error) {
      this.logger.error(`Error cloning role ${source} to ${target}:`, error);
      throw error;
    }
  }

  /**
   * Obtener usuarios con un rol específico
   * Endpoint: GET /api/roles/:name/users
   */
  async getUsersWithRole(role: string): Promise<string[]> {
    this.logger.log(`Getting users with role: ${role}`);

    try {
      const response = await this.erpNextClient.get('Has Role', {
        filters: [['role', '=', role]],
        fields: ['parent']
      });

      const users = response.data.map(hr => hr.parent);
      
      this.logger.log(`Found ${users.length} users with role ${role}`);
      return users;
    } catch (error) {
      this.logger.error(`Error getting users with role ${role}:`, error);
      throw error;
    }
  }

  // ============================================================================
  // MÉTODOS PRIVADOS - UTILIDADES
  // ============================================================================

  /**
   * Construir filtros para ERPNext API
   */
  private buildErpNextFilters(filters?: RoleFilters): any[] {
    const erpFilters: any[] = [];

    if (filters?.disabled !== undefined) {
      erpFilters.push(['disabled', '=', filters.disabled ? 1 : 0]);
    }

    if (filters?.desk_access !== undefined) {
      erpFilters.push(['desk_access', '=', filters.desk_access ? 1 : 0]);
    }

    if (filters?.is_custom !== undefined) {
      erpFilters.push(['is_custom', '=', filters.is_custom ? 1 : 0]);
    }

    return erpFilters;
  }

  /**
   * Transformar rol de ERPNext a nuestra interfaz
   */
  private transformErpNextRole(erpRole: any): Role {
    return {
      name: erpRole.name,
      disabled: erpRole.disabled === 1,
      desk_access: erpRole.desk_access === 1,
      is_custom: erpRole.is_custom === 1,
      restrict_to_domain: erpRole.restrict_to_domain,
      search_bar: erpRole.search_bar === 1,
      notifications: erpRole.notifications === 1,
      list_sidebar: erpRole.list_sidebar === 1,
      bulk_actions: erpRole.bulk_actions === 1,
      view_switcher: erpRole.view_switcher === 1,
      form_sidebar: erpRole.form_sidebar === 1,
      two_factor_auth: erpRole.two_factor_auth === 1,
      permissions: [], // Se carga separadamente
      blocked_modules: erpRole.block_modules || [],
      creation: erpRole.creation,
      modified: erpRole.modified
    };
  }

  /**
   * Transformar nuestra interfaz a formato ERPNext
   */
  private transformToErpNextRole(roleData: Partial<Role>): any {
    const erpData: any = {};

    if (roleData.name) erpData.role_name = roleData.name;
    if (roleData.disabled !== undefined) erpData.disabled = roleData.disabled ? 1 : 0;
    if (roleData.desk_access !== undefined) erpData.desk_access = roleData.desk_access ? 1 : 0;
    if (roleData.is_custom !== undefined) erpData.is_custom = roleData.is_custom ? 1 : 0;
    if (roleData.restrict_to_domain) erpData.restrict_to_domain = roleData.restrict_to_domain;
    if (roleData.search_bar !== undefined) erpData.search_bar = roleData.search_bar ? 1 : 0;
    if (roleData.notifications !== undefined) erpData.notifications = roleData.notifications ? 1 : 0;
    if (roleData.list_sidebar !== undefined) erpData.list_sidebar = roleData.list_sidebar ? 1 : 0;
    if (roleData.bulk_actions !== undefined) erpData.bulk_actions = roleData.bulk_actions ? 1 : 0;
    if (roleData.view_switcher !== undefined) erpData.view_switcher = roleData.view_switcher ? 1 : 0;
    if (roleData.form_sidebar !== undefined) erpData.form_sidebar = roleData.form_sidebar ? 1 : 0;
    if (roleData.two_factor_auth !== undefined) erpData.two_factor_auth = roleData.two_factor_auth ? 1 : 0;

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
   * Validaciones previas a creación de rol
   */
  private async validateRoleCreation(roleData: Partial<Role>): Promise<void> {
    if (!roleData.name) {
      throw new ConflictException('Role name is required');
    }

    // Verificar que el nombre no exista
    try {
      await this.getRole(roleData.name);
      throw new ConflictException('Role with this name already exists');
    } catch (error) {
      if (error instanceof NotFoundException) {
        // OK, no existe, podemos crear
        return;
      }
      throw error;
    }
  }

  /**
   * Validaciones previas a actualización de rol
   */
  private async validateRoleUpdate(name: string, roleData: Partial<Role>): Promise<void> {
    // Verificar que el rol exista
    await this.getRole(name);

    // Validar asignación circular (VR-003)
    if (roleData.name && roleData.name !== name) {
      throw new ConflictException('VR-003: Cannot change role name');
    }
  }
}
