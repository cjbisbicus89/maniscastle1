import { Injectable, Logger, NotFoundException, ConflictException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpService } from '@nestjs/axios';
import { createHash } from 'crypto';
import { firstValueFrom } from 'rxjs';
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
  private readonly avatarCache = new Map<
    string,
    {
      result: { found: boolean; url: string | null; source: 'erpnext' | 'gravatar' | 'email-provider' | 'none' };
      expiresAt: number;
    }
  >();
  private readonly AVATAR_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutos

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
   * Obtener lista de usuarios con filtros, búsqueda multicampo y paginación real (limit_start)
   * Endpoint: GET /api/v1/users
   */
  async getUsers(filters?: UserFilters): Promise<{ data: User[]; total: number }> {
    this.logger.log(`Getting users with filters: ${JSON.stringify(filters)}`);

    try {
      const limit = Math.max(1, Math.min(500, Number(filters?.limit) || 20));
      const offset = Math.max(0, Number(filters?.offset) || 0);
      const searchTerm = String((filters as any)?.search || '').trim().toLowerCase();

      // Construir filtros base (sin search para evitar fallos de get_count con or_filters)
      const erpFilters = this.buildErpNextFilters({
        ...filters,
        search: undefined,
      } as any);

      if (searchTerm) {
        // Búsqueda insensible a mayúsculas sobre email, name, nombre completo y username
        const response = await this.erpNextClient.get('User', {
          filters: erpFilters,
          fields: ['*'],
          limit_page_length: 500,
          limit_start: 0,
          order_by: 'creation desc',
        });

        const rawList = Array.isArray(response?.data) ? response.data : [];
        const allUsers: User[] = rawList.map((u: any) => this.transformErpNextUser(u));
        const matched = allUsers.filter((u) => {
          const fullName = `${u.first_name || ''} ${u.last_name || ''}`.trim().toLowerCase();
          return (
            (u.email || '').toLowerCase().includes(searchTerm) ||
            (u.name || '').toLowerCase().includes(searchTerm) ||
            (u.username || '').toLowerCase().includes(searchTerm) ||
            (u.full_name || '').toLowerCase().includes(searchTerm) ||
            fullName.includes(searchTerm)
          );
        });

        const paginated = matched.slice(offset, offset + limit);
        const enrichedPaginated = await this.enrichUsersWithEmailAvatars(paginated);
        this.logger.log(
          `Search "${searchTerm}": ${enrichedPaginated.length} returned of ${matched.length} matched (offset=${offset}, limit=${limit})`,
        );

        return {
          data: enrichedPaginated,
          total: matched.length,
        };
      }

      // Sin búsqueda de texto: paginación nativa en el sistema usando limit_start (no start)
      const [response, totalCount] = await Promise.all([
        this.erpNextClient.get('User', {
          filters: erpFilters,
          fields: ['*'],
          limit_page_length: limit,
          limit_start: offset,
          order_by: 'creation desc',
        }),
        this.erpNextClient.count('User', erpFilters),
      ]);

      const rawList = Array.isArray(response?.data) ? response.data : [];
      const users: User[] = rawList.map((u: any) => this.transformErpNextUser(u));
      const enrichedUsers = await this.enrichUsersWithEmailAvatars(users);
      const safeTotal = totalCount > 0 ? totalCount : enrichedUsers.length;

      this.logger.log(`Retrieved ${enrichedUsers.length} users (total: ${safeTotal}, offset=${offset}, limit=${limit})`);

      return {
        data: enrichedUsers,
        total: safeTotal,
      };
    } catch (error) {
      this.logger.error('Error getting users:', error);
      throw error;
    }
  }

  /**
   * Resolver el nombre de documento real en el sistema (ej. "Administrator" para "admin@example.com")
   */
  private async resolveErpUserIdentifier(identifier: string): Promise<{ docName: string; raw: any }> {
    try {
      const response = await this.erpNextClient.get('User', identifier);
      const raw = response.data || response;
      if (raw && raw.name) {
        return { docName: raw.name, raw };
      }
    } catch {
      // Fallback: buscar por campo email en caso de que el name en el sistema sea diferente (ej. Administrator)
    }

    const search = await this.erpNextClient.get('User', {
      filters: [['email', '=', identifier]],
      fields: ['name'],
      limit_page_length: 1,
    });
    const match = Array.isArray(search?.data) ? search.data[0] : null;
    if (!match?.name) {
      throw new NotFoundException(`User ${identifier} not found`);
    }
    const fullRes = await this.erpNextClient.get('User', match.name);
    return { docName: match.name, raw: fullRes.data || fullRes };
  }

  /**
   * Verificar mediante GET que una URL externa devuelva realmente una imagen válida
   */
  private async probeImageUrl(url: string, timeoutMs = 3000): Promise<boolean> {
    try {
      const res = await firstValueFrom(
        this.httpService.get(url, {
          timeout: timeoutMs,
          maxRedirects: 5,
          responseType: 'arraybuffer',
          headers: {
            Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
            'User-Agent': 'ManisCastle-ERP/1.0',
          },
          validateStatus: (status) => status >= 200 && status < 500,
        }),
      );
      const contentType = String(res.headers?.['content-type'] || '').toLowerCase();
      const byteLength = Buffer.isBuffer(res.data)
        ? res.data.length
        : res.data instanceof ArrayBuffer
          ? res.data.byteLength
          : 0;
      return res.status === 200 && contentType.startsWith('image/') && byteLength > 100;
    } catch {
      return false;
    }
  }

  /**
   * Buscar foto de perfil automáticamente desde el correo (ERPNext -> Gravatar -> Unavatar -> Libravatar)
   * Con caché en memoria de 10 minutos para respuestas instantáneas.
   */
  async lookupAvatarByEmail(
    email: string,
    skipErpCheck = false,
  ): Promise<{ found: boolean; url: string | null; source: 'erpnext' | 'gravatar' | 'email-provider' | 'none' }> {
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { found: false, url: null, source: 'none' };
    }

    // 1. Verificar si ya existe un usuario en el sistema con foto guardada
    if (!skipErpCheck) {
      try {
        const res = await this.erpNextClient.get('User', {
          filters: [['email', '=', cleanEmail]],
          fields: ['name', 'user_image'],
          limit_page_length: 1,
        });
        const existing = Array.isArray(res?.data) ? res.data[0] : null;
        if (existing?.user_image && typeof existing.user_image === 'string' && existing.user_image.trim()) {
          return { found: true, url: existing.user_image.trim(), source: 'erpnext' };
        }
      } catch {
        // Continuar con proveedores externos
      }
    }

    // 2. Evitar consultas externas a dominios de prueba o internos (evita 404 en consola)
    const emailDomain = cleanEmail.split('@')[1] || '';
    if (
      !emailDomain ||
      emailDomain === 'localhost' ||
      emailDomain === 'example.com' ||
      emailDomain === 'example.org' ||
      emailDomain === 'example.net' ||
      emailDomain.endsWith('.local') ||
      emailDomain.endsWith('.test') ||
      emailDomain.endsWith('.invalid')
    ) {
      return { found: false, url: null, source: 'none' };
    }

    // 3. Revisar caché en memoria para consultas externas
    const cached = this.avatarCache.get(cleanEmail);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.result;
    }

    const md5 = createHash('md5').update(cleanEmail).digest('hex');
    const sha256 = createHash('sha256').update(cleanEmail).digest('hex');

    // 3. Verificar Gravatar real (d=404 garantiza 200 solo si el correo tiene foto real)
    const gravatarShaUrl = `https://gravatar.com/avatar/${sha256}?s=200&d=404`;
    if (await this.probeImageUrl(gravatarShaUrl, 2800)) {
      const result = {
        found: true,
        url: `https://gravatar.com/avatar/${sha256}?s=200`,
        source: 'gravatar' as const,
      };
      this.avatarCache.set(cleanEmail, { result, expiresAt: Date.now() + this.AVATAR_CACHE_TTL_MS });
      return result;
    }

    const gravatarMd5Url = `https://www.gravatar.com/avatar/${md5}?s=200&d=404`;
    if (await this.probeImageUrl(gravatarMd5Url, 2500)) {
      const result = {
        found: true,
        url: `https://www.gravatar.com/avatar/${md5}?s=200`,
        source: 'gravatar' as const,
      };
      this.avatarCache.set(cleanEmail, { result, expiresAt: Date.now() + this.AVATAR_CACHE_TTL_MS });
      return result;
    }

    // 4. Verificar proveedor público por correo vía GET (Google/Gravatar/GitHub en unavatar sin fallback genérico)
    const unavatarUrl = `https://unavatar.io/${encodeURIComponent(cleanEmail)}?fallback=false`;
    if (await this.probeImageUrl(unavatarUrl, 3500)) {
      const result = {
        found: true,
        url: unavatarUrl,
        source: 'email-provider' as const,
      };
      this.avatarCache.set(cleanEmail, { result, expiresAt: Date.now() + this.AVATAR_CACHE_TTL_MS });
      return result;
    }

    // 5. Verificar Libravatar (directorio abierto por correo)
    const libravatarUrl = `https://seccdn.libravatar.org/avatar/${md5}?s=200&d=404`;
    if (await this.probeImageUrl(libravatarUrl, 2500)) {
      const result = {
        found: true,
        url: `https://seccdn.libravatar.org/avatar/${md5}?s=200`,
        source: 'email-provider' as const,
      };
      this.avatarCache.set(cleanEmail, { result, expiresAt: Date.now() + this.AVATAR_CACHE_TTL_MS });
      return result;
    }

    const notFound = { found: false, url: null, source: 'none' as const };
    this.avatarCache.set(cleanEmail, { result: notFound, expiresAt: Date.now() + this.AVATAR_CACHE_TTL_MS });
    return notFound;
  }

  /**
   * Enriquecer automáticamente los usuarios listados sin foto guardada usando caché instantánea (0ms)
   * y precarga en segundo plano (sin bloquear la respuesta del listado).
   */
  private async enrichUsersWithEmailAvatars(users: User[]): Promise<User[]> {
    if (!Array.isArray(users) || users.length === 0) return users;
    const now = Date.now();
    const uncachedEmails: string[] = [];

    for (const u of users) {
      if (u.user_image || !u.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(u.email)) {
        continue;
      }
      const key = u.email.trim().toLowerCase();
      const cached = this.avatarCache.get(key);
      if (cached && cached.expiresAt > now) {
        if (cached.result.found && cached.result.url) {
          u.user_image = cached.result.url;
        }
      } else if (uncachedEmails.length < 15) {
        uncachedEmails.push(key);
      }
    }

    if (uncachedEmails.length > 0) {
      setImmediate(() => {
        void Promise.allSettled(
          uncachedEmails.map((email) => this.lookupAvatarByEmail(email, true)),
        );
      });
    }

    return users;
  }

  /**
   * Obtener usuario específico por email o name
   * Endpoint: GET /api/users/:email
   */
  async getUser(email: string): Promise<User> {
    this.logger.log(`Getting user: ${email}`);

    try {
      const { raw } = await this.resolveErpUserIdentifier(email);
      const user = this.transformErpNextUser(raw);
      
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

      // Transformar a formato ERPNext (respetar contraseña ingresada si fue enviada)
      const providedPassword =
        typeof (userData as any).new_password === 'string' && (userData as any).new_password.trim().length >= 6
          ? (userData as any).new_password.trim()
          : 'FruSecos_2026!#';

      // Si no trae foto manual, intentar obtener automáticamente la foto del perfil del correo
      let resolvedUserImage = typeof userData.user_image === 'string' ? userData.user_image.trim() : '';
      if (!resolvedUserImage && userData.email) {
        try {
          const avatarLookup = await this.lookupAvatarByEmail(userData.email, true);
          if (avatarLookup.found && avatarLookup.url) {
            resolvedUserImage = avatarLookup.url;
          }
        } catch {
          // No bloquear la creación del usuario si falla el proveedor externo
        }
      }

      const dataWithPassword = {
        ...userData,
        ...(resolvedUserImage ? { user_image: resolvedUserImage } : {}),
        new_password: providedPassword,
        send_welcome_email: 0
      };
      const erpNextData = this.transformToErpNextUser(dataWithPassword);
      this.logger.debug(`Sending to ERPNext: ${JSON.stringify(erpNextData)}`);

      // Crear en el sistema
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
      // Resolver documento real (permite editar tanto por name "Administrator" como por email "admin@example.com")
      const { docName, raw: existingRaw } = await this.resolveErpUserIdentifier(email);

      // Validaciones
      await this.validateUserUpdate(docName, existingRaw?.email || email, userData);

      // Transformar a formato ERPNext (no reenviar email como llave modificable en PUT)
      const { email: _ignoreEmail, ...updatableData } = userData as any;

      // Si el usuario aún no tiene foto guardada, intentar obtenerla automáticamente desde su correo
      const currentSavedImage =
        (typeof updatableData.user_image === 'string' && updatableData.user_image.trim()) ||
        (typeof existingRaw?.user_image === 'string' && existingRaw.user_image.trim()) ||
        '';
      const targetEmailForAvatar = existingRaw?.email || email;
      if (!currentSavedImage && targetEmailForAvatar && targetEmailForAvatar.includes('@')) {
        try {
          const avatarLookup = await this.lookupAvatarByEmail(targetEmailForAvatar, true);
          if (avatarLookup.found && avatarLookup.url) {
            updatableData.user_image = avatarLookup.url;
          }
        } catch {
          // No bloquear actualización si falla el proveedor externo
        }
      }

      const erpNextData = this.transformToErpNextUser(updatableData);
      this.logger.debug(`Updating in ERPNext (${docName}): ${JSON.stringify(erpNextData)}`);

      // Actualizar en el sistema
      const response = await this.erpNextClient.update('User', docName, erpNextData);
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

      // Eliminar en el sistema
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
      // Llamar a método del sistema para reset password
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

    if ((filters as any)?.username) {
      erpFilters.push(['username', '=', (filters as any).username]);
    }

    if ((filters as any)?.search) {
      erpFilters.push(['email', 'like', `%${(filters as any).search}%`]);
    }

    if (filters?.enabled !== undefined) {
      const enabledBool =
        typeof filters.enabled === 'string'
          ? filters.enabled === 'true' || filters.enabled === '1'
          : Boolean(filters.enabled);
      erpFilters.push(['enabled', '=', enabledBool ? 1 : 0]);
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
   * Formatear hora ERPNext (entero 0-24) a HH:MM para UI
   */
  private formatErpHourToTime(hour: any): string {
    if (hour === null || hour === undefined || hour === '' || Number(hour) === 0) {
      return '';
    }
    const n = Number(hour);
    if (!Number.isNaN(n) && n >= 0 && n <= 23) {
      return `${String(Math.floor(n)).padStart(2, '0')}:00`;
    }
    if (typeof hour === 'string' && /^\d{1,2}:\d{2}/.test(hour)) {
      return hour.slice(0, 5);
    }
    return '';
  }

  /**
   * Parsear hora HH:MM o entero a entero 0-24 que acepta ERPNext User.login_after / login_before
   */
  private parseTimeToErpHour(value: any): number {
    if (value === null || value === undefined || value === '') return 0;
    if (typeof value === 'number') return Math.max(0, Math.min(24, Math.floor(value)));
    const str = String(value).trim();
    if (!str) return 0;
    const match = str.match(/^(\d{1,2})(?::(\d{2}))?$/);
    if (!match) return 0;
    return Math.max(0, Math.min(24, parseInt(match[1], 10)));
  }

  /**
   * Transformar usuario del sistema a nuestra interfaz
   */
  private transformErpNextUser(erpUser: any): User {
    return {
      name: erpUser.name,
      email: erpUser.email,
      first_name: erpUser.first_name || '',
      last_name: erpUser.last_name || '',
      full_name: erpUser.full_name || '',
      username: erpUser.username || '',
      user_type: erpUser.user_type || 'System User',
      enabled: erpUser.enabled === 1 || erpUser.enabled === true,
      role_profile_name: erpUser.role_profile_name || '',
      module_profile: erpUser.module_profile || '',
      user_image: erpUser.user_image || '',
      language: erpUser.language || 'es',
      time_zone: erpUser.time_zone || 'America/Bogota',
      phone: erpUser.phone || '',
      mobile_no: erpUser.mobile_no || '',
      gender: erpUser.gender || '',
      birth_date: erpUser.birth_date || '',
      bio: erpUser.bio || '',
      location: erpUser.location || '',
      simultaneous_sessions: Number(erpUser.simultaneous_sessions) || 1,
      restrict_ip: erpUser.restrict_ip || '',
      login_after: this.formatErpHourToTime(erpUser.login_after),
      login_before: this.formatErpHourToTime(erpUser.login_before),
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
    if (userData.first_name !== undefined) erpData.first_name = userData.first_name;
    if (userData.last_name !== undefined) erpData.last_name = userData.last_name;
    if (userData.username !== undefined && userData.username !== '') erpData.username = userData.username;
    if (userData.user_type) erpData.user_type = userData.user_type;
    if (userData.enabled !== undefined) erpData.enabled = userData.enabled ? 1 : 0;
    if (userData.role_profile_name !== undefined) erpData.role_profile_name = userData.role_profile_name || null;
    if (userData.module_profile !== undefined) erpData.module_profile = userData.module_profile || null;
    if (userData.user_image !== undefined) erpData.user_image = userData.user_image || '';
    if (userData.language !== undefined && userData.language !== '') erpData.language = userData.language;
    if (userData.time_zone !== undefined && userData.time_zone !== '') erpData.time_zone = userData.time_zone;
    if (userData.phone !== undefined) erpData.phone = userData.phone;
    if (userData.mobile_no !== undefined) erpData.mobile_no = userData.mobile_no;
    if (userData.gender !== undefined) erpData.gender = userData.gender || null;
    if (userData.birth_date !== undefined) erpData.birth_date = userData.birth_date || null;
    if (userData.bio !== undefined) erpData.bio = userData.bio;
    if (userData.location !== undefined) erpData.location = userData.location;
    if (userData.simultaneous_sessions !== undefined && userData.simultaneous_sessions !== null) {
      erpData.simultaneous_sessions = Number(userData.simultaneous_sessions) || 1;
    }
    if (userData.restrict_ip !== undefined) erpData.restrict_ip = userData.restrict_ip;
    if (userData.login_after !== undefined) erpData.login_after = this.parseTimeToErpHour(userData.login_after);
    if (userData.login_before !== undefined) erpData.login_before = this.parseTimeToErpHour(userData.login_before);
    if (userData.bypass_restrict_ip_check_if_2fa !== undefined) {
      erpData.bypass_restrict_ip_check_if_2fa = userData.bypass_restrict_ip_check_if_2fa ? 1 : 0;
    }
    if (userData.two_factor_auth !== undefined) {
      erpData.two_factor_auth = userData.two_factor_auth ? 1 : 0;
    }

    // Password para nuevos usuarios o cambio manual de contraseña
    if (userData['new_password'] && String(userData['new_password']).trim().length > 0) {
      erpData.new_password = String(userData['new_password']).trim();
      erpData.send_welcome_email = 0;
    }

    // Child Tables para Roles y Módulos (solo si se envían explícitamente)
    if (Array.isArray(userData.roles)) {
      erpData.roles = userData.roles.map(r => ({
        role: r.role,
        parenttype: 'User',
        parentfield: 'roles'
      }));
    }

    if (Array.isArray(userData.block_modules)) {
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
      throw new ConflictException('VR-001: Email ya existe en el sistema');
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
  private async validateUserUpdate(docName: string, existingEmail: string, userData: Partial<User>): Promise<void> {
    // Si se actualiza username, verificar que no pertenezca a otro usuario (VR-002)
    if (userData.username && userData.username.trim()) {
      const targetUsername = userData.username.trim().toLowerCase();
      try {
        const existingUsers = await this.getUsers({ username: userData.username.trim(), limit: 5 } as any);
        const duplicate = existingUsers.data.some(
          (u) =>
            u.name !== docName &&
            (u.email || '').toLowerCase() !== (existingEmail || '').toLowerCase() &&
            (u.username || '').toLowerCase() === targetUsername,
        );
        if (duplicate) {
          throw new ConflictException('VR-002: Username no disponible');
        }
      } catch (error) {
        if (error instanceof ConflictException) {
          throw error;
        }
      }
    }

    // Validar bloqueo de módulos (VR-004)
    if (userData.block_modules && userData.block_modules.length > 0) {
      const allModules = await this.getAllModules();
      if (allModules.length > 0 && userData.block_modules.length >= allModules.length) {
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
