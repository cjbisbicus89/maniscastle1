import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { HttpModule } from '@nestjs/axios';
import { BulkOperationsService } from '../services/bulk-operations.service';
import { EventBusService } from '../../events/event-bus.service';
import { CacheService } from '../services/cache.service';
import { User, Role, BulkOperation, BulkOperationResult } from '../interfaces/user-interfaces';

/**
 * Bulk Operations Service Tests - Sprint 2 Testing
 * Verifier Agent Implementation
 * 
 * Tests completos para BulkOperationsService
 * Cobertura de operaciones masivas y validaciones
 */
describe('BulkOperationsService', () => {
  let service: BulkOperationsService;
  let eventBus: EventBusService;
  let cacheService: CacheService;
  let configService: ConfigService;

  const mockErpNextClient = {
    get: jest.fn(),
    insert: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    call: jest.fn(),
    count: jest.fn()
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [HttpModule],
      providers: [
        BulkOperationsService,
        EventBusService,
        CacheService,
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

    service = module.get<BulkOperationsService>(BulkOperationsService);
    eventBus = module.get<EventBusService>(EventBusService);
    cacheService = module.get<CacheService>(CacheService);
    configService = module.get<ConfigService>(ConfigService);

    // Mock ERPNext client
    (service as any).erpNextClient = mockErpNextClient;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('bulkCreateUsers', () => {
    it('should create users in bulk successfully', async () => {
      // Arrange
      const users = [
        {
          email: 'user1@frutossecos.local',
          first_name: 'User',
          last_name: 'One',
          user_type: 'System User',
          enabled: true,
          two_factor_auth: false
        },
        {
          email: 'user2@frutossecos.local',
          first_name: 'User',
          last_name: 'Two',
          user_type: 'System User',
          enabled: true,
          two_factor_auth: false
        }
      ];

      const createdUsers = users.map((user, index) => ({
        name: user.email,
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
        full_name: `${user.first_name} ${user.last_name}`,
        enabled: 1,
        user_type: user.user_type,
        two_factor_auth: 0,
        roles: [],
        user_emails: [],
        social_logins: [],
        user_permissions: [],
        block_modules: [],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00',
        docstatus: 0
      }));

      mockErpNextClient.get.mockResolvedValue({ data: [] }); // No duplicates
      mockErpNextClient.insert.mockResolvedValue({ data: createdUsers[0] });

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.bulkCreateUsers(users);

      // Assert
      expect(result.successful).toHaveLength(2);
      expect(result.failed).toHaveLength(0);
      expect(result.warnings).toHaveLength(0);
      expect(result.total).toBe(2);
      expect(result.successful[0].index).toBe(0);
      expect(result.successful[0].data.email).toBe('user1@frutossecos.local');
      expect(mockErpNextClient.insert).toHaveBeenCalledTimes(2);
      expect(eventBus.publishUserEvent).toHaveBeenCalledTimes(2);
      expect(cacheService.delete).toHaveBeenCalledWith('users:list');
    });

    it('should handle validation errors', async () => {
      // Arrange
      const users = [
        {
          first_name: 'User',
          last_name: 'One',
          // Missing email
        },
        {
          email: 'user2@frutossecos.local',
          // Missing first_name
        }
      ];

      // Act
      const result = await service.bulkCreateUsers(users);

      // Assert
      expect(result.successful).toHaveLength(0);
      expect(result.failed).toHaveLength(2);
      expect(result.failed[0].error).toBe('Email and first_name are required');
      expect(result.failed[1].error).toBe('Email and first_name are required');
      expect(mockErpNextClient.insert).not.toHaveBeenCalled();
    });

    it('should handle duplicate emails', async () => {
      // Arrange
      const users = [
        {
          email: 'duplicate@frutossecos.local',
          first_name: 'User',
          last_name: 'One',
          user_type: 'System User',
          enabled: true,
          two_factor_auth: false
        }
      ];

      mockErpNextClient.get.mockResolvedValue({ data: [{ name: 'duplicate@frutossecos.local' }] }); // Duplicate exists

      // Act
      const result = await service.bulkCreateUsers(users);

      // Assert
      expect(result.successful).toHaveLength(0);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].warning).toBe('User duplicate@frutossecos.local already exists');
      expect(mockErpNextClient.insert).not.toHaveBeenCalled();
    });

    it('should handle ERPNext errors gracefully', async () => {
      // Arrange
      const users = [
        {
          email: 'error@frutossecos.local',
          first_name: 'Error',
          last_name: 'User',
          user_type: 'System User',
          enabled: true,
          two_factor_auth: false
        }
      ];

      mockErpNextClient.get.mockResolvedValue({ data: [] }); // No duplicates
      mockErpNextClient.insert.mockRejectedValue(new Error('Database error'));

      // Act
      const result = await service.bulkCreateUsers(users);

      // Assert
      expect(result.successful).toHaveLength(0);
      expect(result.failed).toHaveLength(1);
      expect(result.failed[0].error).toBe('Database error');
    });
  });

  describe('bulkUpdateUsers', () => {
    it('should update users in bulk successfully', async () => {
      // Arrange
      const updates = [
        {
          email: 'user1@frutossecos.local',
          data: { first_name: 'Updated User', last_name: 'One' }
        },
        {
          email: 'user2@frutossecos.local',
          data: { enabled: false }
        }
      ];

      const existingUsers = updates.map((update, index) => ({
        name: update.email,
        email: update.email,
        first_name: `User ${index + 1}`,
        last_name: 'Test',
        full_name: `User ${index + 1} Test`,
        enabled: 1,
        user_type: 'System User',
        two_factor_auth: 0,
        roles: [],
        user_emails: [],
        social_logins: [],
        user_permissions: [],
        block_modules: [],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00',
        docstatus: 0
      }));

      const updatedUsers = updates.map((update, index) => ({
        ...existingUsers[index],
        ...update.data,
        full_name: `${update.data.first_name || `User ${index + 1}`} ${update.data.last_name || 'Test'}`,
        modified: '2024-01-01 00:00:01'
      }));

      mockErpNextClient.get
        .mockResolvedValueOnce({ data: existingUsers[0] }) // First user exists
        .mockResolvedValueOnce({ data: existingUsers[1] }); // Second user exists
      mockErpNextClient.update
        .mockResolvedValueOnce({ data: updatedUsers[0] })
        .mockResolvedValueOnce({ data: updatedUsers[1] });

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.bulkUpdateUsers(updates);

      // Assert
      expect(result.successful).toHaveLength(2);
      expect(result.failed).toHaveLength(0);
      expect(result.total).toBe(2);
      expect(result.successful[0].data.first_name).toBe('Updated User');
      expect(result.successful[1].data.enabled).toBe(false);
      expect(mockErpNextClient.update).toHaveBeenCalledTimes(2);
      expect(eventBus.publishUserEvent).toHaveBeenCalledTimes(2);
    });

    it('should handle non-existent users', async () => {
      // Arrange
      const updates = [
        {
          email: 'nonexistent@frutossecos.local',
          data: { first_name: 'Updated' }
        }
      ];

      mockErpNextClient.get.mockRejectedValue(new Error('User not found'));

      // Act
      const result = await service.bulkUpdateUsers(updates);

      // Assert
      expect(result.successful).toHaveLength(0);
      expect(result.failed).toHaveLength(1);
      expect(result.failed[0].error).toBe('User nonexistent@frutossecos.local not found');
    });
  });

  describe('bulkDeleteUsers', () => {
    it('should delete users in bulk successfully', async () => {
      // Arrange
      const emails = ['user1@frutossecos.local', 'user2@frutossecos.local'];

      const existingUsers = emails.map((email, index) => ({
        name: email,
        email: email,
        first_name: `User ${index + 1}`,
        last_name: 'Test',
        full_name: `User ${index + 1} Test`,
        enabled: 1,
        user_type: 'System User',
        two_factor_auth: 0,
        roles: [],
        user_emails: [],
        social_logins: [],
        user_permissions: [],
        block_modules: [],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00',
        docstatus: 0
      }));

      mockErpNextClient.get
        .mockResolvedValueOnce({ data: existingUsers[0] }) // First user exists
        .mockResolvedValueOnce({ data: existingUsers[1] }); // Second user exists
      mockErpNextClient.delete.mockResolvedValue(undefined);

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.bulkDeleteUsers(emails);

      // Assert
      expect(result.successful).toHaveLength(2);
      expect(result.failed).toHaveLength(0);
      expect(result.total).toBe(2);
      expect(result.successful[0].data).toBe('user1@frutossecos.local');
      expect(result.successful[1].data).toBe('user2@frutossecos.local');
      expect(mockErpNextClient.delete).toHaveBeenCalledTimes(2);
      expect(eventBus.publishUserEvent).toHaveBeenCalledTimes(2);
    });

    it('should not delete critical users', async () => {
      // Arrange
      const emails = ['administrator', 'admin'];

      mockErpNextClient.get
        .mockResolvedValueOnce({ data: { name: 'administrator' } }) // First user is critical
        .mockResolvedValueOnce({ data: { name: 'admin' } }); // Second user is critical

      // Act
      const result = await service.bulkDeleteUsers(emails);

      // Assert
      expect(result.successful).toHaveLength(0);
      expect(result.warnings).toHaveLength(2);
      expect(result.warnings[0].warning).toBe('Cannot delete critical user administrator');
      expect(result.warnings[1].warning).toBe('Cannot delete critical user admin');
      expect(mockErpNextClient.delete).not.toHaveBeenCalled();
    });

    it('should handle non-existent users', async () => {
      // Arrange
      const emails = ['nonexistent@frutossecos.local'];

      mockErpNextClient.get.mockRejectedValue(new Error('User not found'));

      // Act
      const result = await service.bulkDeleteUsers(emails);

      // Assert
      expect(result.successful).toHaveLength(0);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].warning).toBe('User nonexistent@frutossecos.local not found');
    });
  });

  describe('bulkToggleUserStatus', () => {
    it('should toggle user status in bulk successfully', async () => {
      // Arrange
      const emails = ['user1@frutossecos.local', 'user2@frutossecos.local'];
      const enabled = true;

      const existingUsers = emails.map((email, index) => ({
        name: email,
        email: email,
        first_name: `User ${index + 1}`,
        last_name: 'Test',
        full_name: `User ${index + 1} Test`,
        enabled: 0, // Currently disabled
        user_type: 'System User',
        two_factor_auth: 0,
        roles: [],
        user_emails: [],
        social_logins: [],
        user_permissions: [],
        block_modules: [],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00',
        docstatus: 0
      }));

      const updatedUsers = existingUsers.map(user => ({
        ...user,
        enabled: 1,
        modified: '2024-01-01 00:00:01'
      }));

      mockErpNextClient.get
        .mockResolvedValueOnce({ data: existingUsers[0] }) // First user exists
        .mockResolvedValueOnce({ data: existingUsers[1] }); // Second user exists
      mockErpNextClient.update
        .mockResolvedValueOnce({ data: updatedUsers[0] })
        .mockResolvedValueOnce({ data: updatedUsers[1] });

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.bulkToggleUserStatus(emails, enabled);

      // Assert
      expect(result.successful).toHaveLength(2);
      expect(result.failed).toHaveLength(0);
      expect(result.total).toBe(2);
      expect(result.successful[0].data.enabled).toBe(true);
      expect(result.successful[1].data.enabled).toBe(true);
      expect(mockErpNextClient.update).toHaveBeenCalledTimes(2);
      expect(eventBus.publishUserEvent).toHaveBeenCalledTimes(2);
    });

    it('should handle non-existent users', async () => {
      // Arrange
      const emails = ['nonexistent@frutossecos.local'];

      mockErpNextClient.get.mockRejectedValue(new Error('User not found'));

      // Act
      const result = await service.bulkToggleUserStatus(emails, true);

      // Assert
      expect(result.successful).toHaveLength(0);
      expect(result.failed).toHaveLength(1);
      expect(result.failed[0].error).toBe('User nonexistent@frutossecos.local not found');
    });
  });

  describe('bulkAssignRoles', () => {
    it('should assign roles to users in bulk successfully', async () => {
      // Arrange
      const assignments = [
        {
          email: 'user1@frutossecos.local',
          roles: ['Sales User', 'Sales Manager']
        },
        {
          email: 'user2@frutossecos.local',
          roles: ['Accounts User']
        }
      ];

      const existingUsers = assignments.map((assignment, index) => ({
        name: assignment.email,
        email: assignment.email,
        first_name: `User ${index + 1}`,
        last_name: 'Test',
        full_name: `User ${index + 1} Test`,
        enabled: 1,
        user_type: 'System User',
        two_factor_auth: 0,
        roles: [],
        user_emails: [],
        social_logins: [],
        user_permissions: [],
        block_modules: [],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00',
        docstatus: 0
      }));

      const updatedUsers = existingUsers.map(user => ({
        ...user,
        modified: '2024-01-01 00:00:01'
      }));

      mockErpNextClient.get
        .mockResolvedValueOnce({ data: existingUsers[0] }) // First user exists
        .mockResolvedValueOnce({ data: existingUsers[1] }) // Second user exists
        .mockResolvedValue({ data: [] }) // No existing roles for first user
        .mockResolvedValue({ data: [] }); // No existing roles for second user
      mockErpNextClient.update.mockResolvedValue({ data: updatedUsers[0] });
      mockErpNextClient.insert.mockResolvedValue(undefined);

      jest.spyOn(eventBus, 'publishRoleEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.bulkAssignRoles(assignments);

      // Assert
      expect(result.successful).toHaveLength(2);
      expect(result.failed).toHaveLength(0);
      expect(result.total).toBe(2);
      expect(mockErpNextClient.insert).toHaveBeenCalledTimes(5); // 3 roles for first user, 1 for second
      expect(eventBus.publishRoleEvent).toHaveBeenCalledTimes(2);
    });

    it('should handle non-existent users', async () => {
      // Arrange
      const assignments = [
        {
          email: 'nonexistent@frutossecos.local',
          roles: ['Sales User']
        }
      ];

      mockErpNextClient.get.mockRejectedValue(new Error('User not found'));

      // Act
      const result = await service.bulkAssignRoles(assignments);

      // Assert
      expect(result.successful).toHaveLength(0);
      expect(result.failed).toHaveLength(1);
      expect(result.failed[0].error).toBe('User nonexistent@frutossecos.local not found');
    });
  });

  describe('bulkCreateRoles', () => {
    it('should create roles in bulk successfully', async () => {
      // Arrange
      const roles = [
        {
          name: 'Test Role 1',
          disabled: false,
          desk_access: true,
          is_custom: true
        },
        {
          name: 'Test Role 2',
          disabled: false,
          desk_access: true,
          is_custom: true
        }
      ];

      const createdRoles = roles.map((role, index) => ({
        name: role.name,
        disabled: 0,
        desk_access: 1,
        is_custom: 1,
        restrict_to_domain: '',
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
      }));

      mockErpNextClient.get.mockResolvedValue({ data: [] }); // No duplicates
      mockErpNextClient.insert.mockResolvedValue({ data: createdRoles[0] });

      jest.spyOn(eventBus, 'publishRoleEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.bulkCreateRoles(roles);

      // Assert
      expect(result.successful).toHaveLength(2);
      expect(result.failed).toHaveLength(0);
      expect(result.total).toBe(2);
      expect(result.successful[0].data.name).toBe('Test Role 1');
      expect(result.successful[1].data.name).toBe('Test Role 2');
      expect(mockErpNextClient.insert).toHaveBeenCalledTimes(2);
      expect(eventBus.publishRoleEvent).toHaveBeenCalledTimes(2);
    });

    it('should handle validation errors', async () => {
      // Arrange
      const roles = [
        {
          // Missing name
          disabled: false,
          desk_access: true,
          is_custom: true
        }
      ];

      // Act
      const result = await service.bulkCreateRoles(roles);

      // Assert
      expect(result.successful).toHaveLength(0);
      expect(result.failed).toHaveLength(1);
      expect(result.failed[0].error).toBe('Role name is required');
      expect(mockErpNextClient.insert).not.toHaveBeenCalled();
    });

    it('should handle duplicate roles', async () => {
      // Arrange
      const roles = [
        {
          name: 'duplicate',
          disabled: false,
          desk_access: true,
          is_custom: true
        }
      ];

      mockErpNextClient.get.mockResolvedValue({ data: [{ name: 'duplicate' }] }); // Duplicate exists

      // Act
      const result = await service.bulkCreateRoles(roles);

      // Assert
      expect(result.successful).toHaveLength(0);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].warning).toBe('Role duplicate already exists');
      expect(mockErpNextClient.insert).not.toHaveBeenCalled();
    });
  });

  describe('bulkDeleteRoles', () => {
    it('should delete roles in bulk successfully', async () => {
      // Arrange
      const roleNames = ['Test Role 1', 'Test Role 2'];

      const existingRoles = roleNames.map((name, index) => ({
        name: name,
        disabled: 0,
        desk_access: 1,
        is_custom: 1,
        restrict_to_domain: '',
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
      }));

      mockErpNextClient.get
        .mockResolvedValueOnce({ data: existingRoles[0] }) // First role exists
        .mockResolvedValueOnce({ data: existingRoles[1] }) // Second role exists
        .mockResolvedValueOnce({ data: [] }) // No users assigned to first role
        .mockResolvedValueOnce({ data: [] }); // No users assigned to second role
      mockErpNextClient.delete.mockResolvedValue(undefined);

      jest.spyOn(eventBus, 'publishRoleEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.bulkDeleteRoles(roleNames);

      // Assert
      expect(result.successful).toHaveLength(2);
      expect(result.failed).toHaveLength(0);
      expect(result.total).toBe(2);
      expect(result.successful[0].data).toBe('Test Role 1');
      expect(result.successful[1].data).toBe('Test Role 2');
      expect(mockErpNextClient.delete).toHaveBeenCalledTimes(2);
      expect(eventBus.publishRoleEvent).toHaveBeenCalledTimes(2);
    });

    it('should not delete critical roles', async () => {
      // Arrange
      const roleNames = ['Administrator', 'System Manager'];

      mockErpNextClient.get
        .mockResolvedValueOnce({ data: { name: 'Administrator' } }) // First role is critical
        .mockResolvedValueOnce({ data: { name: 'System Manager' } }); // Second role is critical

      // Act
      const result = await service.bulkDeleteRoles(roleNames);

      // Assert
      expect(result.successful).toHaveLength(0);
      expect(result.warnings).toHaveLength(2);
      expect(result.warnings[0].warning).toBe('Cannot delete critical role Administrator');
      expect(result.warnings[1].warning).toBe('Cannot delete critical role System Manager');
      expect(mockErpNextClient.delete).not.toHaveBeenCalled();
    });

    it('should not delete roles with assigned users', async () => {
      // Arrange
      const roleNames = ['Test Role'];

      const existingRole = {
        name: 'Test Role',
        disabled: 0,
        desk_access: 1,
        is_custom: 1,
        restrict_to_domain: '',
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

      mockErpNextClient.get
        .mockResolvedValueOnce({ data: existingRole }) // Role exists
        .mockResolvedValueOnce({ data: [{ parent: 'user1@frutossecos.local' }] }); // User assigned

      // Act
      const result = await service.bulkDeleteRoles(roleNames);

      // Assert
      expect(result.successful).toHaveLength(0);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].warning).toBe('Cannot delete role Test Role. It has 1 users assigned');
      expect(mockErpNextClient.delete).not.toHaveBeenCalled();
    });
  });

  describe('bulkUpdateRolePermissions', () => {
    it('should update role permissions in bulk successfully', async () => {
      // Arrange
      const updates = [
        {
          roleName: 'Test Role 1',
          permissions: [
            {
              parent: 'Customer',
              role: 'Test Role 1',
              permlevel: 0,
              read: true,
              write: true,
              create: false,
              delete: false,
              submit: false,
              cancel: false,
              amend: false,
              print: true,
              email: false,
              report: true,
              import: false,
              export: false,
              share: false,
              set_user_permissions: false,
              if_owner: false
            }
          ]
        },
        {
          roleName: 'Test Role 2',
          permissions: [
            {
              parent: 'Sales Order',
              role: 'Test Role 2',
              permlevel: 0,
              read: true,
              write: false,
              create: false,
              delete: false,
              submit: false,
              cancel: false,
              amend: false,
              print: true,
              email: false,
              report: true,
              import: false,
              export: false,
              share: false,
              set_user_permissions: false,
              if_owner: false
            }
          ]
        }
      ];

      const existingRoles = updates.map((update, index) => ({
        name: update.roleName,
        disabled: 0,
        desk_access: 1,
        is_custom: 1,
        restrict_to_domain: '',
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
      }));

      const updatedRoles = existingRoles.map(role => ({
        ...role,
        modified: '2024-01-01 00:00:01'
      }));

      mockErpNextClient.get
        .mockResolvedValueOnce({ data: existingRoles[0] }) // First role exists
        .mockResolvedValueOnce({ data: existingRoles[1] }); // Second role exists
      mockErpNextClient.update
        .mockResolvedValueOnce({ data: updatedRoles[0] })
        .mockResolvedValueOnce({ data: updatedRoles[1] });

      jest.spyOn(eventBus, 'publishPermissionEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.bulkUpdateRolePermissions(updates);

      // Assert
      expect(result.successful).toHaveLength(2);
      expect(result.failed).toHaveLength(0);
      expect(result.total).toBe(2);
      expect(result.successful[0].data.name).toBe('Test Role 1');
      expect(result.successful[1].data.name).toBe('Test Role 2');
      expect(mockErpNextClient.update).toHaveBeenCalledTimes(2);
      expect(eventBus.publishPermissionEvent).toHaveBeenCalledTimes(2);
    });

    it('should handle non-existent roles', async () => {
      // Arrange
      const updates = [
        {
          roleName: 'Nonexistent Role',
          permissions: []
        }
      ];

      mockErpNextClient.get.mockRejectedValue(new Error('Role not found'));

      // Act
      const result = await service.bulkUpdateRolePermissions(updates);

      // Assert
      expect(result.successful).toHaveLength(0);
      expect(result.failed).toHaveLength(1);
      expect(result.failed[0].error).toBe('Role Nonexistent Role not found');
    });
  });

  describe('validateBulkUserData', () => {
    it('should validate user data correctly', async () => {
      // Arrange
      const users = [
        {
          email: 'valid@frutossecos.local',
          first_name: 'Valid',
          last_name: 'User',
          user_type: 'System User',
          enabled: true,
          two_factor_auth: false
        },
        {
          email: 'invalid-email', // Invalid email
          first_name: 'Invalid',
          last_name: 'User',
          user_type: 'System User',
          enabled: true,
          two_factor_auth: false
        },
        {
          // Missing required fields
          last_name: 'Missing Fields',
          user_type: 'System User',
          enabled: true,
          two_factor_auth: false
        }
      ];

      // Act
      const result = await service.validateBulkUserData(users);

      // Assert
      expect(result.valid).toHaveLength(1);
      expect(result.invalid).toHaveLength(2);
      expect(result.invalid[0].index).toBe(1);
      expect(result.invalid[0].errors).toContain('Invalid email format');
      expect(result.invalid[1].index).toBe(2);
      expect(result.invalid[1].errors).toContain('Email is required');
      expect(result.invalid[1].errors).toContain('First name is required');
    });

    it('should handle empty user data', async () => {
      // Arrange
      const users = [];

      // Act
      const result = await service.validateBulkUserData(users);

      // Assert
      expect(result.valid).toHaveLength(0);
      expect(result.invalid).toHaveLength(0);
    });
  });

  describe('previewBulkOperation', () => {
    it('should preview user bulk operation correctly', async () => {
      // Arrange
      const data = [
        {
          email: 'user1@frutossecos.local',
          first_name: 'User',
          last_name: 'One',
          user_type: 'System User',
          enabled: true,
          two_factor_auth: false
        },
        {
          email: 'user2@frutossecos.local',
          first_name: 'User',
          last_name: 'Two',
          user_type: 'System User',
          enabled: true,
          two_factor_auth: false
        }
      ];

      mockErpNextClient.get.mockResolvedValue({ data: [] }); // No duplicates
      mockErpNextClient.get.mockResolvedValue({ data: [] }); // No duplicates for second user

      // Act
      const result = await service.previewBulkOperation('bulk_create_users', data);

      // Assert
      expect(result.preview).toHaveLength(2);
      expect(result.summary.total).toBe(2);
      expect(result.summary.estimatedTime).toBe(4); // 2 seconds per user
      expect(result.summary.risks).toHaveLength(0);
    });

    it('should detect duplicates in preview', async () => {
      // Arrange
      const data = [
        {
          email: 'duplicate@frutossecos.local',
          first_name: 'User',
          last_name: 'One',
          user_type: 'System User',
          enabled: true,
          two_factor_auth: false
        },
        {
          email: 'duplicate@frutossecos.local', // Same email
          first_name: 'User',
          last_name: 'Two',
          user_type: 'System User',
          enabled: true,
          two_factor_auth: false
        }
      ];

      mockErpNextClient.get.mockResolvedValue({ data: [] }); // No duplicates in system
      mockErpNextClient.get.mockResolvedValue({ data: [] }); // No duplicates for second user

      // Act
      const result = await service.previewBulkOperation('bulk_create_users', data);

      // Assert
      expect(result.summary.risks).toContain('Duplicate emails found: duplicate@frutossecos.local');
      expect(result.summary.estimatedTime).toBe(4);
    });

    it('should handle unknown operation type', async () => {
      // Arrange
      const data = [];

      // Act & Assert
      await expect(service.previewBulkOperation('unknown_operation', data)).rejects.toThrow('Unknown bulk operation type: unknown_operation');
    });
  });

  describe('getBulkOperationStatus', () => {
    it('should return operation status', async () => {
      // Arrange
      const operationId = 'test-operation-123';

      // Act
      const result = await service.getBulkOperationStatus(operationId);

      // Assert
      expect(result.operation.type).toBe('bulk_create_users');
      expect(result.operation.total).toBe(100);
      expect(result.status).toBe('running');
      expect(result.progress).toBe(45);
      expect(result.estimatedTimeRemaining).toBe(55);
    });
  });
});
