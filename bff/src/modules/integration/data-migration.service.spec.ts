import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { HttpModule } from '@nestjs/axios';
import { DataMigrationService } from '../data-migration.service';
import { EventBusService } from '../../events/event-bus.service';
import { CacheService } from '../services/cache.service';

/**
 * Data Migration Service Tests - Sprint 2 Testing
 * Verifier Agent Implementation
 * 
 * Tests completos para Data Migration Service
 * Cobertura de import/export y migración de datos
 */
describe('DataMigrationService', () => {
  let service: DataMigrationService;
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
        DataMigrationService,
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

    service = module.get<DataMigrationService>(DataMigrationService);
    eventBus = module.get<EventBusService>(EventBusService);
    cacheService = module.get<CacheService>(CacheService);
    configService = module.get<ConfigService>(ConfigService);

    // Mock ERPNext client
    (service as any).erpNextClient = mockErpNextClient;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('importUsersFromExternalSystem', () => {
    it('should import users successfully', async () => {
      // Arrange
      const userData = [
        {
          external_id: 'user1',
          email: 'user1@frutossecos.local',
          first_name: 'John',
          last_name: 'Doe',
          user_type: 'System User',
          enabled: true,
          two_factor_auth: false,
          roles: ['Sales User'],
          custom_fields: { phone: '555-1234' }
        },
        {
          external_id: 'user2',
          email: 'user2@frutossecos.local',
          first_name: 'Jane',
          last_name: 'Smith',
          user_type: 'System User',
          enabled: true,
          two_factor_auth: true,
          roles: ['Accounts User'],
          custom_fields: { mobile_no: '555-5678' }
        }
      ];

      const options = {
        skipDuplicates: false,
        updateExisting: false,
        sendWelcomeEmail: true
      };

      const createdUsers = userData.map((user, index) => ({
        name: user.email,
        email: user.email,
        first_name: user.first_name,
        last_name: user.last_name,
        full_name: `${user.first_name} ${user.last_name}`,
        enabled: user.enabled ? 1 : 0,
        user_type: user.user_type,
        two_factor_auth: user.two_factor_auth ? 1 : 0,
        roles: [],
        user_emails: [],
        social_logins: [],
        user_permissions: [],
        block_modules: [],
        phone: user.custom_fields.phone || '',
        mobile_no: user.custom_fields.mobile_no || '',
        gender: '',
        birth_date: '',
        bio: '',
        location: '',
        simultaneous_sessions: 1,
        restrict_ip: '',
        login_after: '',
        login_before: '',
        bypass_restrict_ip_check_if_2fa: 0,
        role_profile_name: '',
        module_profile: '',
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00',
        docstatus: 0
      }));

      mockErpNextClient.get.mockResolvedValue({ data: [] }); // No duplicates
      mockErpNextClient.insert.mockResolvedValue({ data: createdUsers[0] });

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.importUsersFromExternalSystem('TestSystem', userData, options);

      // Assert
      expect(result.successful).toHaveLength(2);
      expect(result.failed).toHaveLength(0);
      expect(result.warnings).toHaveLength(0);
      expect(result.total).toBe(2);
      expect(result.successful[0].index).toBe(0);
      expect(result.successful[0].data.email).toBe('user1@frutossecos.local');
      expect(result.successful[1].index).toBe(1);
      expect(result.successful[1].data.email).toBe('user2@frutossecos.local');
      expect(mockErpNextClient.insert).toHaveBeenCalledTimes(2);
      expect(eventBus.publishUserEvent).toHaveBeenCalledTimes(2);
      expect(cacheService.delete).toHaveBeenCalledWith('users:list');
    });

    it('should skip duplicates when option is enabled', async () => {
      // Arrange
      const userData = [
        {
          external_id: 'user1',
          email: 'duplicate@frutossecos.local',
          first_name: 'John',
          last_name: 'Doe',
          user_type: 'System User',
          enabled: true,
          two_factor_auth: false,
          roles: ['Sales User'],
          custom_fields: {}
        }
      ];

      const options = {
        skipDuplicates: true,
        updateExisting: false,
        sendWelcomeEmail: false
      };

      mockErpNextClient.get.mockResolvedValue({ data: [{ name: 'duplicate@frutossecos.local' }] }); // Duplicate exists

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.importUsersFromExternalSystem('TestSystem', userData, options);

      // Assert
      expect(result.successful).toHaveLength(0);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].warning).toBe('User duplicate@frutossecos.local already exists, skipped');
      expect(mockErpNextClient.insert).not.toHaveBeenCalled();
    });

    it('should update existing users when option is enabled', async () => {
      // Arrange
      const userData = [
        {
          external_id: 'user1',
          email: 'existing@frutossecos.local',
          first_name: 'Updated',
          last_name: 'Name',
          user_type: 'System User',
          enabled: true,
          two_factor_auth: false,
          roles: ['Sales User'],
          custom_fields: {}
        }
      ];

      const options = {
        skipDuplicates: false,
        updateExisting: true,
        sendWelcomeEmail: false
      };

      const existingUser = {
        name: 'existing@frutossecos.local',
        email: 'existing@frutossecos.local',
        first_name: 'Old',
        last_name: 'Name',
        full_name: 'Old Name',
        enabled: 1,
        user_type: 'System User',
        two_factor_auth: 0,
        roles: [],
        user_emails: [],
        social_logins: [],
        user_permissions: [],
        block_modules: [],
        phone: '',
        mobile_no: '',
        gender: '',
        birth_date: '',
        bio: '',
        location: '',
        simultaneous_sessions: 1,
        restrict_ip: '',
        login_after: '',
        login_before: '',
        bypass_restrict_ip_check_if_2fa: 0,
        role_profile_name: '',
        module_profile: '',
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00',
        docstatus: 0
      };

      const updatedUser = {
        ...existingUser,
        first_name: 'Updated',
        last_name: 'Name',
        full_name: 'Updated Name',
        modified: '2024-01-01 00:00:01'
      };

      mockErpNextClient.get.mockResolvedValue({ data: existingUser }); // User exists
      mockErpNextClient.update.mockResolvedValue({ data: updatedUser });

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.importUsersFromExternalSystem('TestSystem', userData, options);

      // Assert
      expect(result.successful).toHaveLength(1);
      expect(result.successful[0].action).toBe('updated');
      expect(result.successful[0].data.first_name).toBe('Updated');
      expect(mockErpNextClient.update).toHaveBeenCalledWith('User', 'existing@frutossecos.local', expect.objectContaining({
        first_name: 'Updated',
        last_name: 'Name'
      }));
    });

    it('should handle validation errors', async () => {
      // Arrange
      const userData = [
        {
          external_id: 'user1',
          // Missing required fields
          user_type: 'System User',
          enabled: true,
          two_factor_auth: false,
          roles: ['Sales User'],
          custom_fields: {}
        }
      ];

      const options = {
        skipDuplicates: false,
        updateExisting: false,
        sendWelcomeEmail: false
      };

      // Act
      const result = await service.importUsersFromExternalSystem('TestSystem', userData, options);

      // Assert
      expect(result.successful).toHaveLength(0);
      expect(result.failed).toHaveLength(1);
      expect(result.failed[0].index).toBe(0);
      expect(result.failed[0].error).toBe('Email and first_name are required');
      expect(mockErpNextClient.insert).not.toHaveBeenCalled();
    });

    it('should handle ERPNext errors gracefully', async () => {
      // Arrange
      const userData = [
        {
          external_id: 'user1',
          email: 'user1@frutossecos.local',
          first_name: 'John',
          last_name: 'Doe',
          user_type: 'System User',
          enabled: true,
          two_factor_auth: false,
          roles: ['Sales User'],
          custom_fields: {}
        }
      ];

      const options = {
        skipDuplicates: false,
        updateExisting: false,
        sendWelcomeEmail: false
      };

      mockErpNextClient.get.mockResolvedValue({ data: [] }); // No duplicates
      mockErpNextClient.insert.mockRejectedValue(new Error('Database error'));

      // Act
      const result = await service.importUsersFromExternalSystem('TestSystem', userData, options);

      // Assert
      expect(result.successful).toHaveLength(0);
      expect(result.failed).toHaveLength(1);
      expect(result.failed[0].error).toBe('Database error');
    });

    it('should send welcome emails when option is enabled', async () => {
      // Arrange
      const userData = [
        {
          external_id: 'user1',
          email: 'newuser@frutossecos.local',
          first_name: 'New',
          last_name: 'User',
          user_type: 'System User',
          enabled: true,
          two_factor_auth: false,
          roles: ['Sales User'],
          custom_fields: {}
        }
      ];

      const options = {
        skipDuplicates: false,
        updateExisting: false,
        sendWelcomeEmail: true
      };

      const createdUser = {
        name: 'newuser@frutossecos.local',
        email: 'newuser@frutossecos.local',
        first_name: 'New',
        last_name: 'User',
        full_name: 'New User',
        enabled: 1,
        user_type: 'System User',
        two_factor_auth: 0,
        roles: [],
        user_emails: [],
        social_logins: [],
        user_permissions: [],
        block_modules: [],
        phone: '',
        mobile_no: '',
        gender: '',
        birth_date: '',
        bio: '',
        location: '',
        simultaneous_sessions: 1,
        restrict_ip: '',
        login_after: '',
        login_before: '',
        bypass_restrict_ip_check_if_2fa: 0,
        role_profile_name: '',
        module_profile: '',
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00',
        docstatus: 0
      };

      mockErpNextClient.get.mockResolvedValue({ data: [] }); // No duplicates
      mockErpNextClient.insert.mockResolvedValue({ data: createdUser });

      jest.spyOn(service as any, 'sendWelcomeEmail').mockResolvedValue(undefined);
      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.importUsersFromExternalSystem('TestSystem', userData, options);

      // Assert
      expect(result.successful).toHaveLength(1);
      expect(result.successful[0].action).toBe('created');
      expect(service['sendWelcomeEmail']).toHaveBeenCalledWith('newuser@frutossecos.local');
    });
  });

  describe('importRolesFromExternalSystem', () => {
    it('should import roles successfully', async () => {
      // Arrange
      const roleData = [
        {
          external_id: 'role1',
          name: 'Test Role 1',
          disabled: false,
          desk_access: true,
          is_custom: true,
          permissions: [
            {
              doctype: 'Customer',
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
          ],
          custom_fields: {}
        },
        {
          external_id: 'role2',
          name: 'Test Role 2',
          disabled: false,
          desk_access: true,
          is_custom: true,
          permissions: [],
          custom_fields: { restrict_to_domain: 'example.com' }
        }
      ];

      const options = {
        skipDuplicates: false,
        updateExisting: false,
        importPermissions: true
      };

      const createdRoles = roleData.map((role, index) => ({
        name: role.name,
        disabled: role.disabled ? 1 : 0,
        desk_access: role.desk_access ? 1 : 0,
        is_custom: role.is_custom ? 1 : 0,
        restrict_to_domain: role.custom_fields.restrict_to_domain || '',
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
      const result = await service.importRolesFromExternalSystem('TestSystem', roleData, options);

      // Assert
      expect(result.successful).toHaveLength(2);
      expect(result.failed).toHaveLength(0);
      expect(result.warnings).toHaveLength(0);
      expect(result.total).toBe(2);
      expect(result.successful[0].data.name).toBe('Test Role 1');
      expect(result.successful[1].data.name).toBe('Test Role 2');
      expect(mockErpNextClient.insert).toHaveBeenCalledTimes(2);
      expect(eventBus.publishRoleEvent).toHaveBeenCalledTimes(2);
      expect(cacheService.delete).toHaveBeenCalledWith('roles:list');
    });

    it('should skip duplicates when option is enabled', async () => {
      // Arrange
      const roleData = [
        {
          external_id: 'role1',
          name: 'duplicate',
          disabled: false,
          desk_access: true,
          is_custom: true,
          permissions: [],
          custom_fields: {}
        }
      ];

      const options = {
        skipDuplicates: true,
        updateExisting: false,
        importPermissions: true
      };

      mockErpNextClient.get.mockResolvedValue({ data: [{ name: 'duplicate' }] }); // Duplicate exists

      jest.spyOn(eventBus, 'publishRoleEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.importRolesFromExternalSystem('TestSystem', roleData, options);

      // Assert
      expect(result.successful).toHaveLength(0);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].warning).toBe('Role duplicate already exists, skipped');
      expect(mockErpNextClient.insert).not.toHaveBeenCalled();
    });

    it('should handle validation errors', async () => {
      // Arrange
      const roleData = [
        {
          external_id: 'role1',
          // Missing required field
          disabled: false,
          desk_access: true,
          is_custom: true,
          permissions: [],
          custom_fields: {}
        }
      ];

      const options = {
        skipDuplicates: false,
        updateExisting: false,
        importPermissions: true
      };

      // Act
      const result = await service.importRolesFromExternalSystem('TestSystem', roleData, options);

      // Assert
      expect(result.successful).toHaveLength(0);
      expect(result.failed).toHaveLength(1);
      expect(result.failed[0].error).toBe('Role name is required');
      expect(mockErpNextClient.insert).not.toHaveBeenCalled();
    });

    it('should handle ERPNext errors gracefully', async () => {
      // Arrange
      const roleData = [
        {
          external_id: 'role1',
          name: 'Test Role',
          disabled: false,
          desk_access: true,
          is_custom: true,
          permissions: [],
          custom_fields: {}
        }
      ];

      const options = {
        skipDuplicates: false,
        updateExisting: false,
        importPermissions: true
      };

      mockErpNextClient.get.mockResolvedValue({ data: [] }); // No duplicates
      mockErpNextClient.insert.mockRejectedValue(new Error('Database error'));

      // Act
      const result = await service.importRolesFromExternalSystem('TestSystem', roleData, options);

      // Assert
      expect(result.successful).toHaveLength(0);
      expect(result.failed).toHaveLength(1);
      expect(result.failed[0].error).toBe('Database error');
    });
  });

  describe('exportUsersForExternalSystem', () => {
    it('should export users to CSV successfully', async () => {
      // Arrange
      const mockUsers = [
        {
          name: 'user1@frutossecos.local',
          email: 'user1@frutossecos.local',
          first_name: 'John',
          last_name: 'Doe',
          full_name: 'John Doe',
          enabled: true,
          user_type: 'System User',
          two_factor_auth: false,
          roles: [{ role: 'Sales User' }],
          user_emails: [],
          social_logins: [],
          user_permissions: [],
          block_modules: [],
          phone: '555-1234',
          mobile_no: '',
          gender: 'Male',
          birth_date: '1990-01-01',
          bio: '',
          location: '',
          simultaneous_sessions: 1,
          restrict_ip: '',
          login_after: '',
          login_before: '',
          bypass_restrict_ip_check_if_2fa: false,
          role_profile_name: '',
          module_profile: '',
          creation: '2024-01-01 00:00:00',
          modified: '2024-01-01 00:00:00',
          docstatus: 0
        },
        {
          name: 'user2@frutossecos.local',
          email: 'user2@frutossecos.local',
          first_name: 'Jane',
          last_name: 'Smith',
          full_name: 'Jane Smith',
          enabled: false,
          user_type: 'Website User',
          two_factor_auth: true,
          roles: [{ role: 'Accounts User' }],
          user_emails: [],
          social_logins: [],
          user_permissions: [],
          block_modules: [],
          phone: '',
          mobile_no: '555-5678',
          gender: 'Female',
          birth_date: '1985-05-15',
          bio: '',
          location: '',
          simultaneous_sessions: 1,
          restrict_ip: '',
          login_after: '',
          login_before: '',
          bypass_restrict_ip_check_if_2fa: false,
          role_profile_name: '',
          module_profile: '',
          creation: '2024-01-01 00:00:00',
          modified: '2024-01-01 00:00:00',
          docstatus: 0
        }
      ];

      mockErpNextClient.get.mockResolvedValue({ data: mockUsers });

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);

      // Act
      const result = await service.exportUsersForExternalSystem('csv');

      // Assert
      expect(result.success).toBe(true);
      expect(result.data).toBeInstanceOf(Buffer);
      expect(result.filename).toMatch(/^users_export_\d{4}-\d{2}-\d{2}\.csv$/);
      expect(result.mimeType).toBe('text/csv');
      expect(result.size).toBeGreaterThan(0);
      expect(mockErpNextClient.get).toHaveBeenCalledWith('User', {
        fields: [
          'email', 'first_name', 'last_name', 'full_name', 'enabled',
          'user_type', 'two_factor_auth', 'phone', 'mobile_no',
          'gender', 'birth_date', 'creation', 'modified'
        ],
        order_by: 'email asc'
      });
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'users_exported',
        payload: expect.objectContaining({
          export_info: expect.objectContaining({
            format: 'csv',
            count: 2
          })
        })
      });
    });

    it('should export users to Excel successfully', async () => {
      // Arrange
      const mockUsers = [
        {
          name: 'user1@frutossecos.local',
          email: 'user1@frutossecos.local',
          first_name: 'John',
          last_name: 'Doe',
          full_name: 'John Doe',
          enabled: true,
          user_type: 'System User',
          two_factor_auth: false,
          roles: [],
          user_emails: [],
          social_logins: [],
          user_permissions: [],
          block_modules: [],
          phone: '',
          mobile_no: '',
          gender: '',
          birth_date: '',
          bio: '',
          location: '',
          simultaneous_sessions: 1,
          restrict_ip: '',
          login_after: '',
          login_before: '',
          bypass_restrict_ip_check_if_2fa: false,
          role_profile_name: '',
          module_profile: '',
          creation: '2024-01-01 00:00:00',
          modified: '2024-01-01 00:00:00',
          docstatus: 0
        }
      ];

      mockErpNextClient.get.mockResolvedValue({ data: mockUsers });

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);

      // Act
      const result = await service.exportUsersForExternalSystem('excel');

      // Assert
      expect(result.success).toBe(true);
      expect(result.data).toBeInstanceOf(Buffer);
      expect(result.filename).toMatch(/^users_export_\d{4}-\d{2}-\d{2}\.xlsx$/);
      expect(result.mimeType).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      expect(result.size).toBeGreaterThan(0);
    });

    it('should apply filters correctly', async () => {
      // Arrange
      const mockUsers = [];
      mockErpNextClient.get.mockResolvedValue({ data: mockUsers });

      // Act
      const result = await service.exportUsersForExternalSystem('csv', {
        enabled: true,
        user_type: 'System User',
        limit: 10
      });

      // Assert
      expect(mockErpNextClient.get).toHaveBeenCalledWith('User', {
        fields: [
          'email', 'first_name', 'last_name', 'full_name', 'enabled',
          'user_type', 'two_factor_auth', 'phone', 'mobile_no',
          'gender', 'birth_date', 'creation', 'modified'
        ],
        order_by: 'email asc',
        filters: [['enabled', '=', 1], ['user_type', '=', 'System User']],
        limit_page_length: 10
      });
    });

    it('should include roles when option is enabled', async () => {
      // Arrange
      const mockUsers = [
        {
          name: 'user1@frutossecos.local',
          email: 'user1@frutossecos.local',
          first_name: 'John',
          last_name: 'Doe',
          full_name: 'John Doe',
          enabled: true,
          user_type: 'System User',
          two_factor_auth: false,
          roles: [{ role: 'Sales User' }, { role: 'Sales Manager' }],
          user_emails: [],
          social_logins: [],
          user_permissions: [],
          block_modules: [],
          phone: '',
          mobile_no: '',
          gender: '',
          birth_date: '',
          bio: '',
          location: '',
          simultaneous_sessions: 1,
          restrict_ip: '',
          login_after: '',
          login_before: '',
          bypass_restrict_ip_check_if_2fa: false,
          role_profile_name: '',
          module_profile: '',
          creation: '2024-01-01 00:00:00',
          modified: '2024-01-01 00:00:00',
          docstatus: 0
        }
      ];

      mockErpNextClient.get.mockResolvedValue({ data: mockUsers });

      // Act
      const result = await service.exportUsersForExternalSystem('csv', { includeRoles: true });

      // Assert
      expect(result.success).toBe(true);
      expect(result.data).toBeInstanceOf(Buffer);
      // The CSV should contain role information
      const csvContent = result.data.toString();
      expect(csvContent).toContain('Sales User');
      expect(csvContent).toContain('Sales Manager');
    });

    it('should include custom fields when option is enabled', async () => {
      // Arrange
      const mockUsers = [
        {
          name: 'user1@frutossecos.local',
          email: 'user1@frutossecos.local',
          first_name: 'John',
          last_name: 'Doe',
          full_name: 'John Doe',
          enabled: true,
          user_type: 'System User',
          two_factor_auth: false,
          roles: [],
          user_emails: [],
          social_logins: [],
          user_permissions: [],
          block_modules: [],
          phone: '555-1234',
          mobile_no: '555-5678',
          gender: 'Male',
          birth_date: '1990-01-01',
          bio: 'Test bio',
          location: 'Test location',
          simultaneous_sessions: 2,
          restrict_ip: '192.168.1.1',
          login_after: '09:00',
          login_before: '17:00',
          bypass_restrict_ip_check_if_2fa: true,
          role_profile_name: 'Sales User',
          module_profile: 'Sales User',
          creation: '2024-01-01 00:00:00',
          modified: '2024-01-01 00:00:00',
          docstatus: 0
        }
      ];

      mockErpNextClient.get.mockResolvedValue({ data: mockUsers });

      // Act
      const result = await service.exportUsersForExternalSystem('csv', { includeCustomFields: true });

      // Assert
      expect(result.success).toBe(true);
      expect(result.data).toBeInstanceOf(Buffer);
      // The CSV should contain custom field information
      const csvContent = result.data.toString();
      expect(csvContent).toContain('555-1234');
      expect(csvContent).toContain('555-5678');
      expect(csvContent).toContain('Male');
      expect(csvContent).toContain('1990-01-01');
      expect(csvContent).toContain('Test bio');
      expect(csvContent).toContain('Test location');
    });

    it('should throw error for unsupported format', async () => {
      // Arrange
      mockErpNextClient.get.mockResolvedValue({ data: [] });

      // Act & Assert
      await expect(service.exportUsersForExternalSystem('unsupported' as any)).rejects.toThrow('Unsupported export format: unsupported');
    });

    it('should handle API errors gracefully', async () => {
      // Arrange
      mockErpNextClient.get.mockRejectedValue(new Error('Database error'));

      // Act & Assert
      await expect(service.exportUsersForExternalSystem('csv')).rejects.toThrow('Database error');
    });
  });

  describe('exportRolesForExternalSystem', () => {
    it('should export roles to CSV successfully', async () => {
      // Arrange
      const mockRoles = [
        {
          name: 'Sales User',
          disabled: false,
          desk_access: true,
          is_custom: false,
          restrict_to_domain: '',
          search_bar: true,
          notifications: true,
          list_sidebar: true,
          bulk_actions: true,
          view_switcher: true,
          form_sidebar: true,
          two_factor_auth: false,
          permissions: [
            {
              parent: 'Customer',
              role: 'Sales User',
              permlevel: 0,
              read: 1,
              write: 1,
              create: 0,
              delete: 0,
              submit: 1,
              cancel: 1,
              amend: 0,
              print: 1,
              email: 1,
              report: 1,
              import: 0,
              export: 0,
              share: 0,
              set_user_permissions: 0,
              if_owner: 0
            }
          ],
          blocked_modules: [],
          creation: '2024-01-01 00:00:00',
          modified: '2024-01-01 00:00:00'
        },
        {
          name: 'Accounts User',
          disabled: false,
          desk_access: true,
          is_custom: false,
          restrict_to_domain: '',
          search_bar: true,
          notifications: true,
          list_sidebar: true,
          bulk_actions: true,
          view_switcher: true,
          form_sidebar: true,
          two_factor_auth: false,
          permissions: [
            {
              parent: 'Sales Invoice',
              role: 'Accounts User',
              permlevel: 0,
              read: 1,
              write: 1,
              create: 0,
              delete: 0,
              submit: 1,
              cancel: 1,
              amend: 0,
              print: 1,
              email: 1,
              report: 1,
              import: 0,
              export: 0,
              share: 0,
              set_user_permissions: 0,
              if_owner: 0
            }
          ],
          blocked_modules: [],
          creation: '2024-01-01 00:00:00',
          modified: '2024-01-01 00:00:00'
        }
      ];

      mockErpNextClient.get.mockResolvedValue({ data: mockRoles });

      jest.spyOn(eventBus, 'publishRoleEvent').mockResolvedValue(undefined);

      // Act
      const result = await service.exportRolesForExternalSystem('csv');

      // Assert
      expect(result.success).toBe(true);
      expect(result.data).toBeInstanceOf(Buffer);
      expect(result.filename).toMatch(/^roles_export_\d{4}-\d{2}-\d{2}\.csv$/);
      expect(result.mimeType).toBe('text/csv');
      expect(result.size).toBeGreaterThan(0);
      expect(mockErpNextClient.get).toHaveBeenCalledWith('Role', {
        fields: [
          'name', 'disabled', 'desk_access', 'is_custom', 'restrict_to_domain',
          'search_bar', 'notifications', 'list_sidebar', 'bulk_actions',
          'view_switcher', 'form_sidebar', 'two_factor_auth', 'creation', 'modified'
        ],
        order_by: 'name asc'
      });
      expect(eventBus.publishRoleEvent).toHaveBeenCalledWith({
        type: 'roles_exported',
        payload: expect.objectContaining({
          export_info: expect.objectContaining({
            format: 'csv',
            count: 2
          })
        })
      });
    });

    it('should apply filters correctly', async () => {
      // Arrange
      const mockRoles = [];
      mockErpNextClient.get.mockResolvedValue({ data: mockRoles });

      // Act
      const result = await service.exportRolesForExternalSystem('csv', {
        disabled: false,
        is_custom: true,
        limit: 5
      });

      // Assert
      expect(mockErpNextClient.get).toHaveBeenCalledWith('Role', {
        fields: [
          'name', 'disabled', 'desk_access', 'is_custom', 'restrict_to_domain',
          'search_bar', 'notifications', 'list_sidebar', 'bulk_actions',
          'view_switcher', 'form_sidebar', 'two_factor_auth', 'creation', 'modified'
        ],
        order_by: 'name asc',
        filters: [['disabled', '=', 0], ['is_custom', '=', 1]],
        limit_page_length: 5
      });
    });

    it('should include permissions when option is enabled', async () => {
      // Arrange
      const mockRoles = [
        {
          name: 'Sales User',
          disabled: false,
          desk_access: true,
          is_custom: false,
          restrict_to_domain: '',
          search_bar: true,
          notifications: true,
          list_sidebar: true,
          bulk_actions: true,
          view_switcher: true,
          form_sidebar: true,
          two_factor_auth: false,
          permissions: [
            {
              parent: 'Customer',
              role: 'Sales User',
              permlevel: 0,
              read: 1,
              write: 1,
              create: 0,
              delete: 0,
              submit: 1,
              cancel: 1,
              amend: 0,
              print: 1,
              email: 1,
              report: 1,
              import: 0,
              export: 0,
              share: 0,
              set_user_permissions: 0,
              if_owner: 0
            }
          ],
          blocked_modules: [],
          creation: '2024-01-01 00:00:00',
          modified: '2024-01-01 00:00:00'
        }
      ];

      mockErpNextClient.get.mockResolvedValue({ data: mockRoles });

      // Act
      const result = await service.exportRolesForExternalSystem('csv', { includePermissions: true });

      // Assert
      expect(result.success).toBe(true);
      expect(result.data).toBeInstanceOf(Buffer);
      // The CSV should contain permission information
      const csvContent = result.data.toString();
      expect(csvContent).toContain('Customer');
      expect(csvContent).toContain('Sales User');
      expect(csvContent).toContain('read');
      expect(csvContent).toContain('write');
    });

    it('should include custom fields when option is enabled', async () => {
      // Arrange
      const mockRoles = [
        {
          name: 'Custom Role',
          disabled: false,
          desk_access: true,
          is_custom: true,
          restrict_to_domain: 'example.com',
          search_bar: false,
          notifications: false,
          list_sidebar: false,
          bulk_actions: false,
          view_switcher: false,
          form_sidebar: false,
          two_factor_auth: true,
          permissions: [],
          blocked_modules: [],
          creation: '2024-01-01 00:00:00',
          modified: '2024-01-01 00:00:00'
        }
      ];

      mockErpNextClient.get.mockResolvedValue({ data: mockRoles });

      // Act
      const result = await service.exportRolesForExternalSystem('csv', { includeCustomFields: true });

      // Assert
      expect(result.success).toBe(true);
      expect(result.data).toBeInstanceOf(Buffer);
      // The CSV should contain custom field information
      const csvContent = result.data.toString();
      expect(csvContent).toContain('example.com');
      expect(csvContent).toContain('false'); // search_bar
      expect(csvContent).toContain('false'); // notifications
      expect(csvContent).toContain('true'); // two_factor_auth
    });
  });

  describe('syncUsersWithExternalSystem', () => {
    it('should sync users successfully', async () => {
      // Arrange
      const config = {
        source: 'TestSystem',
        syncMode: 'bidirectional',
        fieldMapping: {
          'external_email': 'email',
          'external_first_name': 'first_name'
        },
        conflictResolution: 'source_wins',
        filters: {
          user_types: ['System User']
        }
      };

      const mockImportResult = {
        imported: 2,
        updated: 0,
        errors: []
      };

      const mockExportResult = {
        count: 5
      };

      jest.spyOn(service as any, 'importFromExternalSystem').mockResolvedValue(mockImportResult);
      jest.spyOn(service as any, 'exportToExternalSystem').mockResolvedValue(mockExportResult);

      // Act
      const result = await service.syncUsersWithExternalSystem(config);

      // Assert
      expect(result.success).toBe(true);
      expect(result.imported).toBe(2);
      expect(result.exported).toBe(5);
      expect(result.conflicts).toHaveLength(0);
      expect(result.errors).toHaveLength(0);
      expect(result.startTime).toBeDefined();
      expect(result.endTime).toBeDefined();
      expect(result.syncId).toMatch(/^sync_\d+$/);
    });

    it('should handle import-only mode', async () => {
      // Arrange
      const config = {
        source: 'TestSystem',
        syncMode: 'import_only',
        fieldMapping: {},
        conflictResolution: 'source_wins',
        filters: {}
      };

      const mockImportResult = {
        imported: 3,
        updated: 1,
        errors: []
      };

      jest.spyOn(service as any, 'importFromExternalSystem').mockResolvedValue(mockImportResult);

      // Act
      const result = await service.syncUsersWithExternalSystem(config);

      // Assert
      expect(result.success).toBe(true);
      expect(result.imported).toBe(3);
      expect(result.exported).toBe(0);
      expect(result.conflicts).toHaveLength(0);
      expect(result.errors).toHaveLength(0);
    });

    it('should handle export-only mode', async () => {
      // Arrange
      const config = {
        source: 'TestSystem',
        syncMode: 'export_only',
        fieldMapping: {},
        conflictResolution: 'source_wins',
        filters: {}
      };

      const mockExportResult = {
        count: 7
      };

      jest.spyOn(service as any, 'importFromExternalSystem').mockResolvedValue({
        imported: 0,
        updated: 0,
        errors: []
      });
      jest.spyOn(service as any, 'exportToExternalSystem').mockResolvedValue(mockExportResult);

      // Act
      const result = await service.syncUsersWithExternalSystem(config);

      // Assert
      expect(result.success).toBe(true);
      expect(result.imported).toBe(0);
      expect(result.exported).toBe(7);
      expect(result.conflicts).toHaveLength(0);
      expect(result.errors).toHaveLength(0);
    });

    it('should handle sync errors gracefully', async () => {
      // Arrange
      const config = {
        source: 'TestSystem',
        syncMode: 'bidirectional',
        fieldMapping: {},
        conflictResolution: 'source_wins',
        filters: {}
      };

      jest.spyOn(service as any, 'importFromExternalSystem').mockRejectedValue(new Error('Import failed'));
      jest.spyOn(service as any, 'exportToExternalSystem').mockResolvedValue({ count: 0 });

      // Act
      const result = await service.syncUsersWithExternalSystem(config);

      // Assert
      expect(result.success).toBe(true); // Still success, but with errors
      expect(result.imported).toBe(0);
      expect(result.exported).toBe(0);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0]).toBe('Import failed');
    });
  });

  describe('Utility Methods', () => {
    it('should validate user data correctly', async () => {
      // Arrange
      const validUsers = [
        {
          email: 'valid@frutossecos.local',
          first_name: 'John',
          last_name: 'Doe',
          user_type: 'System User',
          enabled: true,
          two_factor_auth: false,
          roles: ['Sales User'],
          custom_fields: {}
        }
      ];

      const invalidUsers = [
        {
          // Missing email
          first_name: 'Invalid',
          last_name: 'User',
          user_type: 'System User',
          enabled: true,
          two_factor_auth: false,
          roles: ['Sales User'],
          custom_fields: {}
        },
        {
          email: 'invalid-email', // Invalid email format
          first_name: 'Invalid',
          last_name: 'User',
          user_type: 'System User',
          enabled: true,
          two_factor_auth: false,
          roles: ['Sales User'],
          custom_fields: {}
        }
      ];

      // Act
      const result = await (service as any).validateUserData(validUsers.concat(invalidUsers));

      // Assert
      expect(result.valid).toHaveLength(1);
      expect(result.invalid).toHaveLength(2);
      expect(result.valid[0].email).toBe('valid@frutossecos.local');
      expect(result.invalid[0].index).toBe(1);
      expect(result.invalid[0].errors).toContain('Email is required');
      expect(result.invalid[1].index).toBe(2);
      expect(result.invalid[1].errors).toContain('Invalid email format');
    });

    it('should validate role data correctly', async () => {
      // Arrange
      const validRoles = [
        {
          name: 'Valid Role',
          disabled: false,
          desk_access: true,
          is_custom: true,
          permissions: [],
          custom_fields: {}
        }
      ];

      const invalidRoles = [
        {
          // Missing name
          disabled: false,
          desk_access: true,
          is_custom: true,
          permissions: [],
          custom_fields: {}
        }
      ];

      // Act
      const result = await (service as any).validateRoleData(validRoles.concat(invalidRoles));

      // Assert
      expect(result.valid).toHaveLength(1);
      expect(result.invalid).toHaveLength(1);
      expect(result.valid[0].name).toBe('Valid Role');
      expect(result.invalid[0].index).toBe(1);
      expect(result.invalid[0].errors).toContain('Role name is required');
    });

    it('should generate CSV correctly', () => {
      // Arrange
      const data = [
        {
          email: 'user1@frutossecos.local',
          first_name: 'John',
          last_name: 'Doe',
          enabled: true
        },
        {
          email: 'user2@frutossecos.local',
          first_name: 'Jane',
          last_name: 'Smith',
          enabled: false
        }
      ];

      const headers = ['email', 'first_name', 'last_name', 'enabled'];

      // Act
      const result = (service as any).generateCSV(data, headers);

      // Assert
      expect(result).toBe('email,first_name,last_name,enabled\nuser1@frutossecos.local,John,Doe,true\nuser2@frutossecos.local,Jane,Smith,false');
    });

    it('should handle empty data in CSV generation', () => {
      // Arrange
      const data = [];
      const headers = ['email', 'first_name', 'last_name', 'enabled'];

      // Act
      const result = (service as any).generateCSV(data, headers);

      // Assert
      expect(result).toBe('email,first_name,last_name,enabled');
    });

    it('should escape special characters in CSV', () => {
      // Arrange
      const data = [
        {
          email: 'user1@frutossecos.local',
          first_name: 'John, Jr.',
          last_name: 'Doe "The Man"',
          enabled: true
        }
      ];

      const headers = ['email', 'first_name', 'last_name', 'enabled'];

      // Act
      const result = (service as any).generateCSV(data, headers);

      // Assert
      expect(result).toBe('email,first_name,last_name,enabled\nuser1@frutossecos.local,"John, Jr.","Doe ""The Man""",true');
    });

    it('should transform user for export correctly', () => {
      // Arrange
      const user = {
        name: 'user1@frutossecos.local',
        email: 'user1@frutossecos.local',
        first_name: 'John',
        last_name: 'Doe',
        full_name: 'John Doe',
        enabled: true,
        user_type: 'System User',
        two_factor_auth: false,
        roles: [{ role: 'Sales User' }, { role: 'Sales Manager' }],
        user_emails: [],
        social_logins: [],
        user_permissions: [],
        block_modules: [],
        phone: '555-1234',
        mobile_no: '555-5678',
        gender: 'Male',
        birth_date: '1990-01-01',
        bio: 'Test bio',
        location: 'Test location',
        simultaneous_sessions: 2,
        restrict_ip: '192.168.1.1',
        login_after: '09:00',
        login_before: '17:00',
        bypass_restrict_ip_check_if_2fa: true,
        role_profile_name: 'Sales User',
        module_profile: 'Sales User',
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00',
        docstatus: 0
      };

      const options = {
        includeRoles: true,
        includeCustomFields: true
      };

      // Act
      const result = (service as any).transformUserForExport(user, options);

      // Assert
      expect(result.email).toBe('user1@frutossecos.local');
      expect(result.first_name).toBe('John');
      expect(result.last_name).toBe('Doe');
      expect(result.enabled).toBe(true);
      expect(result.user_type).toBe('System User');
      expect(result.roles).toEqual(['Sales User', 'Sales Manager']);
      expect(result.custom_fields).toBeDefined();
      expect(result.custom_fields.phone).toBe('555-1234');
      expect(result.custom_fields.mobile_no).toBe('555-5678');
      expect(result.custom_fields.gender).toBe('Male');
      expect(result.custom_fields.birth_date).toBe('1990-01-01');
      expect(result.custom_fields.bio).toBe('Test bio');
      expect(result.custom_fields.location).toBe('Test location');
      expect(result.custom_fields.simultaneous_sessions).toBe(2);
      expect(result.custom_fields.restrict_ip).toBe('192.168.1.1');
      expect(result.custom_fields.login_after).toBe('09:00');
      expect(result.custom_fields.login_before).toBe('17:00');
      expect(result.custom_fields.bypass_restrict_ip_check_if_2fa).toBe(true);
      expect(result.custom_fields.role_profile_name).toBe('Sales User');
      expect(result.custom_fields.module_profile).toBe('Sales User');
    });

    it('should transform role for export correctly', () => {
      // Arrange
      const role = {
        name: 'Test Role',
        disabled: false,
        desk_access: true,
        is_custom: true,
        restrict_to_domain: 'example.com',
        search_bar: true,
        notifications: true,
        list_sidebar: true,
        bulk_actions: true,
        view_switcher: true,
        form_sidebar: true,
        two_factor_auth: false,
        permissions: [
          {
            parent: 'Customer',
            role: 'Test Role',
            permlevel: 0,
            read: 1,
            write: 1,
            create: 0,
            delete: 0,
            submit: 1,
            cancel: 1,
            amend: 0,
            print: 1,
            email: 1,
            report: 1,
            import: 0,
            export: 0,
            share: 0,
            set_user_permissions: 0,
            if_owner: 0
          }
        ],
        blocked_modules: ['Manufacturing', 'Projects'],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      const options = {
        includePermissions: true,
        includeCustomFields: true
      };

      // Act
      const result = (service as any).transformRoleForExport(role, options);

      // Assert
      expect(result.name).toBe('Test Role');
      expect(result.disabled).toBe(false);
      expect(result.desk_access).toBe(true);
      expect(result.is_custom).toBe(true);
      expect(result.permissions).toHaveLength(1);
      expect(result.permissions[0].parent).toBe('Customer');
      expect(result.permissions[0].read).toBe(true);
      expect(result.permissions[0].write).toBe(true);
      expect(result.custom_fields).toBeDefined();
      expect(result.custom_fields.restrict_to_domain).toBe('example.com');
      expect(result.custom_fields.search_bar).toBe(true);
      expect(result.custom_fields.notifications).toBe(true);
      expect(result.custom_fields.list_sidebar).toBe(true);
      expect(result.custom_fields.bulk_actions).toBe(true);
      expect(result.custom_fields.view_switcher).toBe(true);
      expect(result.custom_fields.form_sidebar).toBe(true);
      expect(result.custom_fields.two_factor_auth).toBe(false);
    });
  });
});
