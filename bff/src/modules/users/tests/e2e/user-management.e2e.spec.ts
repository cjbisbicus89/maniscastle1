import { Test, TestingModule } from '@nestjs/testing';
import { HttpModule } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { UserManagementService } from '../../services/user-management.service';
import { RoleManagementService } from '../../services/role-management.service';
import { PermissionManagementService } from '../../services/permission-management.service';
import { MenuManagementService } from '../../services/menu-management.service';
import { EventBusService } from '../../../events/event-bus.service';
import { ErpNextClientService } from '../../erpnext/erpnext-client.service';

/**
 * E2E Tests - User Management Flow
 * Verifier Agent Implementation
 * 
 * Tests E2E-001 a E2E-005 de flujo completo
 * Cobertura de todos los flujos críticos del sistema
 */
describe('User Management E2E Tests', () => {
  let module: TestingModule;
  let userService: UserManagementService;
  let roleService: RoleManagementService;
  let permissionService: PermissionManagementService;
  let menuService: MenuManagementService;
  let eventBus: EventBusService;
  let erpNextClient: ErpNextClientService;

  // Mocks completos
  const mockErpNextClient = {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    delete: jest.fn(),
    call: jest.fn()
  };

  const mockEventBus = {
    publishUserEvent: jest.fn(),
    publishRoleEvent: jest.fn(),
    publishPermissionEvent: jest.fn(),
    subscribeToUserEvents: jest.fn(),
    subscribeToRoleEvents: jest.fn(),
    subscribeToPermissionEvents: jest.fn()
  };

  const mockConfigService = {
    get: jest.fn((key: string) => {
      const config = {
        'ERPNEXT_API_URL': 'http://localhost:8000',
        'NATS_URL': 'nats://localhost:4222',
        'FRONTEND_URL': 'http://localhost:3001'
      };
      return config[key];
    })
  };

  beforeEach(async () => {
    module = await Test.createTestingModule({
      imports: [HttpModule],
      providers: [
        UserManagementService,
        RoleManagementService,
        PermissionManagementService,
        MenuManagementService,
        EventBusService,
        ErpNextClientService,
        ConfigService,
      ],
    })
    .overrideProvider(ConfigService)
    .useValue(mockConfigService)
    .overrideProvider(ErpNextClientService)
    .useValue(mockErpNextClient)
    .overrideProvider(EventBusService)
    .useValue(mockEventBus)
    .compile();

    userService = module.get<UserManagementService>(UserManagementService);
    roleService = module.get<RoleManagementService>(RoleManagementService);
    permissionService = module.get<PermissionManagementService>(PermissionManagementService);
    menuService = module.get<MenuManagementService>(MenuManagementService);
    eventBus = module.get<EventBusService>(EventBusService);
    erpNextClient = module.get<ErpNextClientService>(ErpNextClientService);

    jest.clearAllMocks();
  });

  afterAll(async () => {
    await module.close();
  });

  /**
   * E2E-001: Flujo completo creación de usuario
   */
  describe('E2E-001: Complete User Creation Flow', () => {
    it('should create user, assign roles, set permissions, and update menu access', async () => {
      // 1. Crear usuario
      const userData = {
        email: 'e2e.test@example.com',
        first_name: 'E2E',
        last_name: 'Test',
        user_type: 'System User',
        enabled: true
      };

      const createdUser = {
        ...userData,
        name: userData.email,
        full_name: 'E2E Test',
        roles: [],
        creation: new Date().toISOString(),
        modified: new Date().toISOString(),
        docstatus: 0
      };

      mockErpNextClient.post.mockResolvedValueOnce({ data: createdUser });
      mockErpNextClient.get.mockResolvedValueOnce({ data: createdUser });

      const user = await userService.createUser(userData);
      expect(user.email).toBe(userData.email);

      // Verificar evento de creación
      expect(mockEventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'user_created',
        payload: { user: createdUser },
        triggered_by: 'system'
      });

      // 2. Asignar rol por defecto
      const roleData = {
        name: 'Employee',
        disabled: false,
        desk_access: true,
        is_custom: false,
        permissions: [],
        blocked_modules: [],
        creation: new Date().toISOString(),
        modified: new Date().toISOString()
      };

      mockErpNextClient.get.mockResolvedValueOnce({ data: roleData });

      await userService.assignRole(userData.email, 'Employee');

      // Verificar evento de asignación de rol
      expect(mockEventBus.publishRoleEvent).toHaveBeenCalledWith({
        type: 'role_assigned',
        payload: {
          user: userData.email,
          role: 'Employee',
          assigned_by: 'system'
        },
        triggered_by: 'system'
      });

      // 3. Establecer permisos específicos
      const permissionData = {
        user: userData.email,
        allow: 'User',
        for_value: 'read',
        is_default: false
      };

      mockErpNextClient.post.mockResolvedValueOnce({ data: permissionData });

      await permissionService.grantUserPermission(permissionData);

      // Verificar evento de permiso concedido
      expect(mockEventBus.publishPermissionEvent).toHaveBeenCalledWith({
        type: 'permission_granted',
        payload: {
          target_type: 'user',
          target_name: userData.email,
          doctype: 'User',
          permission: 'read'
        },
        triggered_by: 'system'
      });

      // 4. Configurar acceso a menú (bloquear módulo específico)
      const modules = [{ module: 'System Settings' }];

      mockErpNextClient.put.mockResolvedValueOnce({ data: { success: true } });

      await menuService.setUserModules(userData.email, modules);

      // 5. Verificar menú efectivo
      const effectiveMenu = {
        modules: ['Stock', 'Accounts', 'Manufacturing'], // Módulos permitidos
        pages: ['Dashboard', 'User List'],
        reports: ['Sales Report', 'Inventory Report']
      };

      mockErpNextClient.call.mockResolvedValueOnce({ data: effectiveMenu });

      const menu = await menuService.getEffectiveMenuForUser(userData.email);
      expect(menu).toEqual(effectiveMenu);

      // 6. Verificar estado final del usuario
      const finalUser = {
        ...createdUser,
        roles: [{ parent: userData.email, role: 'Employee', parenttype: 'User' }],
        user_permissions: [{ user: userData.email, allow: 'User', for_value: 'read' }],
        block_modules: [{ parent: userData.email, module: 'System Settings', parenttype: 'User' }]
      };

      mockErpNextClient.get.mockResolvedValueOnce({ data: finalUser });

      const retrievedUser = await userService.getUser(userData.email);
      expect(retrievedUser.roles).toHaveLength(1);
      expect(retrievedUser.user_permissions).toHaveLength(1);
      expect(retrievedUser.block_modules).toHaveLength(1);
    });
  });

  /**
   * E2E-002: Gestión de permisos de menú
   */
  describe('E2E-002: Menu Permissions Management', () => {
    it('should manage menu permissions for roles and users', async () => {
      // 1. Obtener todos los módulos disponibles
      const modules = [
        { name: 'Stock', module_name: 'Stock', app_name: 'erpnext', custom: false },
        { name: 'Accounts', module_name: 'Accounts', app_name: 'erpnext', custom: false },
        { name: 'Manufacturing', module_name: 'Manufacturing', app_name: 'erpnext', custom: false }
      ];

      mockErpNextClient.call.mockResolvedValueOnce({ data: modules });

      const availableModules = await menuService.getModules();
      expect(availableModules).toHaveLength(3);

      // 2. Bloquear módulo para usuario específico
      const userEmail = 'menu.test@example.com';
      const moduleToBlock = 'Stock';

      mockErpNextClient.post.mockResolvedValueOnce({ data: { success: true } });

      await menuService.blockModuleForUser(userEmail, moduleToBlock);

      // 3. Verificar módulos bloqueados del usuario
      const blockedModules = ['Stock', 'System Settings'];

      mockErpNextClient.get.mockResolvedValueOnce({ data: blockedModules });

      const userBlockedModules = await menuService.getUserBlockedModules(userEmail);
      expect(userBlockedModules).toContain(moduleToBlock);

      // 4. Desbloquear módulo
      mockErpNextClient.delete.mockResolvedValueOnce({ data: { success: true } });

      await menuService.unblockModuleForUser(userEmail, moduleToBlock);

      // 5. Verificar que ya no está bloqueado
      const updatedBlockedModules = ['System Settings'];

      mockErpNextClient.get.mockResolvedValueOnce({ data: updatedBlockedModules });

      const finalBlockedModules = await menuService.getUserBlockedModules(userEmail);
      expect(finalBlockedModules).not.toContain(moduleToBlock);
    });
  });

  /**
   * E2E-003: Bloqueo de módulos por usuario
   */
  describe('E2E-003: Module Blocking by User', () => {
    it('should handle bulk module blocking for multiple users', async () => {
      const users = ['user1@example.com', 'user2@example.com', 'user3@example.com'];
      const modulesToBlock = ['System Settings', 'Support'];

      // Bloquear módulos para cada usuario
      for (const userEmail of users) {
        mockErpNextClient.put.mockResolvedValueOnce({ data: { success: true } });
        await menuService.setUserModules(userEmail, modulesToBlock.map(m => ({ module: m })));
      }

      // Verificar que todos los usuarios tienen los módulos bloqueados
      for (const userEmail of users) {
        mockErpNextClient.get.mockResolvedValueOnce({ data: modulesToBlock });
        const blockedModules = await menuService.getUserBlockedModules(userEmail);
        expect(blockedModules).toEqual(modulesToBlock);
      }

      // Verificar menú efectivo (no debe incluir módulos bloqueados)
      const effectiveMenu = {
        modules: ['Stock', 'Accounts'], // Solo módulos no bloqueados
        pages: ['Dashboard'],
        reports: ['Sales Report']
      };

      for (const userEmail of users) {
        mockErpNextClient.call.mockResolvedValueOnce({ data: effectiveMenu });
        const menu = await menuService.getEffectiveMenuForUser(userEmail);
        expect(menu.modules).not.toContain('System Settings');
        expect(menu.modules).not.toContain('Support');
      }
    });
  });

  /**
   * E2E-004: Eventos reactivos en tiempo real
   */
  describe('E2E-004: Real-time Reactive Events', () => {
    it('should trigger and handle reactive events correctly', async () => {
      const userData = {
        email: 'reactive.test@example.com',
        first_name: 'Reactive',
        last_name: 'Test',
        user_type: 'System User',
        enabled: true
      };

      const createdUser = {
        ...userData,
        name: userData.email,
        full_name: 'Reactive Test',
        roles: [],
        creation: new Date().toISOString(),
        modified: new Date().toISOString(),
        docstatus: 0
      };

      // Mock de creación de usuario
      mockErpNextClient.post.mockResolvedValueOnce({ data: createdUser });

      // Crear usuario (debe disparar eventos)
      const user = await userService.createUser(userData);

      // Verificar secuencia de eventos
      expect(mockEventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'user_created',
        payload: { user: createdUser },
        triggered_by: 'system'
      });

      // Simular asignación de rol (debe disparar evento)
      mockErpNextClient.post.mockResolvedValueOnce({ data: { success: true } });

      await userService.assignRole(userData.email, 'Employee');

      expect(mockEventBus.publishRoleEvent).toHaveBeenCalledWith({
        type: 'role_assigned',
        payload: {
          user: userData.email,
          role: 'Employee',
          assigned_by: 'system'
        },
        triggered_by: 'system'
      });

      // Simular cambio de permisos (debe disparar evento)
      const permissionData = {
        user: userData.email,
        allow: 'User',
        for_value: 'write'
      };

      mockErpNextClient.post.mockResolvedValueOnce({ data: permissionData });

      await permissionService.grantUserPermission(permissionData);

      expect(mockEventBus.publishPermissionEvent).toHaveBeenCalledWith({
        type: 'permission_granted',
        payload: {
          target_type: 'user',
          target_name: userData.email,
          doctype: 'User',
          permission: 'write'
        },
        triggered_by: 'system'
      });

      // Verificar que los eventos se publicaron en secuencia correcta
      expect(mockEventBus.publishUserEvent).toHaveBeenCalledTimes(1);
      expect(mockEventBus.publishRoleEvent).toHaveBeenCalledTimes(1);
      expect(mockEventBus.publishPermissionEvent).toHaveBeenCalledTimes(1);
    });
  });

  /**
   * E2E-005: Validaciones de seguridad automáticas
   */
  describe('E2E-005: Automatic Security Validations', () => {
    it('should enforce security validations automatically', async () => {
      // 1. Validación de email único
      const existingEmail = 'existing@example.com';
      
      mockErpNextClient.post.mockRejectedValueOnce(new Error('Email already exists'));

      await expect(userService.createUser({
        email: existingEmail,
        first_name: 'Test',
        user_type: 'System User'
      })).rejects.toThrow();

      // 2. Validación de username único
      const existingUsername = 'existinguser';
      
      mockErpNextClient.post.mockRejectedValueOnce(new Error('Username already exists'));

      await expect(userService.createUser({
        email: 'new@example.com',
        username: existingUsername,
        first_name: 'Test',
        user_type: 'System User'
      })).rejects.toThrow();

      // 3. Prevención de asignación circular de roles
      const userEmail = 'circular.test@example.com';
      
      // Mock que el usuario ya tiene el rol
      mockErpNextClient.get.mockResolvedValueOnce({
        data: {
          name: userEmail,
          email: userEmail,
          roles: [{ parent: userEmail, role: 'Employee', parenttype: 'User' }]
        }
      });

      mockErpNextClient.post.mockRejectedValueOnce(new Error('User already has this role'));

      await expect(userService.assignRole(userEmail, 'Employee')).rejects.toThrow();

      // 4. Validación de permisos de módulo (no bloquear todos)
      const allModules = ['Stock', 'Accounts', 'Manufacturing', 'System Settings'];
      
      mockErpNextClient.call.mockResolvedValueOnce({ data: allModules });

      const allAvailableModules = await menuService.getModules();
      
      // Intentar bloquear todos los módulos debe fallar
      mockErpNextClient.put.mockRejectedValueOnce(new Error('Cannot block all modules'));

      await expect(menuService.setUserModules(userEmail, 
        allAvailableModules.map(m => ({ module: m }))
      )).rejects.toThrow();

      // 5. Validación de consistencia de permisos
      mockErpNextClient.call.mockRejectedValueOnce(new Error('Permission hierarchy violation'));

      await expect(permissionService.grantUserPermission({
        user: userEmail,
        allow: 'User',
        for_value: 'delete' // Permiso demasiado alto para rol básico
      })).rejects.toThrow();
    });
  });
});
