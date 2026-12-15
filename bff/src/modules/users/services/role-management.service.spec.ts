import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { HttpModule } from '@nestjs/axios';
import { RoleManagementService } from '../services/role-management.service';
import { EventBusService } from '../../events/event-bus.service';
import { ErpNextClientService } from '../../erpnext/erpnext-client.service';

/**
 * Role Management Service Tests - Sprint 1 Testing
 * Verifier Agent Implementation
 * 
 * Tests completos para RoleManagementService
 * Cobertura de gestión de roles y permisos
 */
describe('RoleManagementService', () => {
  let service: RoleManagementService;
  let eventBus: EventBusService;
  let erpNextClient: ErpNextClientService;
  let configService: ConfigService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [HttpModule],
      providers: [
        RoleManagementService,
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

    service = module.get<RoleManagementService>(RoleManagementService);
    eventBus = module.get<EventBusService>(EventBusService);
    erpNextClient = module.get<ErpNextClientService>(ErpNextClientService);
    configService = module.get<ConfigService>(ConfigService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getRoles', () => {
    it('should return roles list with filters', async () => {
      const mockRoles = [
        {
          name: 'Sales User',
          disabled: 0,
          desk_access: 1,
          is_custom: 0,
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
        }
      ];

      jest.spyOn(erpNextClient, 'get').mockResolvedValue({
        data: mockRoles
      } as any);

      jest.spyOn(erpNextClient, 'count').mockResolvedValue({
        data: 1
      } as any);

      const result = await service.getRoles({ limit: 20, offset: 0 });

      expect(result.data).toHaveLength(1);
      expect(result.data[0].name).toBe('Sales User');
      expect(result.data[0].disabled).toBe(false);
      expect(result.data[0].desk_access).toBe(true);
      expect(result.data[0].is_custom).toBe(false);
      expect(result.total).toBe(1);
    });

    it('should apply disabled filter correctly', async () => {
      const mockRoles = [
        {
          name: 'Disabled Role',
          disabled: 1,
          desk_access: 1,
          is_custom: 1,
          permissions: [],
          blocked_modules: [],
          creation: '2024-01-01 00:00:00',
          modified: '2024-01-01 00:00:00'
        }
      ];

      jest.spyOn(erpNextClient, 'get').mockResolvedValue({
        data: mockRoles
      } as any);

      jest.spyOn(erpNextClient, 'count').mockResolvedValue({
        data: 1
      } as any);

      const result = await service.getRoles({ disabled: true });

      expect(erpNextClient.get).toHaveBeenCalledWith('Role', {
        filters: [['disabled', '=', 1]],
        fields: ['*'],
        limit_page_length: 20,
        start: 0
      });

      expect(result.data[0].disabled).toBe(true);
    });
  });

  describe('getRole', () => {
    it('should return specific role by name', async () => {
      const mockRole = {
        name: 'Sales Manager',
        disabled: 0,
        desk_access: 1,
        is_custom: 1,
        restrict_to_domain: 'sales.frutossecos.local',
        search_bar: 1,
        notifications: 1,
        list_sidebar: 1,
        bulk_actions: 1,
        view_switcher: 1,
        form_sidebar: 1,
        two_factor_auth: 1,
        permissions: [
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
        ],
        blocked_modules: [
          { module: 'Stock', parent: 'Sales Manager', parenttype: 'Role' }
        ],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      jest.spyOn(erpNextClient, 'get').mockResolvedValue({
        data: mockRole
      } as any);

      const result = await service.getRole('Sales Manager');

      expect(result.name).toBe('Sales Manager');
      expect(result.disabled).toBe(false);
      expect(result.desk_access).toBe(true);
      expect(result.is_custom).toBe(true);
      expect(result.restrict_to_domain).toBe('sales.frutossecos.local');
      expect(result.two_factor_auth).toBe(true);
      expect(result.permissions).toHaveLength(1);
      expect(result.permissions[0].parent).toBe('Sales Order');
      expect(result.permissions[0].read).toBe(true);
      expect(result.permissions[0].delete).toBe(false);
      expect(result.blocked_modules).toHaveLength(1);
      expect(result.blocked_modules[0].module).toBe('Stock');
    });

    it('should throw NotFoundException for non-existent role', async () => {
      jest.spyOn(erpNextClient, 'get').mockRejectedValue(new Error('Not Found'));

      await expect(service.getRole('nonexistent')).rejects.toThrow('Role nonexistent not found');
    });
  });

  describe('createRole', () => {
    it('should create role successfully and publish event', async () => {
      const roleData = {
        name: 'New Role',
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
        name: 'New Role',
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

      jest.spyOn(erpNextClient, 'insert').mockResolvedValue({
        data: createdRole
      } as any);

      jest.spyOn(eventBus, 'publishRoleEvent').mockResolvedValue(undefined);

      const result = await service.createRole(roleData);

      expect(result.name).toBe('New Role');
      expect(result.disabled).toBe(false);
      expect(result.desk_access).toBe(true);
      expect(result.is_custom).toBe(true);
      expect(eventBus.publishRoleEvent).toHaveBeenCalledWith({
        type: 'role_created',
        payload: {
          role: expect.objectContaining({ name: 'New Role' }),
          timestamp: expect.any(String),
          triggered_by: 'system'
        }
      });
    });

    it('should handle duplicate role name error', async () => {
      const roleData = {
        name: 'Sales User', // Nombre existente
        disabled: false,
        desk_access: true,
        is_custom: true
      };

      const error = { response: { status: 409 } };
      jest.spyOn(erpNextClient, 'insert').mockRejectedValue(error);

      await expect(service.createRole(roleData)).rejects.toThrow('Role with this name already exists');
    });
  });

  describe('updateRole', () => {
    it('should update role successfully and publish event', async () => {
      const updateData = {
        disabled: true,
        two_factor_auth: true,
        search_bar: false
      };

      const updatedRole = {
        name: 'Existing Role',
        disabled: 1,
        desk_access: 1,
        is_custom: 1,
        search_bar: 0,
        notifications: 1,
        list_sidebar: 1,
        bulk_actions: 1,
        view_switcher: 1,
        form_sidebar: 1,
        two_factor_auth: 1,
        permissions: [],
        blocked_modules: [],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      jest.spyOn(erpNextClient, 'get').mockResolvedValue({
        data: { name: 'Existing Role' }
      } as any);

      jest.spyOn(erpNextClient, 'update').mockResolvedValue({
        data: updatedRole
      } as any);

      jest.spyOn(eventBus, 'publishRoleEvent').mockResolvedValue(undefined);

      const result = await service.updateRole('Existing Role', updateData);

      expect(result.disabled).toBe(true);
      expect(result.two_factor_auth).toBe(true);
      expect(result.search_bar).toBe(false);
      expect(eventBus.publishRoleEvent).toHaveBeenCalledWith({
        type: 'role_updated',
        payload: {
          role: expect.objectContaining({ disabled: true }),
          timestamp: expect.any(String),
          triggered_by: 'system'
        }
      });
    });
  });

  describe('deleteRole', () => {
    it('should delete role successfully and publish event', async () => {
      jest.spyOn(service, 'getUsersWithRole').mockResolvedValue([]); // Sin usuarios asignados
      jest.spyOn(erpNextClient, 'delete').mockResolvedValue(undefined);
      jest.spyOn(eventBus, 'publishRoleEvent').mockResolvedValue(undefined);

      await service.deleteRole('Test Role');

      expect(service.getUsersWithRole).toHaveBeenCalledWith('Test Role');
      expect(erpNextClient.delete).toHaveBeenCalledWith('Role', 'Test Role');
      expect(eventBus.publishRoleEvent).toHaveBeenCalledWith({
        type: 'role_deleted',
        payload: {
          role: expect.objectContaining({ name: 'Test Role' }),
          timestamp: expect.any(String),
          triggered_by: 'system'
        }
      });
    });

    it('should prevent deletion of system critical roles', async () => {
      const criticalRoles = ['Administrator', 'System Manager', 'All', 'Guest'];

      for (const role of criticalRoles) {
        await expect(service.deleteRole(role)).rejects.toThrow('Cannot delete system role');
      }
    });

    it('should prevent deletion of role with assigned users (VR-008)', async () => {
      jest.spyOn(service, 'getUsersWithRole').mockResolvedValue(['user1@frutossecos.local', 'user2@frutossecos.local']);

      await expect(service.deleteRole('Role With Users')).rejects.toThrow('VR-008: Cannot delete role with 2 assigned users. Reassign users first.');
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
        },
        {
          parent: 'Customer',
          role: 'Sales Manager',
          permlevel: 0,
          read: 1,
          write: 1,
          create: 1,
          delete: 1,
          submit: 0,
          cancel: 0,
          amend: 0,
          print: 1,
          email: 1,
          report: 1,
          import: 0,
          export: 0,
          share: 1,
          set_user_permissions: 0,
          if_owner: 0
        }
      ];

      jest.spyOn(erpNextClient, 'get').mockResolvedValue({
        data: mockPermissions
      } as any);

      const result = await service.getRolePermissions('Sales Manager');

      expect(result).toHaveLength(2);
      expect(result[0].parent).toBe('Sales Order');
      expect(result[0].read).toBe(true);
      expect(result[0].delete).toBe(false);
      expect(result[1].parent).toBe('Customer');
      expect(result[1].delete).toBe(true);
    });
  });

  describe('updateRolePermissions', () => {
    it('should update role permissions successfully and publish event', async () => {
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

      // Verificar que se llamó a remove y add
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

  describe('cloneRole', () => {
    it('should clone role successfully', async () => {
      const sourceRole = {
        name: 'Source Role',
        disabled: 0,
        desk_access: 1,
        is_custom: 1,
        permissions: [
          {
            parent: 'Sales Order',
            role: 'Source Role',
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
        ],
        blocked_modules: [],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      jest.spyOn(service, 'getRole').mockResolvedValue(sourceRole as any);
      jest.spyOn(service, 'getRolePermissions').mockResolvedValue(sourceRole.permissions as any);
      jest.spyOn(service, 'createRole').mockResolvedValue({
        ...sourceRole,
        name: 'Cloned Role',
        role_name: 'Cloned Role',
        is_custom: true
      } as any);
      jest.spyOn(service, 'updateRolePermissions').mockResolvedValue(undefined);

      const result = await service.cloneRole('Source Role', 'Cloned Role');

      expect(service.createRole).toHaveBeenCalledWith(expect.objectContaining({
        name: 'Cloned Role',
        role_name: 'Cloned Role',
        is_custom: true
      }));

      expect(service.updateRolePermissions).toHaveBeenCalledWith('Cloned Role', sourceRole.permissions);
    });
  });

  describe('getUsersWithRole', () => {
    it('should return users assigned to role', async () => {
      const mockUserRoles = [
        { parent: 'user1@frutossecos.local', role: 'Sales User' },
        { parent: 'user2@frutossecos.local', role: 'Sales User' }
      ];

      jest.spyOn(erpNextClient, 'get').mockResolvedValue({
        data: mockUserRoles
      } as any);

      const result = await service.getUsersWithRole('Sales User');

      expect(result).toEqual(['user1@frutossecos.local', 'user2@frutossecos.local']);
    });

    it('should return empty array for role with no users', async () => {
      jest.spyOn(erpNextClient, 'get').mockResolvedValue({
        data: []
      } as any);

      const result = await service.getUsersWithRole('Empty Role');

      expect(result).toEqual([]);
    });
  });

  // Tests de validaciones específicas
  describe('Validation Rules', () => {
    it('should validate VR-003: No asignación circular de roles', async () => {
      const updateData = { name: 'Same Role Name' };

      jest.spyOn(service, 'getRole').mockResolvedValue({ name: 'Existing Role' } as any);

      await expect(service.updateRole('Existing Role', updateData)).rejects.toThrow('VR-003: Cannot change role name');
    });
  });
});
