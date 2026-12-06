import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpModule } from '@nestjs/axios';
import { UserManagementService } from '../services/user-management.service';
import { RoleManagementService } from '../services/role-management.service';
import { PermissionManagementService } from '../services/permission-management.service';
import { EventBusService } from '../../events/event-bus.service';
import { CacheService } from '../services/cache.service';
import { UserEventHandlers } from '../handlers/user-event.handlers';
import { CreateUserDtoType, UpdateUserDtoType } from '../dto/user-validation.dto';

/**
 * E2E Integration Tests - Sprint 1 Testing
 * Verifier Agent Implementation
 * 
 * Tests completos de integración E2E
 * Flujo completo de usuario → rol → permisos → eventos
 */
describe('User Management E2E Integration', () => {
  let app: INestApplication;
  let userService: UserManagementService;
  let roleService: RoleManagementService;
  let permissionService: PermissionManagementService;
  let eventBus: EventBusService;
  let cacheService: CacheService;
  let eventHandlers: UserEventHandlers;
  let configService: ConfigService;

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [HttpModule],
      providers: [
        UserManagementService,
        RoleManagementService,
        PermissionManagementService,
        EventBusService,
        CacheService,
        UserEventHandlers,
        ConfigService,
      ],
    })
    .overrideProvider(ConfigService)
    .useValue({
      get: jest.fn((key: string) => {
        const config = {
          'ERPNEXT_API_URL': 'http://localhost:8000',
          'NATS_URL': 'nats://localhost:4222',
          'CACHE_TTL': 3600,
          'REDIS_HOST': 'localhost',
          'REDIS_PORT': 6379,
        };
        return config[key];
      }),
    })
    .compile();

    app = module.createNestApplication();
    await app.init();

    userService = module.get<UserManagementService>(UserManagementService);
    roleService = module.get<RoleManagementService>(RoleManagementService);
    permissionService = module.get<PermissionManagementService>(PermissionManagementService);
    eventBus = module.get<EventBusService>(EventBusService);
    cacheService = module.get<CacheService>(CacheService);
    eventHandlers = module.get<UserEventHandlers>(UserEventHandlers);
    configService = module.get<ConfigService>(ConfigService);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Complete User Lifecycle E2E', () => {
    it('should handle complete user lifecycle with events and cache', async () => {
      // 1. Crear usuario
      const userData: CreateUserDtoType = {
        email: 'e2e@frutossecos.local',
        first_name: 'E2E',
        last_name: 'Test User',
        user_type: 'System User',
        enabled: true,
        two_factor_auth: false,
        roles: ['Sales User'],
        block_modules: []
      };

      // Mock de ERPNext para creación
      const createdUser = {
        name: 'e2e@frutossecos.local',
        email: 'e2e@frutossecos.local',
        first_name: 'E2E',
        last_name: 'Test User',
        full_name: 'E2E Test User',
        enabled: 1,
        user_type: 'System User',
        two_factor_auth: 0,
        roles: [{ role: 'Sales User', parent: 'e2e@frutossecos.local', parenttype: 'User' }],
        user_emails: [],
        social_logins: [],
        user_permissions: [],
        block_modules: [],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00',
        docstatus: 0
      };

      jest.spyOn(userService as any, 'erpNextClient', 'get').mockReturnValue({
        get: jest.fn().mockResolvedValue({ data: [] }), // No duplicados
        insert: jest.fn().mockResolvedValue({ data: createdUser }),
        update: jest.fn().mockResolvedValue({ data: createdUser }),
        delete: jest.fn().mockResolvedValue(undefined),
        call: jest.fn().mockResolvedValue({ data: true }),
        count: jest.fn().mockResolvedValue({ data: 1 })
      });

      // Mock de eventos y caché
      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(eventBus, 'publishRoleEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'set').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(undefined);

      // Crear usuario
      const user = await userService.createUser(userData);
      expect(user.email).toBe('e2e@frutossecos.local');
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'user_created',
        payload: expect.objectContaining({
          user: expect.objectContaining({ email: 'e2e@frutossecos.local' })
        })
      });

      // 2. Asignar rol adicional
      jest.spyOn(roleService as any, 'erpNextClient', 'get').mockReturnValue({
        insert: jest.fn().mockResolvedValue(undefined)
      });

      await roleService.assignRole('e2e@frutossecos.local', 'Sales Manager');
      expect(eventBus.publishRoleEvent).toHaveBeenCalledWith({
        type: 'role_assigned',
        payload: expect.objectContaining({
          user: 'e2e@frutossecos.local'
        })
      });

      const mockRolePermissions = [
        { parent: 'User', role: 'Sales User', read: true, write: false, create: false, delete: false, permlevel: 0, submit: false, cancel: false, amend: false, print: true, email: false, report: true, import: false, export: false, share: false, set_user_permissions: false, if_owner: false },
        { parent: 'Sales Order', role: 'Sales User', permlevel: 0, read: 1, write: 0, create: 0, delete: 0, submit: 0, cancel: 0, amend: 0, print: 1, email: 0, report: 1, import: 0, export: 0, share: 0, set_user_permissions: 0, if_owner: 0 },
        { parent: 'Sales Order', role: 'Sales Manager', permlevel: 0, read: 1, write: 1, create: 1, delete: 1, submit: 1, cancel: 1, amend: 0, print: 1, email: 1, report: 1, import: 1, export: 1, share: 0, set_user_permissions: 0, if_owner: 0 }
      ];

      // 3. Verificar permisos efectivos
      jest.spyOn(permissionService as any, 'erpNextClient', 'get').mockReturnValue({
        get: jest.fn()
          .mockResolvedValueOnce({ data: [] }) // User permissions
          .mockResolvedValueOnce({ data: [{ role: 'Sales User' }, { role: 'Sales Manager' }] }) // User roles
          .mockResolvedValueOnce({ data: mockRolePermissions }) // Role permissions
      });

      const effectivePermissions = await permissionService.getEffectivePermissions('e2e@frutossecos.local', 'Sales Order');
      expect(effectivePermissions.effective_permissions).toContain('Sales Order:read');
      expect(effectivePermissions.effective_permissions).toContain('Sales Order:write'); // Manager > User

      // 4. Actualizar usuario
      const updateData: UpdateUserDtoType = {
        first_name: 'Updated E2E',
        two_factor_auth: true
      };

      const updatedUser = {
        ...createdUser,
        first_name: 'Updated E2E',
        full_name: 'Updated E2E Test User',
        two_factor_auth: 1
      };

      jest.spyOn(userService as any, 'erpNextClient', 'get').mockReturnValue({
        get: jest.fn().mockResolvedValue({ data: { name: 'e2e@frutossecos.local' } }),
        update: jest.fn().mockResolvedValue({ data: updatedUser })
      });

      const userAfterUpdate = await userService.updateUser('e2e@frutossecos.local', updateData);
      expect(userAfterUpdate.first_name).toBe('Updated E2E');
      expect(userAfterUpdate.two_factor_auth).toBe(true);
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'user_updated',
        payload: expect.objectContaining({
          user: expect.objectContaining({ first_name: 'Updated E2E' })
        })
      });

      // 5. Deshabilitar usuario
      const disabledUser = {
        ...updatedUser,
        enabled: 0
      };

      jest.spyOn(userService as any, 'erpNextClient', 'get').mockReturnValue({
        update: jest.fn().mockResolvedValue({ data: disabledUser })
      });

      await userService.disableUser('e2e@frutossecos.local');
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'user_disabled',
        payload: expect.objectContaining({
          user: expect.objectContaining({ enabled: false })
        })
      });

      // 6. Eliminar usuario
      jest.spyOn(userService as any, 'erpNextClient', 'get').mockReturnValue({
        delete: jest.fn().mockResolvedValue(undefined)
      });

      await userService.deleteUser('e2e@frutossecos.local');
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'user_deleted',
        payload: expect.objectContaining({
          user: expect.objectContaining({ name: 'e2e@frutossecos.local' })
        })
      });
    });
  });

  describe('Role Management E2E', () => {
    it('should handle complete role lifecycle with permissions', async () => {
      // 1. Crear rol
      const roleData = {
        name: 'E2E Test Role',
        disabled: false,
        desk_access: true,
        is_custom: true,
        search_bar: true,
        notifications: true,
        list_sidebar: true,
        bulk_actions: true,
        view_switcher: true,
        form_sidebar: true,
        two_factor_auth: false,
        permissions: [],
        blocked_modules: []
      };

      const createdRole = {
        name: 'E2E Test Role',
        disabled: 0,
        desk_access: 1,
        is_custom: 1,
        search_bar: 1,
        notifications: 1,
        list_sidebar: 1,
        bulk_actions: 1,
        view_switcher: 1,
        form_sidebar: 1,
        two_factor_auth: 0,
        permissions: [],
        blocked_modules: [],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      jest.spyOn(roleService as any, 'erpNextClient', 'get').mockReturnValue({
        get: jest.fn().mockResolvedValue({ data: [] }), // No duplicados
        insert: jest.fn().mockResolvedValue({ data: createdRole }),
        update: jest.fn().mockResolvedValue({ data: createdRole }),
        delete: jest.fn().mockResolvedValue(undefined),
        call: jest.fn().mockResolvedValue(undefined),
        count: jest.fn().mockResolvedValue({ data: 1 })
      });

      jest.spyOn(eventBus, 'publishRoleEvent').mockResolvedValue(undefined);

      const role = await roleService.createRole(roleData);
      expect(role.name).toBe('E2E Test Role');
      expect(eventBus.publishRoleEvent).toHaveBeenCalledWith({
        type: 'role_created',
        payload: expect.objectContaining({
          role: expect.objectContaining({ name: 'E2E Test Role' })
        })
      });

      // 2. Configurar permisos del rol
      const permissions = [
        {
          parent: 'Customer',
          role: 'E2E Test Role',
          permlevel: 0,
          read: true,
          write: true,
          create: true,
          delete: false,
          submit: false,
          cancel: false,
          amend: false,
          print: true,
          email: true,
          report: true,
          import: false,
          export: false,
          share: false,
          set_user_permissions: false,
          if_owner: false
        }
      ];

      jest.spyOn(eventBus, 'publishPermissionEvent').mockResolvedValue(undefined);

      await roleService.updateRolePermissions('E2E Test Role', permissions);
      expect(eventBus.publishPermissionEvent).toHaveBeenCalledWith({
        type: 'permission_updated',
        payload: expect.objectContaining({
          target_type: 'role',
          target_name: 'E2E Test Role'
        })
      });

      // 3. Clonar rol
      const clonedRole = {
        ...createdRole,
        name: 'Cloned E2E Role'
      };

      jest.spyOn(roleService, 'getRole').mockResolvedValue(createdRole as any);
      jest.spyOn(roleService, 'getRolePermissions').mockResolvedValue(permissions as any);
      jest.spyOn(roleService, 'createRole').mockResolvedValue(clonedRole as any);

      const cloned = await roleService.cloneRole('E2E Test Role', 'Cloned E2E Role');
      expect(cloned.name).toBe('Cloned E2E Role');

      // 4. Eliminar rol
      jest.spyOn(roleService, 'getUsersWithRole').mockResolvedValue([]); // Sin usuarios asignados

      await roleService.deleteRole('E2E Test Role');
      expect(eventBus.publishRoleEvent).toHaveBeenCalledWith({
        type: 'role_deleted',
        payload: expect.objectContaining({
          role: expect.objectContaining({ name: 'E2E Test Role' })
        })
      });
    });
  });

  describe('Permission Hierarchy E2E', () => {
    it('should resolve permission conflicts correctly (VR-007)', async () => {
      // Escenario: Usuario tiene permiso específico que contradice rol
      const userEmail = 'hierarchy@frutossecos.local';
      const doctype = 'Customer';

      // Mock de permisos de usuario (deny delete)
      const userPermissions = [
        {
          name: 'user-perm-deny',
          user: userEmail,
          allow: 'deny',
          for_value: doctype,
          apply_to_all_doctypes: 0
        }
      ];

      // Mock de roles del usuario
      const userRoles = [
        { role: 'Sales Manager' }
      ];

      // Mock de permisos de rol (allow delete)
      const rolePermissions = [
        {
          parent: doctype,
          role: 'Sales Manager',
          permlevel: 0,
          read: 1,
          write: 1,
          create: 1,
          delete: 1, // Rol permite delete
          submit: 1,
          cancel: 1,
          amend: 0,
          print: 1,
          email: 1,
          report: 1,
          import: 1,
          export: 1,
          share: 0,
          set_user_permissions: 0,
          if_owner: 0
        }
      ];

      jest.spyOn(permissionService as any, 'erpNextClient', 'get').mockReturnValue({
        get: jest.fn()
          .mockResolvedValueOnce({ data: userPermissions }) // User permissions
          .mockResolvedValueOnce({ data: userRoles }) // User roles
          .mockResolvedValueOnce({ data: rolePermissions }) // Role permissions
      });

      const effectivePermissions = await permissionService.getEffectivePermissions(userEmail, doctype);

      // El deny del usuario debe ganar sobre el allow del rol
      expect(effectivePermissions.user_permissions).toEqual(userPermissions);
      expect(effectivePermissions.role_permissions).toEqual(rolePermissions);
      expect(effectivePermissions.effective_permissions).not.toContain(`${doctype}:delete`);
      expect(effectivePermissions.effective_permissions).toContain(`${doctype}:read`);
    });
  });

  describe('Cache Invalidation E2E', () => {
    it('should invalidate cache correctly on user changes', async () => {
      const userEmail = 'cache@frutossecos.local';

      // Mock de caché
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);
      jest.spyOn(cacheService, 'set').mockResolvedValue(true);

      // Mock de ERPNext
      jest.spyOn(userService as any, 'erpNextClient', 'get').mockReturnValue({
        get: jest.fn().mockResolvedValue({ data: { name: userEmail } }),
        update: jest.fn().mockResolvedValue({ data: { name: userEmail, enabled: 1 } })
      });

      // Actualizar usuario
      await userService.updateUser(userEmail, { first_name: 'Updated' });

      // Verificar invalidación de caché
      expect(cacheService.delete).toHaveBeenCalledWith(`user:${userEmail}`);
      expect(cacheService.delete).toHaveBeenCalledWith('users:list');
    });

    it('should invalidate cache correctly on role changes', async () => {
      const roleName = 'Cache Test Role';

      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);
      jest.spyOn(roleService as any, 'erpNextClient', 'get').mockReturnValue({
        get: jest.fn().mockResolvedValue({ data: { name: roleName } }),
        update: jest.fn().mockResolvedValue({ data: { name: roleName, disabled: 0 } })
      });

      // Actualizar rol
      await roleService.updateRole(roleName, { disabled: true });

      // Verificar invalidación de caché
      expect(cacheService.delete).toHaveBeenCalledWith(`role:${roleName}`);
      expect(cacheService.delete).toHaveBeenCalledWith('roles:list');
    });
  });

  describe('Event Bus E2E', () => {
    it('should publish and handle events correctly', async () => {
      // Mock de conexión NATS
      const mockConnection = {
        publish: jest.fn().mockResolvedValue(undefined),
        subscribe: jest.fn().mockImplementation((subject, callback) => {
          // Simular recepción de evento
          const testEvent = {
            type: 'user_created',
            payload: {
              user: { name: 'event@frutossecos.local', email: 'event@frutossecos.local' },
              timestamp: new Date().toISOString(),
              triggered_by: 'system'
            }
          };
          
          const mockMessage = {
            data: Buffer.from(JSON.stringify(testEvent))
          };
          
          callback(mockMessage);
        }),
        close: jest.fn().mockResolvedValue(undefined),
        drained: true,
        closed: false
      };

      jest.spyOn(eventBus as any, 'connection', 'get').mockReturnValue(mockConnection);

      // Espiar handlers
      const processUserEventSpy = jest.spyOn(eventHandlers as any, 'handleUserEvent');
      jest.spyOn(eventHandlers as any, 'sendWelcomeEmail').mockResolvedValue(undefined);
      jest.spyOn(eventHandlers as any, 'assignDefaultRoles').mockResolvedValue(undefined);
      jest.spyOn(eventHandlers as any, 'logActivity').mockResolvedValue(undefined);
      jest.spyOn(eventHandlers as any, 'notifyExternalSystems').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(undefined);

      // Simular suscripción y procesamiento
      await (eventBus as any).setupDefaultSubscriptions();

      // Verificar que el evento se procesó
      expect(processUserEventSpy).toHaveBeenCalled();
      expect(cacheService.delete).toHaveBeenCalledWith('users:list');
    });
  });

  describe('Validation Rules E2E', () => {
    it('should enforce VR-001: Email único', async () => {
      const userData: CreateUserDtoType = {
        email: 'existing@frutossecos.local',
        first_name: 'Test',
        user_type: 'System User',
        enabled: true,
        two_factor_auth: false
      };

      // Simular que el email ya existe
      const error = { response: { status: 409 } };
      jest.spyOn(userService as any, 'erpNextClient', 'get').mockReturnValue({
        get: jest.fn().mockResolvedValue({ data: [] }), // No duplicados
        insert: jest.fn().mockRejectedValue(error)
      });

      await expect(userService.createUser(userData)).rejects.toThrow('User with this email already exists');
    });

    it('should enforce VR-008: No eliminar rol con usuarios asignados', async () => {
      const roleName = 'Role With Users';

      // Simular que hay usuarios asignados
      jest.spyOn(roleService, 'getUsersWithRole').mockResolvedValue(['user1@frutossecos.local', 'user2@frutossecos.local']);

      await expect(roleService.deleteRole(roleName)).rejects.toThrow('VR-008: Cannot delete role with 2 assigned users');
    });

    it('should enforce VR-004: No bloquear todos los módulos', async () => {
      const userEmail = 'allblocked@frutossecos.local';
      const updateData = {
        block_modules: [
          { module: 'Stock', parent: userEmail, parenttype: 'User' },
          { module: 'Accounts', parent: userEmail, parenttype: 'User' }
        ]
      };

      // Mock de todos los módulos disponibles (solo 2 en este test)
      jest.spyOn(userService as any, 'getAllModules').mockResolvedValue([
        { name: 'Stock' },
        { name: 'Accounts' }
      ]);

      jest.spyOn(userService as any, 'erpNextClient', 'get').mockReturnValue({
        get: jest.fn().mockResolvedValue({ data: { name: userEmail } })
      });

      await expect(userService.updateUser(userEmail, updateData)).rejects.toThrow('VR-004: No se pueden bloquear todos');
    });
  });

  describe('Error Recovery E2E', () => {
    it('should handle ERPNext API failures gracefully', async () => {
      const userEmail = 'error@frutossecos.local';

      // Mock de error de API
      jest.spyOn(userService as any, 'erpNextClient', 'get').mockReturnValue({
        get: jest.fn().mockRejectedValue(new Error('ERPNext API Error'))
      });

      await expect(userService.getUser(userEmail)).rejects.toThrow('ERPNext API Error');
    });

    it('should handle cache failures gracefully', async () => {
      const userEmail = 'cacheerror@frutossecos.local';

      // Mock de error de caché
      jest.spyOn(cacheService, 'set').mockRejectedValue(new Error('Cache error'));

      // El servicio debe continuar funcionando incluso si el caché falla
      const result = await cacheService.set('test-key', { data: 'test' });
      expect(result).toBe(false);
    });

    it('should handle event bus failures gracefully', async () => {
      const userEvent = {
        type: 'user_created' as const,
        payload: {
          user: {
            name: 'eventerror@frutossecos.local',
            email: 'eventerror@frutossecos.local',
            first_name: 'Event',
            last_name: 'Error',
            full_name: 'Event Error',
            enabled: true,
            user_type: 'System User' as const,
            roles: [],
            user_emails: [],
            social_logins: [],
            user_permissions: [],
            block_modules: [],
            creation: '2024-01-01 00:00:00',
            modified: '2024-01-01 00:00:00',
            docstatus: 0
          },
          timestamp: new Date().toISOString(),
          triggered_by: 'system'
        }
      };

      // Mock de error en event bus
      const mockConnection = {
        publish: jest.fn().mockRejectedValue(new Error('NATS error')),
        close: jest.fn().mockResolvedValue(undefined),
        drained: true,
        closed: false
      };

      jest.spyOn(eventBus as any, 'connection', 'get').mockReturnValue(mockConnection);

      await expect(eventBus.publishUserEvent(userEvent)).rejects.toThrow('NATS error');
    });
  });

  describe('Performance E2E', () => {
    it('should handle concurrent operations efficiently', async () => {
      const promises = [];
      const startTime = Date.now();

      // Mock de operaciones rápidas
      jest.spyOn(userService as any, 'erpNextClient', 'get').mockReturnValue({
        get: jest.fn().mockResolvedValue({ data: { name: 'test@frutossecos.local' } }),
        update: jest.fn().mockResolvedValue({ data: { name: 'test@frutossecos.local' } })
      });

      // Crear 10 operaciones concurrentes
      for (let i = 0; i < 10; i++) {
        promises.push(userService.getUser(`user${i}@frutossecos.local`));
      }

      await Promise.all(promises);
      const endTime = Date.now();
      const duration = endTime - startTime;

      // Debe completar en menos de 1 segundo (simulado)
      expect(duration).toBeLessThan(1000);
    });

    it('should handle large data sets efficiently', async () => {
      // Mock de lista grande de usuarios
      const largeUserList = Array.from({ length: 100 }, (_, i) => ({
        name: `user${i}@frutossecos.local`,
        email: `user${i}@frutossecos.local`,
        first_name: `User ${i}`,
        last_name: 'Test',
        enabled: 1,
        user_type: 'System User',
        roles: [],
        user_emails: [],
        social_logins: [],
        user_permissions: [],
        block_modules: [],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00',
        docstatus: 0
      }));

      jest.spyOn(userService as any, 'erpNextClient', 'get').mockReturnValue({
        get: jest.fn().mockResolvedValue({ data: largeUserList }),
        count: jest.fn().mockResolvedValue({ data: 100 })
      });

      const startTime = Date.now();
      const result = await userService.getUsers({ limit: 100, offset: 0 });
      const endTime = Date.now();

      expect(result.data).toHaveLength(100);
      expect(result.total).toBe(100);
      expect(endTime - startTime).toBeLessThan(500); // Debe ser rápido
    });
  });
});
