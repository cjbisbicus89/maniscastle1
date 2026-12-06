import { Injectable, Logger, NotFoundException, ConflictException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { 
  User, 
  UserFilters, 
  UserEvent,
  BlockModule,
  HasRole 
} from '../interfaces/user-interfaces';
import { EventBusService } from '../../events/event-bus.service';
import { ErpNextClientService } from '../erpnext/erpnext-client.service';

/**
 * User Management Service - Sprint 1 T1.2
 * Backend Specialist Implementation
 * 
 * Gestión completa de usuarios con integración a ERPNext
 * Publicación de eventos a NATS
 * Validaciones de negocio y seguridad
 */
@Injectable()
export class UserManagementService {
  private readonly logger = new Logger(UserManagementService.name);
  private readonly erpNextBaseUrl: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly httpService: HttpService,
    private readonly eventBus: EventBusService,
    private readonly erpNextClient: ErpNextClientService
  ) {
    this.erpNextBaseUrl = this.configService.get<string>('ERPNEXT_API_URL') || 'http://erpnext-app:8000';
    this.logger.log(`UserManagementService initialized with ERPNext URL: ${this.erpNextBaseUrl}`);
  }

  /**
   * Obtener lista de usuarios con filtros
   * Endpoint: GET /api/users
   */
  async getUsers(filters?: UserFilters): Promise<{ data: User[]; total: number }> {
    this.logger.log(`Getting users with filters: ${JSON.stringify(filters)}`);

    try {
      // Construir filtros para ERPNext API
      const erpFilters = this.buildErpNextFilters(filters);
      
      // Llamar a ERPNext API
      const response = await this.erpNextClient.get('User', {
        filters: erpFilters,
        fields: ['*'],
        limit_page_length: filters?.limit || 20,
        start: filters?.offset || 0
      });

      const users: User[] = response.data.map(this.transformErpNextUser);

      // Obtener total count real de ERPNext (no solo el de la página actual)
      const totalCount = await this.erpNextClient.count('User', erpFilters);
      this.logger.log(`Retrieved ${users.length} users (total: ${totalCount})`);

      return {
        data: users,
        total: totalCount
      };
    } catch (error) {
      this.logger.error('Error getting users:', error);
      throw error;
    }
  }

  /**
   * Obtener usuario específico por email
   * Endpoint: GET /api/users/:email
   */
  async getUser(email: string): Promise<User> {
    this.logger.log(`Getting user: ${email}`);

    try {
      const response = await this.erpNextClient.get('User', email);
      // ERPNext resource GET returns { data: { ... } }
      const userData = response.data || response;
      const user = this.transformErpNextUser(userData);
      
      this.logger.log(`User retrieved: ${email}`);
      return user;
    } catch (error) {
      this.logger.error(`Error getting user ${email}:`, error);
      throw new NotFoundException(`User ${email} not found`);
    }
  }

  /**
   * Crear nuevo usuario
   * Endpoint: POST /api/users
   * Publica evento: user_created
   */
  async createUser(userData: Partial<User>): Promise<User> {
    this.logger.log(`Creating user: ${userData.email}`);

    try {
      // Validaciones previas
      await this.validateUserCreation(userData);

      // Transformar a formato ERPNext
      const dataWithPassword = {
        ...userData,
        new_password: 'FruSecos_2026!#', // Contraseña temporal más robusta
        send_welcome_email: 0
      };
      const erpNextData = this.transformToErpNextUser(dataWithPassword);
      this.logger.debug(`Sending to ERPNext: ${JSON.stringify(erpNextData)}`);

      // Crear en ERPNext
      const response = await this.erpNextClient.insert('User', erpNextData);
      // ERPNext insert returns the data object directly or nested in data
      const userDataResponse = response.data || response;
      const user = this.transformErpNextUser(userDataResponse);

      // Publicar evento a NATS
      try {
        await this.eventBus.publishUserEvent({
          type: 'user_created',
          payload: {
            user,
            timestamp: new Date().toISOString(),
            triggered_by: 'system'
          }
        });
      } catch (e: any) {
        this.logger.warn(`Event publishing failed: ${e.message}`);
      }

      this.logger.log(`User created successfully: ${user.email}`);
      return user;
    } catch (error: any) {
      this.logger.error('Error creating user:', error);
      
      if (error.response?.status === 409 || error.message?.includes('already exists')) {
        throw new ConflictException('User with this email already exists');
      }
      
      throw error;
    }
  }

  /**
   * Actualizar usuario existente
   * Endpoint: PUT /api/users/:email
   * Publica evento: user_updated
   */
  async updateUser(email: string, userData: Partial<User>): Promise<User> {
    this.logger.log(`Updating user: ${email}`);

    try {
      // Validaciones
      await this.validateUserUpdate(email, userData);

      // Transformar a formato ERPNext
      const erpNextData = this.transformToErpNextUser(userData);
      this.logger.debug(`Updating in ERPNext: ${JSON.stringify(erpNextData)}`);

      // Actualizar en ERPNext
      const response = await this.erpNextClient.update('User', email, erpNextData);
      const userDataResponse = response.data || response;
      const user = this.transformErpNextUser(userDataResponse);

      // Publicar evento a NATS
      try {
        await this.eventBus.publishUserEvent({
          type: 'user_updated',
          payload: {
            user,
            timestamp: new Date().toISOString(),
            triggered_by: 'system'
          }
        });
      } catch (e: any) {
        this.logger.warn(`Event publishing failed: ${e.message}`);
      }

      this.logger.log(`User updated successfully: ${email}`);
      return user;
    } catch (error: any) {
      this.logger.error(`Error updating user ${email}:`, error);
      throw error;
    }
  }

  /**
   * Eliminar usuario
   * Endpoint: DELETE /api/users/:email
   * Publica evento: user_deleted
   */
  async deleteUser(email: string): Promise<void> {
    this.logger.log(`Deleting user: ${email}`);

    try {
      // Validar que no sea admin
      if (email === 'administrator') {
        throw new ConflictException('Cannot delete administrator user');
      }

      // Obtener usuario y remover roles para poder eliminarlo
      const user = await this.getUser(email);
      for (const role of user.roles || []) {
        try {
          await this.removeRole(email, role.role);
        } catch (e: any) {
          this.logger.warn(`Could not remove role ${role.role}: ${e.message}`);
        }
      }

      // Eliminar en ERPNext
      await this.erpNextClient.delete('User', email);

      // Publicar evento a NATS
      await this.eventBus.publishUserEvent({
        type: 'user_deleted',
        payload: {
          user: { name: email } as User,
          timestamp: new Date().toISOString(),
          triggered_by: 'system' // TODO: Obtener del contexto de autenticación
        }
      });

      this.logger.log(`User deleted successfully: ${email}`);
    } catch (error) {
      this.logger.error(`Error deleting user ${email}:`, error);
      throw error;
    }
  }

  /**
   * Habilitar usuario
   * Endpoint: POST /api/users/:email/enable
   * Publica evento: user_enabled
   */
  async enableUser(email: string): Promise<void> {
    this.logger.log(`Enabling user: ${email}`);

    try {
      await this.updateUser(email, { enabled: true });

      await this.eventBus.publishUserEvent({
        type: 'user_enabled',
        payload: {
          user: { name: email, enabled: true } as User,
          timestamp: new Date().toISOString(),
          triggered_by: 'system'
        }
      });

      this.logger.log(`User enabled: ${email}`);
    } catch (error) {
      this.logger.error(`Error enabling user ${email}:`, error);
      throw error;
    }
  }

  /**
   * Deshabilitar usuario
   * Endpoint: POST /api/users/:email/disable
   * Publica evento: user_disabled
   */
  async disableUser(email: string): Promise<void> {
    this.logger.log(`Disabling user: ${email}`);

    try {
      await this.updateUser(email, { enabled: false });

      await this.eventBus.publishUserEvent({
        type: 'user_disabled',
        payload: {
          user: { name: email, enabled: false } as User,
          timestamp: new Date().toISOString(),
          triggered_by: 'system'
        }
      });

      this.logger.log(`User disabled: ${email}`);
    } catch (error) {
      this.logger.error(`Error disabling user ${email}:`, error);
      throw error;
    }
  }

  /**
   * Reset password de usuario
   * Endpoint: POST /api/users/:email/reset-password
   */
  async resetPassword(email: string): Promise<void> {
    this.logger.log(`Resetting password for user: ${email}`);

    try {
      // Llamar a método de ERPNext para reset password
      await this.erpNextClient.call('frappe.core.doctype.user.user.reset_password', {
        user: email
      });

      this.logger.log(`Password reset initiated for: ${email}`);
    } catch (error) {
      this.logger.error(`Error resetting password for ${email}:`, error);
      throw error;
    }
  }

  /**
   * Obtener roles de un usuario
   * Endpoint: GET /api/users/:email/roles
   */
  async getUserRoles(email: string): Promise<string[]> {
    this.logger.log(`Getting roles for user: ${email}`);

    try {
      const user = await this.getUser(email);
      return user.roles.map(role => role.role);
    } catch (error) {
      this.logger.error(`Error getting roles for ${email}:`, error);
      throw error;
    }
  }

  /**
   * Asignar rol a usuario
   * Endpoint: POST /api/users/:email/roles
   * Publica evento: role_assigned
   */
  async assignRole(email: string, role: string): Promise<void> {
    this.logger.log(`Assigning role ${role} to user ${email}`);

    try {
      // Validar que el rol exista
      await this.validateRoleExists(role);

      // Crear registro en Has Role
      await this.erpNextClient.insert('Has Role', {
        parent: email,
        role: role,
        parenttype: 'User'
      });

      // Publicar evento de rol
      await this.eventBus.publishRoleEvent({
        type: 'role_assigned',
        payload: {
          user: email,
          timestamp: new Date().toISOString(),
          triggered_by: 'system'
        }
      });

      this.logger.log(`Role ${role} assigned to user ${email}`);
    } catch (error) {
      this.logger.error(`Error assigning role ${role} to ${email}:`, error);
      throw error;
    }
  }

  /**
   * Remover rol de usuario
   * Endpoint: DELETE /api/users/:email/roles/:role
   * Publica evento: role_removed
   */
  async removeRole(email: string, role: string): Promise<void> {
    this.logger.log(`Removing role ${role} from user ${email}`);

    try {
      // Buscar y eliminar registro Has Role
      const hasRoleResponse = await this.erpNextClient.get('Has Role', {
        filters: [
          ['parent', '=', email],
          ['role', '=', role]
        ]
      });

      if (hasRoleResponse.data.length > 0) {
        await this.erpNextClient.delete('Has Role', hasRoleResponse.data[0].name);
      }

      // Publicar evento de rol
      await this.eventBus.publishRoleEvent({
        type: 'role_removed',
        payload: {
          user: email,
          timestamp: new Date().toISOString(),
          triggered_by: 'system'
        }
      });

      this.logger.log(`Role ${role} removed from user ${email}`);
    } catch (error) {
      this.logger.error(`Error removing role ${role} from ${email}:`, error);
      throw error;
    }
  }

  // ============================================================================
  // MÉTODOS PRIVADOS - UTILIDADES
  // ============================================================================

  /**
   * Construir filtros para ERPNext API
   */
  private buildErpNextFilters(filters?: UserFilters): any[] {
    const erpFilters: any[] = [];

    if (filters?.email) {
      erpFilters.push(['email', '=', filters.email]);
    }

    if (filters?.enabled !== undefined) {
      erpFilters.push(['enabled', '=', filters.enabled ? 1 : 0]);
    }

    if (filters?.user_type) {
      erpFilters.push(['user_type', '=', filters.user_type]);
    }

    if (filters?.role) {
      erpFilters.push(['role', '=', filters.role]);
    }

    return erpFilters;
  }

  /**
   * Transformar usuario de ERPNext a nuestra interfaz
   */
  private transformErpNextUser(erpUser: any): User {
    return {
      name: erpUser.name,
      email: erpUser.email,
      first_name: erpUser.first_name,
      last_name: erpUser.last_name,
      full_name: erpUser.full_name,
      username: erpUser.username,
      user_type: erpUser.user_type,
      enabled: erpUser.enabled === 1,
      role_profile_name: erpUser.role_profile_name,
      module_profile: erpUser.module_profile,
      user_image: erpUser.user_image,
      language: erpUser.language,
      time_zone: erpUser.time_zone,
      phone: erpUser.phone,
      mobile_no: erpUser.mobile_no,
      gender: erpUser.gender,
      birth_date: erpUser.birth_date,
      bio: erpUser.bio,
      location: erpUser.location,
      simultaneous_sessions: erpUser.simultaneous_sessions,
      restrict_ip: erpUser.restrict_ip,
      login_after: erpUser.login_after,
      login_before: erpUser.login_before,
      bypass_restrict_ip_check_if_2fa: erpUser.bypass_restrict_ip_check_if_2fa === 1,
      two_factor_auth: erpUser.two_factor_auth === 1,
      last_active: erpUser.last_active,
      last_login: erpUser.last_login,
      last_ip: erpUser.last_ip,
      roles: erpUser.roles || [],
      user_emails: erpUser.user_emails || [],
      social_logins: erpUser.social_logins || [],
      user_permissions: erpUser.user_permissions || [],
      block_modules: erpUser.block_modules || [],
      creation: erpUser.creation,
      modified: erpUser.modified,
      owner: erpUser.owner,
      modified_by: erpUser.modified_by,
      docstatus: erpUser.docstatus
    };
  }

  /**
   * Transformar nuestra interfaz a formato ERPNext
   */
  private transformToErpNextUser(userData: Partial<User>): any {
    const erpData: any = {};

    if (userData.email) erpData.email = userData.email;
    if (userData.first_name) erpData.first_name = userData.first_name;
    if (userData.last_name) erpData.last_name = userData.last_name;
    if (userData.username) erpData.username = userData.username;
    if (userData.user_type) erpData.user_type = userData.user_type;
    if (userData.enabled !== undefined) erpData.enabled = userData.enabled ? 1 : 0;
    if (userData.role_profile_name) erpData.role_profile_name = userData.role_profile_name;
    if (userData.module_profile) erpData.module_profile = userData.module_profile;
    if (userData.user_image) erpData.user_image = userData.user_image;
    if (userData.language) erpData.language = userData.language;
    if (userData.time_zone) erpData.time_zone = userData.time_zone;
    if (userData.phone) erpData.phone = userData.phone;
    if (userData.mobile_no) erpData.mobile_no = userData.mobile_no;
    if (userData.gender) erpData.gender = userData.gender;
    if (userData.birth_date) erpData.birth_date = userData.birth_date;
    if (userData.bio) erpData.bio = userData.bio;
    if (userData.location) erpData.location = userData.location;
    if (userData.simultaneous_sessions) erpData.simultaneous_sessions = userData.simultaneous_sessions;
    if (userData.restrict_ip) erpData.restrict_ip = userData.restrict_ip;
    if (userData.login_after) erpData.login_after = userData.login_after;
    if (userData.login_before) erpData.login_before = userData.login_before;
    if (userData.bypass_restrict_ip_check_if_2fa !== undefined) erpData.bypass_restrict_ip_check_if_2fa = userData.bypass_restrict_ip_check_if_2fa ? 1 : 0;
    if (userData.two_factor_auth !== undefined) erpData.two_factor_auth = userData.two_factor_auth ? 1 : 0;

    // Password para nuevos usuarios
    if (userData['new_password']) {
      erpData.new_password = userData['new_password'];
      erpData.send_welcome_email = 0; // No enviar email si seteamos password manualmente
    }

    // Child Tables para Roles y Módulos
    if (userData.roles) {
      erpData.roles = userData.roles.map(r => ({
        role: r.role,
        parenttype: 'User',
        parentfield: 'roles'
      }));
    }

    if (userData.block_modules) {
      erpData.block_modules = userData.block_modules.map(bm => ({
        module: bm.module,
        parenttype: 'User',
        parentfield: 'block_modules'
      }));
    }

    return erpData;
  }

  /**
   * Validaciones previas a creación de usuario
   */
  private async validateUserCreation(userData: Partial<User>): Promise<void> {
    if (!userData.email) {
      throw new ConflictException('Email is required');
    }

    // Verificar que el email no exista (VR-001)
    try {
      await this.getUser(userData.email);
      throw new ConflictException('VR-001: Email ya existe en ERPNext');
    } catch (error) {
      if (error instanceof NotFoundException) {
        // OK, no existe, podemos crear
        return;
      }
      throw error;
    }
  }

  /**
   * Validaciones previas a actualización de usuario
   */
  private async validateUserUpdate(email: string, userData: Partial<User>): Promise<void> {
    // Verificar que el usuario exista
    await this.getUser(email);

    // Si se actualiza username, verificar que no exista (VR-002)
    if (userData.username) {
      try {
        const existingUsers = await this.getUsers({ username: userData.username });
        if (existingUsers.data.some(u => u.email !== email)) {
          throw new ConflictException('VR-002: Username no disponible');
        }
      } catch (error) {
        if (error instanceof NotFoundException) {
          // OK, no existe
          return;
        }
        throw error;
      }
    }

    // Validar bloqueo de módulos (VR-004)
    if (userData.block_modules && userData.block_modules.length > 0) {
      const allModules = await this.getAllModules();
      if (userData.block_modules.length === allModules.length) {
        throw new ConflictException('VR-004: No se pueden bloquear todos los módulos');
      }
    }
  }

  /**
   * Validar que un rol exista
   */
  private async validateRoleExists(role: string): Promise<void> {
    try {
      await this.erpNextClient.get('Role', role);
    } catch (error) {
      throw new NotFoundException(`Role ${role} not found`);
    }
  }

  /**
   * Obtener todos los módulos disponibles
   */
  async getAllModules(): Promise<any[]> {
    const response = await this.erpNextClient.get('Module Def', {
      fields: ['name']
    });
    return response.data;
  }

  /**
   * Obtener Role Profiles disponibles
   */
  async getRoleProfiles(): Promise<any[]> {
    const response = await this.erpNextClient.get('Role Profile', {
      fields: ['name']
    });
    return response.data;
  }

  /**
   * Obtener Module Profiles disponibles
   */
  async getModuleProfiles(): Promise<any[]> {
    const response = await this.erpNextClient.get('Module Profile', {
      fields: ['name']
    });
    return response.data;
  }
}
