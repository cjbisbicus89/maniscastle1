import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { HttpModule } from '@nestjs/axios';
import { PermissionManagementService } from '../services/permission-management.service';
import { EventBusService } from '../../events/event-bus.service';
import { ErpNextClientService } from '../../erpnext/erpnext-client.service';

/**
 * Permission Management Service Tests - Sprint 1 Testing
 * Verifier Agent Implementation
 * 
 * Tests completos para PermissionManagementService
 * Cobertura de validación de permisos y jerarquía
 */
describe('PermissionManagementService', () => {
  let service: PermissionManagementService;
  let eventBus: EventBusService;
  let erpNextClient: ErpNextClientService;
  let configService: ConfigService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [HttpModule],
      providers: [
        PermissionManagementService,
        EventBusService,
        ErpNextClientService,
        ConfigService,
      ],
    })
    .overrideProvider(ConfigService)
    .useValue({
      get: jest.fn((key: string) => {
        const config = {
          'ERPNEXT_API_URL': 'http://localhost:8000',
          'NATS_URL': 'nats://localhost:4222',
        };
        return config[key];
      }),
    })
    .compile();

    service = module.get<PermissionManagementService>(PermissionManagementService);
    eventBus = module.get<EventBusService>(EventBusService);
    erpNextClient = module.get<ErpNextClientService>(ErpNextClientService);
    configService = module.get<ConfigService>(ConfigService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('hasPermission', () => {
    it('should return true for valid permission', async () => {
      jest.spyOn(erpNextClient, 'call').mockResolvedValue({
        data: true
      } as any);

      const result = await service.hasPermission('test@frutossecos.local', 'User', 'read');

      expect(result).toBe(true);
      expect(erpNextClient.call).toHaveBeenCalledWith('frappe.client.has_permission', {
        doctype: 'User',
        docname: null,
        ptype: 'read',
        user: 'test@frutossecos.local'
      });
    });

    it('should return false for invalid permission', async () => {
      jest.spyOn(erpNextClient, 'call').mockResolvedValue({
        data: false
      } as any);

      const result = await service.hasPermission('test@frutossecos.local', 'User', 'delete');

      expect(result).toBe(false);
    });

    it('should handle API errors gracefully', async () => {
      jest.spyOn(erpNextClient, 'call').mockRejectedValue(new Error('API Error'));

      const result = await service.hasPermission('test@frutossecos.local', 'User', 'read');

      expect(result).toBe(false);
    });

    it('should validate permission types', async () => {
      const validPermissions = ['read', 'write', 'create', 'delete', 'submit', 'cancel', 'amend', 'print', 'email', 'report', 'import', 'export', 'share'];

      for (const permission of validPermissions) {
        jest.spyOn(erpNextClient, 'call').mockResolvedValue({
          data: true
        } as any);

        const result = await service.hasPermission('test@frutossecos.local', 'User', permission);
        expect(result).toBe(true);
      }
    });
  });

  describe('getUserPermissions', () => {
    it('should return user specific permissions', async () => {
      const mockPermissions = [
        {
          name: 'perm-1',
          user: 'test@frutossecos.local',
          allow: 'read',
          for_value: 'Sales Order',
          apply_to_all_doctypes: 0
        },
        {
          name: 'perm-2',
          user: 'test@frutossecos.local',
          allow: 'write',
          for_value: 'Customer',
          apply_to_all_doctypes: 0
        }
      ];

      jest.spyOn(erpNextClient, 'get').mockResolvedValue({
        data: mockPermissions
      } as any);

      const result = await service.getUserPermissions('test@frutossecos.local');

      expect(result).toHaveLength(2);
      expect(result[0].user).toBe('test@frutossecos.local');
      expect(result[0].allow).toBe('read');
      expect(result[0].for_value).toBe('Sales Order');
      expect(result[0].apply_to_all_doctypes).toBe(false);
    });

    it('should return empty array for user with no specific permissions', async () => {
      jest.spyOn(erpNextClient, 'get').mockResolvedValue({
        data: []
      } as any);

      const result = await service.getUserPermissions('noperms@frutossecos.local');

      expect(result).toEqual([]);
    });
  });

  describe('grantUserPermission', () => {
    it('should grant permission to user and publish event', async () => {
      const permissionData = {
        user: 'test@frutossecos.local',
        allow: 'read',
        for_value: 'Sales Order',
        apply_to_all_doctypes: false
      };

      const createdPermission = {
        name: 'new-perm',
        user: 'test@frutossecos.local',
        allow: 'read',
        for_value: 'Sales Order',
        apply_to_all_doctypes: 0
      };

      jest.spyOn(erpNextClient, 'get').mockResolvedValue({ data: [] } as any); // No duplicados
      jest.spyOn(erpNextClient, 'get').mockResolvedValue({ data: { name: 'test@frutossecos.local' } } as any); // Usuario existe
      jest.spyOn(erpNextClient, 'insert').mockResolvedValue({
        data: createdPermission
      } as any);
      jest.spyOn(eventBus, 'publishPermissionEvent').mockResolvedValue(undefined);

      const result = await service.grantUserPermission(permissionData);

      expect(result.user).toBe('test@frutossecos.local');
      expect(result.allow).toBe('read');
      expect(result.for_value).toBe('Sales Order');
      expect(eventBus.publishPermissionEvent).toHaveBeenCalledWith({
        type: 'permission_granted',
        payload: {
          target_type: 'user',
          target_name: 'test@frutossecos.local',
          doctype: 'Sales Order',
          permissions: ['read'],
          timestamp: expect.any(String),
          triggered_by: 'system'
        }
      });
    });

    it('should prevent duplicate permissions', async () => {
      const permissionData = {
        user: 'test@frutossecos.local',
        allow: 'read',
        for_value: 'Sales Order',
        apply_to_all_doctypes: false
      };

      // Simular permiso duplicado
      jest.spyOn(erpNextClient, 'get').mockResolvedValue({
        data: [{ name: 'existing-perm' }]
      } as any);

      await expect(service.grantUserPermission(permissionData)).rejects.toThrow('Permission already exists for this user');
    });

    it('should validate user exists', async () => {
      const permissionData = {
        user: 'nonexistent@frutossecos.local',
        allow: 'read',
        for_value: 'Sales Order',
        apply_to_all_doctypes: false
      };

      jest.spyOn(erpNextClient, 'get').mockResolvedValue({ data: [] } as any); // No duplicados
      jest.spyOn(erpNextClient, 'get').mockRejectedValue(new Error('Not Found')); // Usuario no existe

      await expect(service.grantUserPermission(permissionData)).rejects.toThrow('User nonexistent@frutossecos.local not found');
    });
  });

  describe('revokeUserPermission', () => {
    it('should revoke user permission and publish event', async () => {
      const permissionName = 'perm-to-revoke';
      
      const existingPermission = {
        name: permissionName,
        user: 'test@frutossecos.local',
        allow: 'read',
        for_value: 'Sales Order',
        apply_to_all_doctypes: 0
      };

      jest.spyOn(service as any, 'getUserPermissionByName').mockResolvedValue(existingPermission);
      jest.spyOn(erpNextClient, 'delete').mockResolvedValue(undefined);
      jest.spyOn(eventBus, 'publishPermissionEvent').mockResolvedValue(undefined);

      await service.revokeUserPermission(permissionName);

      expect(erpNextClient.delete).toHaveBeenCalledWith('User Permission', permissionName);
      expect(eventBus.publishPermissionEvent).toHaveBeenCalledWith({
        type: 'permission_revoked',
        payload: {
          target_type: 'user',
          target_name: 'test@frutossecos.local',
          doctype: 'Sales Order',
          permissions: ['read'],
          timestamp: expect.any(String),
          triggered_by: 'system'
        }
      });
    });
  });

  describe('getRolePermissions', () => {
    it('should return role permissions', async () => {
      const mockPermissions = [
        {
          parent: 'Sales Order',
          role: 'Sales Manager',
          permlevel: 0,
          read: 1,
          write: 1,
          create: 1,
          delete: 0,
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

      jest.spyOn(erpNextClient, 'get').mockResolvedValue({
        data: mockPermissions
      } as any);

      const result = await service.getRolePermissions('Sales Manager');

      expect(result).toHaveLength(1);
      expect(result[0].parent).toBe('Sales Order');
      expect(result[0].role).toBe('Sales Manager');
      expect(result[0].read).toBe(true);
      expect(result[0].delete).toBe(false);
    });
  });

  describe('updateRolePermissions', () => {
    it('should update role permissions and publish event', async () => {
      const permissions = [
        {
          parent: 'Sales Order',
          role: 'Sales Manager',
          permlevel: 0,
          read: true,
          write: true,
          create: true,
          delete: false,
          submit: true,
          cancel: true,
          amend: false,
          print: true,
          email: true,
          report: true,
          import: true,
          export: true,
          share: false,
          set_user_permissions: false,
          if_owner: false
        }
      ];

      jest.spyOn(erpNextClient, 'get').mockResolvedValue({
        data: { name: 'Sales Manager' }
      } as any);

      jest.spyOn(erpNextClient, 'call').mockResolvedValue(undefined);
      jest.spyOn(eventBus, 'publishPermissionEvent').mockResolvedValue(undefined);

      await service.updateRolePermissions('Sales Manager', permissions);

      expect(erpNextClient.call).toHaveBeenCalledWith('frappe.core.page.permission_manager.permission_manager.remove', {
        role: 'Sales Manager',
        doctype: '*'
      });

      expect(erpNextClient.call).toHaveBeenCalledWith('frappe.core.page.permission_manager.permission_manager.add', expect.objectContaining({
        role: 'Sales Manager',
        doctype: 'Sales Order',
        read: 1,
        write: 1,
        create: 1,
        delete: 0
      }));

      expect(eventBus.publishPermissionEvent).toHaveBeenCalledWith({
        type: 'permission_updated',
        payload: {
          target_type: 'role',
          target_name: 'Sales Manager',
          doctype: 'multiple',
          permissions: expect.any(Array),
          timestamp: expect.any(String),
          triggered_by: 'system'
        }
      });
    });
  });

  describe('getEffectivePermissions', () => {
    it('should calculate effective permissions with hierarchy (VR-007)', async () => {
      // Mock de permisos de usuario
      const userPermissions = [
        {
          name: 'user-perm-1',
          user: 'test@frutossecos.local',
          allow: 'delete',
          for_value: 'Sales Order',
          apply_to_all_doctypes: 0
        }
      ];

      // Mock de roles del usuario
      const userRolesResponse = [
        { role: 'Sales User' },
        { role: 'Sales Manager' }
      ];

      // Mock de permisos de roles
      const rolePermissions = [
        {
          parent: 'Sales Order',
          role: 'Sales User',
          permlevel: 0,
          read: 1,
          write: 0,
          create: 0,
          delete: 0,
          submit: 0,
          cancel: 0,
          amend: 0,
          print: 1,
          email: 0,
          report: 1,
          import: 0,
          export: 0,
          share: 0,
          set_user_permissions: 0,
          if_owner: 0
        },
        {
          parent: 'Sales Order',
          role: 'Sales Manager',
          permlevel: 0,
          read: 1,
          write: 1,
          create: 1,
          delete: 0,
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

      jest.spyOn(erpNextClient, 'get').mockImplementation((doctype, options) => {
        if (doctype === 'User Permission') {
          return Promise.resolve({ data: userPermissions } as any);
        }
        if (doctype === 'Has Role') {
          return Promise.resolve({ data: userRolesResponse } as any);
        }
        if (doctype === 'DocPerm') {
          return Promise.resolve({ data: rolePermissions } as any);
        }
        return Promise.resolve({ data: [] } as any);
      });

      const result = await service.getEffectivePermissions('test@frutossecos.local', 'Sales Order');

      expect(result.user_permissions).toEqual(userPermissions);
      expect(result.role_permissions).toHaveLength(2);
      expect(result.effective_permissions).toContain('Sales Order:read');
      expect(result.effective_permissions).toContain('Sales Order:delete'); // User permission > Role permission
    });

    it('should apply "most restrictive wins" rule', async () => {
      // Mock donde un rol permite delete pero usuario tiene deny
      const userPermissions = [
        {
          name: 'user-perm-deny',
          user: 'test@frutossecos.local',
          allow: 'deny',
          for_value: 'Sales Order',
          apply_to_all_doctypes: 0
        }
      ];

      const userRolesResponse = [
        { role: 'Sales Manager' }
      ];

      const rolePermissions = [
        {
          parent: 'Sales Order',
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

      jest.spyOn(erpNextClient, 'get').mockImplementation((doctype, options) => {
        if (doctype === 'User Permission') {
          return Promise.resolve({ data: userPermissions } as any);
        }
        if (doctype === 'Has Role') {
          return Promise.resolve({ data: userRolesResponse } as any);
        }
        if (doctype === 'DocPerm') {
          return Promise.resolve({ data: rolePermissions } as any);
        }
        return Promise.resolve({ data: [] } as any);
      });

      const result = await service.getEffectivePermissions('test@frutossecos.local', 'Sales Order');

      // El deny del usuario debe ganar sobre el allow del rol
      expect(result.effective_permissions).not.toContain('Sales Order:delete');
    });
  });

  describe('invalidatePermissionCache', () => {
    it('should publish cache invalidation event', async () => {
      jest.spyOn(eventBus, 'publishPermissionEvent').mockResolvedValue(undefined);

      await service.invalidatePermissionCache('test@frutossecos.local');

      expect(eventBus.publishPermissionEvent).toHaveBeenCalledWith({
        type: 'permission_updated',
        payload: {
          target_type: 'user',
          target_name: 'test@frutossecos.local',
          doctype: 'cache_invalidate',
          permissions: ['cache_invalidated'],
          timestamp: expect.any(String),
          triggered_by: 'system'
        }
      });
    });
  });

  // Tests de validaciones VR-007
  describe('Permission Hierarchy Validation (VR-007)', () => {
    it('should prioritize User Permission over Role Permission', async () => {
      // Usuario tiene permiso específico que contradice rol
      const userPermissions = [
        {
          name: 'user-override',
          user: 'test@frutossecos.local',
          allow: 'write',
          for_value: 'Customer',
          apply_to_all_doctypes: 0
        }
      ];

      const userRolesResponse = [
        { role: 'Sales User' }
      ];

      const rolePermissions = [
        {
          parent: 'Customer',
          role: 'Sales User',
          permlevel: 0,
          read: 1,
          write: 0, // Rol no permite write
          create: 0,
          delete: 0,
          submit: 0,
          cancel: 0,
          amend: 0,
          print: 1,
          email: 0,
          report: 1,
          import: 0,
          export: 0,
          share: 0,
          set_user_permissions: 0,
          if_owner: 0
        }
      ];

      jest.spyOn(erpNextClient, 'get').mockImplementation((doctype, options) => {
        if (doctype === 'User Permission') {
          return Promise.resolve({ data: userPermissions } as any);
        }
        if (doctype === 'Has Role') {
          return Promise.resolve({ data: userRolesResponse } as any);
        }
        if (doctype === 'DocPerm') {
          return Promise.resolve({ data: rolePermissions } as any);
        }
        return Promise.resolve({ data: [] } as any);
      });

      const result = await service.getEffectivePermissions('test@frutossecos.local', 'Customer');

      // User permission debe ganar
      expect(result.effective_permissions).toContain('Customer:write');
    });

    it('should handle complex permission conflicts', async () => {
      // Escenario complejo con múltiples roles y permisos de usuario
      const userPermissions = [
        { allow: 'delete', for_value: 'Sales Order', apply_to_all_doctypes: 0 },
        { allow: 'deny', for_value: 'Customer', apply_to_all_doctypes: 0 }
      ];

      const userRolesResponse = [
        { role: 'Sales User' },
        { role: 'Sales Manager' }
      ];

      const rolePermissions = [
        { parent: 'Sales Order', role: 'Sales User', read: 1, write: 0, delete: 0 },
        { parent: 'Sales Order', role: 'Sales Manager', read: 1, write: 1, delete: 1 },
        { parent: 'Customer', role: 'Sales User', read: 1, write: 1, delete: 1 },
        { parent: 'Customer', role: 'Sales Manager', read: 1, write: 1, delete: 1 }
      ];

      jest.spyOn(erpNextClient, 'get').mockImplementation((doctype, options) => {
        if (doctype === 'User Permission') {
          return Promise.resolve({ data: userPermissions } as any);
        }
        if (doctype === 'Has Role') {
          return Promise.resolve({ data: userRolesResponse } as any);
        }
        if (doctype === 'DocPerm') {
          return Promise.resolve({ data: rolePermissions } as any);
        }
        return Promise.resolve({ data: [] } as any);
      });

      const result = await service.getEffectivePermissions('test@frutossecos.local');

      // Verificar que las reglas se aplican correctamente
      expect(result.effective_permissions).toContain('Sales Order:delete'); // User permission > Role
      expect(result.effective_permissions).not.toContain('Customer:delete'); // Deny gana
    });
  });
});
