import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { HttpModule } from '@nestjs/axios';
import { ImportExportService } from '../services/import-export.service';
import { EventBusService } from '../../events/event-bus.service';
import { CacheService } from '../services/cache.service';
import { User, Role, ImportExportResult, ExportFormat, ImportPreview } from '../interfaces/user-interfaces';

/**
 * Import Export Service Tests - Sprint 2 Testing
 * Verifier Agent Implementation
 * 
 * Tests completos para ImportExportService
 * Cobertura de import/export CSV/Excel y validaciones
 */
describe('ImportExportService', () => {
  let service: ImportExportService;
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
        ImportExportService,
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

    service = module.get<ImportExportService>(ImportExportService);
    eventBus = module.get<EventBusService>(EventBusService);
    cacheService = module.get<CacheService>(CacheService);
    configService = module.get<ConfigService>(ConfigService);

    // Mock ERPNext client
    (service as any).erpNextClient = mockErpNextClient;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('exportUsers', () => {
    it('should export users to CSV successfully', async () => {
      // Arrange
      const mockUsers = [
        {
          name: 'user1@frutossecos.local',
          email: 'user1@frutossecos.local',
          first_name: 'User',
          last_name: 'One',
          full_name: 'User One',
          enabled: 1,
          user_type: 'System User',
          two_factor_auth: 0,
          phone: '555-1234',
          mobile_no: '555-5678',
          gender: 'Male',
          birth_date: '1990-01-01',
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
        },
        {
          name: 'user2@frutossecos.local',
          email: 'user2@frutossecos.local',
          first_name: 'User',
          last_name: 'Two',
          full_name: 'User Two',
          enabled: 0,
          user_type: 'Website User',
          two_factor_auth: 1,
          phone: '',
          mobile_no: '',
          gender: 'Female',
          birth_date: '1985-05-15',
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
        }
      ];

      mockErpNextClient.get.mockResolvedValue({ data: mockUsers });

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);

      // Act
      const result = await service.exportUsers('csv');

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
          first_name: 'User',
          last_name: 'One',
          full_name: 'User One',
          enabled: 1,
          user_type: 'System User',
          two_factor_auth: 0,
          phone: '555-1234',
          mobile_no: '555-5678',
          gender: 'Male',
          birth_date: '1990-01-01',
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
        }
      ];

      mockErpNextClient.get.mockResolvedValue({ data: mockUsers });

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);

      // Act
      const result = await service.exportUsers('excel');

      // Assert
      expect(result.success).toBe(true);
      expect(result.data).toBeInstanceOf(Buffer);
      expect(result.filename).toMatch(/^users_export_\d{4}-\d{2}-\d{2}\.xlsx$/);
      expect(result.mimeType).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      expect(result.size).toBeGreaterThan(0);
      expect(mockErpNextClient.get).toHaveBeenCalledWith('User', {
        fields: [
          'email', 'first_name', 'last_name', 'full_name', 'enabled', 
          'user_type', 'two_factor_auth', 'phone', 'mobile_no', 
          'gender', 'birth_date', 'creation', 'modified'
        ],
        order_by: 'email asc'
      });
    });

    it('should apply filters correctly', async () => {
      // Arrange
      const filters = {
        enabled: true,
        user_type: 'System User',
        limit: 10
      };

      mockErpNextClient.get.mockResolvedValue({ data: [] });

      // Act
      await service.exportUsers('csv', filters);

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

    it('should throw error for unsupported format', async () => {
      // Arrange
      mockErpNextClient.get.mockResolvedValue({ data: [] });

      // Act & Assert
      await expect(service.exportUsers('unsupported' as ExportFormat)).rejects.toThrow('Unsupported export format: unsupported');
    });

    it('should handle errors gracefully', async () => {
      // Arrange
      mockErpNextClient.get.mockRejectedValue(new Error('Database error'));

      // Act & Assert
      await expect(service.exportUsers('csv')).rejects.toThrow('Database error');
    });
  });

  describe('exportRoles', () => {
    it('should export roles to CSV successfully', async () => {
      // Arrange
      const mockRoles = [
        {
          name: 'Sales User',
          disabled: 0,
          desk_access: 1,
          is_custom: 0,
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
        },
        {
          name: 'Sales Manager',
          disabled: 0,
          desk_access: 1,
          is_custom: 0,
          restrict_to_domain: '',
          search_bar: 1,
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
        }
      ];

      mockErpNextClient.get.mockResolvedValue({ data: mockRoles });

      jest.spyOn(eventBus, 'publishRoleEvent').mockResolvedValue(undefined);

      // Act
      const result = await service.exportRoles('csv');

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
      const filters = {
        disabled: false,
        is_custom: true,
        limit: 5
      };

      mockErpNextClient.get.mockResolvedValue({ data: [] });

      // Act
      await service.exportRoles('csv', filters);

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
  });

  describe('exportPermissions', () => {
    it('should export permissions to CSV successfully', async () => {
      // Arrange
      const mockPermissions = [
        {
          parent: 'Customer',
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
          delete: 1,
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

      mockErpNextClient.get.mockResolvedValue({ data: mockPermissions });

      // Act
      const result = await service.exportPermissions('csv');

      // Assert
      expect(result.success).toBe(true);
      expect(result.data).toBeInstanceOf(Buffer);
      expect(result.filename).toMatch(/^permissions_export_\d{4}-\d{2}-\d{2}\.csv$/);
      expect(result.mimeType).toBe('text/csv');
      expect(result.size).toBeGreaterThan(0);
      expect(mockErpNextClient.get).toHaveBeenCalledWith('DocPerm', {
        fields: [
          'parent', 'role', 'permlevel', 'read', 'write', 'create', 'delete',
          'submit', 'cancel', 'amend', 'print', 'email', 'report', 'import',
          'export', 'share', 'set_user_permissions', 'if_owner'
        ],
        order_by: 'role asc, parent asc'
      });
    });

    it('should apply filters correctly', async () => {
      // Arrange
      const filters = {
        role: 'Sales User',
        doctype: 'Customer',
        limit: 10
      };

      mockErpNextClient.get.mockResolvedValue({ data: [] });

      // Act
      await service.exportPermissions('csv', filters);

      // Assert
      expect(mockErpNextClient.get).toHaveBeenCalledWith('DocPerm', {
        fields: [
          'parent', 'role', 'permlevel', 'read', 'write', 'create', 'delete',
          'submit', 'cancel', 'amend', 'print', 'email', 'report', 'import',
          'export', 'share', 'set_user_permissions', 'if_owner'
        ],
        order_by: 'role asc, parent asc',
        filters: [['role', '=', 'Sales User'], ['parent', '=', 'Customer']],
        limit_page_length: 10
      });
    });
  });

  describe('previewUserImport', () => {
    it('should preview user import from CSV successfully', async () => {
      // Arrange
      const csvData = `email,first_name,last_name,enabled,user_type,two_factor_auth
user1@frutossecos.local,John,Doe,true,System User,false
user2@frutossecos.local,Jane,Smith,true,System User,false`;

      const mockValidation = {
        success: true,
        preview: {
          totalRecords: 2,
          validRecords: 2,
          invalidRecords: 0,
          duplicates: [],
          errors: [],
          warnings: [],
          estimatedTime: 4,
          sampleData: [
            {
              email: 'user1@frutossecos.local',
              first_name: 'John',
              last_name: 'Doe',
              enabled: true,
              user_type: 'System User',
              two_factor_auth: false
            },
            {
              email: 'user2@frutossecos.local',
              first_name: 'Jane',
              last_name: 'Smith',
              enabled: true,
              user_type: 'System User',
              two_factor_auth: false
            }
          ]
        }
      };

      jest.spyOn(service as any, 'validateUserImportData').mockResolvedValue({
        valid: [
          {
            email: 'user1@frutossecos.local',
            first_name: 'John',
            last_name: 'Doe',
            enabled: true,
            user_type: 'System User',
            two_factor_auth: false
          },
          {
            email: 'user2@frutossecos.local',
            first_name: 'Jane',
            last_name: 'Smith',
            enabled: true,
            user_type: 'System User',
            two_factor_auth: false
          }
        ],
        invalid: []
      });

      jest.spyOn(service as any, 'analyzeUserImportData').mockResolvedValue({
        duplicates: [],
        errors: [],
        warnings: []
      });

      // Act
      const result = await service.previewUserImport(new Uint8Array(csvData), 'csv');

      // Assert
      expect(result.totalRecords).toBe(2);
      expect(result.validRecords).toBe(2);
      expect(result.invalidRecords).toBe(0);
      expect(result.duplicates).toEqual([]);
      expect(result.errors).toEqual([]);
      expect(result.warnings).toEqual([]);
      expect(result.estimatedTime).toBe(4);
      expect(result.sampleData).toHaveLength(2);
    });

    it('should handle invalid CSV data', async () => {
      // Arrange
      const csvData = `email,first_name,last_name
user1@frutossecos.local,John,Doe
invalid-email,Jane,Smith`;

      jest.spyOn(service as any, 'validateUserImportData').mockResolvedValue({
        valid: [
          {
            email: 'user1@frutossecos.local',
            first_name: 'John',
            last_name: 'Doe'
          }
        ],
        invalid: [
          {
            index: 1,
            data: { email: 'invalid-email', first_name: 'Jane', last_name: 'Smith' },
            errors: ['Invalid email format']
          }
        ]
      });

      jest.spyOn(service as any, 'analyzeUserImportData').mockResolvedValue({
        duplicates: [],
        errors: [],
        warnings: []
      });

      // Act
      const result = await service.previewUserImport(new Uint8Array(csvData), 'csv');

      // Assert
      expect(result.totalRecords).toBe(2);
      expect(result.validRecords).toBe(1);
      expect(result.invalidRecords).toBe(1);
      expect(result.errors).toHaveLength(1);
    });

    it('should detect duplicates', async () => {
      // Arrange
      const csvData = `email,first_name,last_name
duplicate@frutossecos.local,John,Doe
duplicate@frutossecos.local,Jane,Smith`;

      jest.spyOn(service as any, 'validateUserImportData').mockResolvedValue({
        valid: [
          {
            email: 'duplicate@frutossecos.local',
            first_name: 'John',
            last_name: 'Doe'
          },
          {
            email: 'duplicate@frutossecos.local',
            first_name: 'Jane',
            last_name: 'Smith'
          }
        ],
        invalid: []
      });

      jest.spyOn(service as any, 'analyzeUserImportData').mockResolvedValue({
        duplicates: ['duplicate@frutossecos.local'],
        errors: [],
        warnings: ['User duplicate@frutossecos.local already exists in system']
      });

      // Act
      const result = await service.previewUserImport(new Uint8Array(csvData), 'csv');

      // Assert
      expect(result.duplicates).toEqual(['duplicate@frutossecos.local']);
      expect(result.warnings).toContain('User duplicate@frutossecos.local already exists in system');
    });
  });

  describe('previewRoleImport', () => {
    it('should preview role import from CSV successfully', async () => {
      // Arrange
      const csvData = `name,disabled,desk_access,is_custom
Test Role 1,false,true,false
Test Role 2,false,true,true`;

      jest.spyOn(service as any, 'validateRoleImportData').mockResolvedValue({
        valid: [
          {
            name: 'Test Role 1',
            disabled: false,
            desk_access: true,
            is_custom: false
          },
          {
            name: 'Test Role 2',
            disabled: false,
            desk_access: true,
            is_custom: true
          }
        ],
        invalid: []
      });

      jest.spyOn(service as any, 'analyzeRoleImportData').mockResolvedValue({
        duplicates: [],
        errors: [],
        warnings: []
      });

      // Act
      const result = await service.previewRoleImport(new Uint8Array(csvData), 'csv');

      // Assert
      expect(result.totalRecords).toBe(2);
      expect(result.validRecords).toBe(2);
      expect(result.invalidRecords).toBe(0);
      expect(result.duplicates).toEqual([]);
      expect(result.errors).toEqual([]);
      expect(result.warnings).toEqual([]);
      expect(result.estimatedTime).toBe(3);
      expect(result.sampleData).toHaveLength(2);
    });
  });

  describe('importUsers', () => {
    it('should import users from CSV successfully', async () => {
      // Arrange
      const csvData = `email,first_name,last_name,enabled,user_type,two_factor_auth
user1@frutossecos.local,John,Doe,true,System User,false
user2@frutossecos.local,Jane,Smith,true,System User,false`;

      const options = {
        skipDuplicates: false,
        updateExisting: false,
        sendWelcomeEmail: true
      };

      const mockValidation = {
        valid: [
          {
            email: 'user1@frutossecos.local',
            first_name: 'John',
            last_name: 'Doe',
            enabled: true,
            user_type: 'System User',
            two_factor_auth: false
          },
          {
            email: 'user2@frutossecos.local',
            first_name: 'Jane',
            last_name: 'Smith',
            enabled: true,
            user_type: 'System User',
            two_factor_auth: false
          }
        ],
        invalid: []
      };

      const createdUsers = mockValidation.valid.map((user, index) => ({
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
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00',
        docstatus: 0
      }));

      jest.spyOn(service as any, 'validateUserImportData').mockResolvedValue(mockValidation);
      jest.spyOn(service as any, 'checkUserExists').mockResolvedValue(false);
      jest.spyOn(service as any, 'createNewUser').mockResolvedValue(undefined);
      jest.spyOn(service as any, 'sendWelcomeEmail').mockResolvedValue(undefined);

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.importUsers(new Uint8Array(csvData), 'csv', options);

      // Assert
      expect(result.success).toBe(true);
      expect(result.successful).toHaveLength(2);
      expect(result.failed).toHaveLength(0);
      expect(result.warnings).toHaveLength(0);
      expect(result.startTime).toBeDefined();
      expect(result.endTime).toBeDefined();
      expect(result.duration).toBeGreaterThan(0);
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'users_imported',
        payload: expect.objectContaining({
          import_result: result,
          format: 'csv',
          options
        })
      });
    });

    it('should skip duplicates when option is enabled', async () => {
      // Arrange
      const csvData = `email,first_name,last_name
duplicate@frutossecos.local,John,Doe`;

      const options = {
        skipDuplicates: true,
        updateExisting: false,
        sendWelcomeEmail: false
      };

      jest.spyOn(service as any, 'validateUserImportData').mockResolvedValue({
        valid: [
          {
            email: 'duplicate@frutossecos.local',
            first_name: 'John',
            last_name: 'Doe'
          }
        ],
        invalid: []
      });

      jest.spyOn(service as any, 'checkUserExists').mockResolvedValue(true); // User exists

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.importUsers(new Uint8Array(csvData), 'csv', options);

      // Assert
      expect(result.success).toBe(true);
      expect(result.successful).toHaveLength(0);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].warning).toBe('User duplicate@frutossecos.local already exists, skipped');
      expect(service['createNewUser']).not.toHaveBeenCalled();
    });

    it('should update existing users when option is enabled', async () => {
      // Arrange
      const csvData = `email,first_name,last_name
existing@frutossecos.local,John,Doe`;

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
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00',
        docstatus: 0
      };

      jest.spyOn(service as any, 'validateUserImportData').mockResolvedValue({
        valid: [
          {
            email: 'existing@frutossecos.local',
            first_name: 'John',
            last_name: 'Doe'
          }
        ],
        invalid: []
      });

      jest.spyOn(service as any, 'checkUserExists').mockResolvedValue(true);
      jest.spyOn(service as any, 'updateExistingUser').mockResolvedValue(undefined);

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.importUsers(new Uint8Array(csvData), 'csv', options);

      // Assert
      expect(result.success).toBe(true);
      expect(result.successful).toHaveLength(1);
      expect(result.successful[0].action).toBe('updated');
      expect(service['updateExistingUser']).toHaveBeenCalledWith('existing@frutossecos.local', {
        email: 'existing@frutossecos.local',
        first_name: 'John',
        last_name: 'Doe'
      });
    });

    it('should handle validation errors', async () => {
      // Arrange
      const csvData = `email,first_name,last_name
invalid-email,John,Doe`;

      const options = {
        skipDuplicates: false,
        updateExisting: false,
        sendWelcomeEmail: false
      };

      jest.spyOn(service as any, 'validateUserImportData').mockResolvedValue({
        valid: [],
        invalid: [
          {
            index: 0,
            data: { email: 'invalid-email', first_name: 'John', last_name: 'Doe' },
            errors: ['Invalid email format']
          }
        ]
      });

      // Act
      const result = await service.importUsers(new Uint8Array(csvData), 'csv', options);

      // Assert
      expect(result.success).toBe(true);
      expect(result.successful).toHaveLength(0);
      expect(result.failed).toHaveLength(1);
      expect(result.failed[0].email).toBe('invalid-email');
      expect(result.failed[0].error).toBe('Invalid email format');
    });

    it('should send welcome emails when option is enabled', async () => {
      // Arrange
      const csvData = `email,first_name,last_name
newuser@frutossecos.local,John,Doe`;

      const options = {
        skipDuplicates: false,
        updateExisting: false,
        sendWelcomeEmail: true
      };

      jest.spyOn(service as any, 'validateUserImportData').mockResolvedValue({
        valid: [
          {
            email: 'newuser@frutossecos.local',
            first_name: 'John',
            last_name: 'Doe'
          }
        ],
        invalid: []
      });

      jest.spyOn(service as any, 'checkUserExists').mockResolvedValue(false);
      jest.spyOn(service as any, 'createNewUser').mockResolvedValue(undefined);
      jest.spyOn(service as any, 'sendWelcomeEmail').mockResolvedValue(undefined);

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.importUsers(new Uint8Array(csvData), 'csv', options);

      // Assert
      expect(result.successful).toHaveLength(1);
      expect(result.successful[0].action).toBe('created');
      expect(service['sendWelcomeEmail']).toHaveBeenCalledWith('newuser@frutossecos.local');
    });
  });

  describe('importRoles', () => {
    it('should import roles from CSV successfully', async () => {
      // Arrange
      const csvData = `name,disabled,desk_access,is_custom
Test Role 1,false,true,false
Test Role 2,false,true,true`;

      const options = {
        skipDuplicates: false,
        updateExisting: false
      };

      const mockValidation = {
        valid: [
          {
            name: 'Test Role 1',
            disabled: false,
            desk_access: true,
            is_custom: false
          },
          {
            name: 'Test Role 2',
            disabled: false,
            desk_access: true,
            is_custom: true
          }
        ],
        invalid: []
      };

      jest.spyOn(service as any, 'validateRoleImportData').mockResolvedValue(mockValidation);
      jest.spyOn(service as any, 'checkRoleExists').mockResolvedValue(false);
      jest.spyOn(service as any, 'createNewRole').mockResolvedValue(undefined);

      jest.spyOn(eventBus, 'publishRoleEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.importRoles(new Uint8Array(csvData), 'csv', options);

      // Assert
      expect(result.success).toBe(true);
      expect(result.successful).toHaveLength(2);
      expect(result.failed).toHaveLength(0);
      expect(result.successful[0].action).toBe('created');
      expect(result.successful[1].action).toBe('created');
      expect(eventBus.publishRoleEvent).toHaveBeenCalledWith({
        type: 'roles_imported',
        payload: expect.objectContaining({
          import_result: result,
          format: 'csv',
          options
        })
      });
    });

    it('should skip duplicates when option is enabled', async () => {
      // Arrange
      const csvData = `name,disabled,desk_access,is_custom
duplicate,false,true,false`;

      const options = {
        skipDuplicates: true,
        updateExisting: false
      };

      jest.spyOn(service as any, 'validateRoleImportData').mockResolvedValue({
        valid: [
          {
            name: 'duplicate',
            disabled: false,
            desk_access: true,
            is_custom: false
          }
        ],
        invalid: []
      });

      jest.spyOn(service as any, 'checkRoleExists').mockResolvedValue(true); // Role exists

      jest.spyOn(eventBus, 'publishRoleEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.importRoles(new Uint8Array(csvData), 'csv', options);

      // Assert
      expect(result.success).toBe(true);
      expect(result.successful).toHaveLength(0);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0].warning).toBe('Role duplicate already exists, skipped');
      expect(service['createNewRole']).not.toHaveBeenCalled();
    });

    it('should handle validation errors', async () => {
      // Arrange
      const csvData = `name,disabled,desk_access,is_custom
,disabled,true,false`;

      const options = {
        skipDuplicates: false,
        updateExisting: false
      };

      jest.spyOn(service as any, 'validateRoleImportData').mockResolvedValue({
        valid: [],
        invalid: [
          {
            index: 0,
            data: { name: '', disabled: true, desk_access: false, is_custom: false },
            errors: ['Role name is required']
          }
        ]
      });

      // Act
      const result = await service.importRoles(new Uint8Array(csvData), 'csv', options);

      // Assert
      expect(result.success).toBe(true);
      expect(result.successful).toHaveLength(0);
      expect(result.failed).toHaveLength(1);
      expect(result.failed[0].error).toBe('Role name is required');
    });
  });

  describe('parseFile', () => {
    it('should parse CSV file correctly', async () => {
      // Arrange
      const csvData = `email,first_name,last_name
user1@frutossecos.local,John,Doe
user2@frutossecos.local,Jane,Smith`;

      // Act
      const result = await (service as any).parseFile(new Uint8Array(csvData), 'csv');

      // Assert
      expect(result).toHaveLength(2);
      expect(result[0].email).toBe('user1@frutossecos.local');
      expect(result[0].first_name).toBe('John');
      expect(result[0].last_name).toBe('Doe');
      expect(result[1].email).toBe('user2@frutossecos.local');
      expect(result[1].first_name).toBe('Jane');
      expect(result[1].last_name).toBe('Smith');
    });

    it('should handle empty CSV file', async () => {
      // Arrange
      const csvData = '';

      // Act
      const result = await (service as any).parseFile(new Uint8Array(csvData), 'csv');

      // Assert
      expect(result).toHaveLength(0);
    });

    it('should handle CSV with quoted fields', async () => {
      // Arrange
      const csvData = `email,first_name,last_name
"user1@frutossecos.local","John, Doe","User 1"
"user2@frutossecos.local","Jane, Smith","User 2"`;

      // Act
      const result = await (service as any).parseFile(new Uint8Array(csvData), 'csv');

      // Assert
      expect(result).toHaveLength(2);
      expect(result[0].first_name).toBe('John, Doe');
      expect(result[0].last_name).toBe('User 1');
      expect(result[1].first_name).toBe('Jane, Smith');
      expect(result[1].last_name).toBe('User 2');
    });

    it('should throw error for unsupported format', async () => {
      // Arrange
      const excelData = new Uint8Array([0x50, 0x4B, 0x03, 0x04]); // Excel magic number

      // Act & Assert
      await expect((service as any).parseFile(excelData, 'unsupported')).rejects.toThrow('Unsupported import format: unsupported');
    });
  });

  describe('generateCSV', () => {
    it('should generate CSV string correctly', () => {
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

    it('should handle empty data array', () => {
      // Arrange
      const data = [];
      const headers = ['email', 'first_name', 'last_name'];

      // Act
      const result = (service as any).generateCSV(data, headers);

      // Assert
      expect(result).toBe('email,first_name,last_name');
    });

    it('should escape commas and quotes in data', () => {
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
  });

  describe('generateExcel', () => {
    it('should generate Excel buffer correctly', () => {
      // Arrange
      const data = [
        {
          email: 'user1@frutossecos.local',
          first_name: 'John',
          last_name: 'Doe',
          enabled: true
        }
      ];

      // Act
      const result = (service as any).generateExcel(data, 'TestSheet');

      // Assert
      expect(result).toBeInstanceOf(Buffer);
      expect(result.length).toBeGreaterThan(0);
    });
  });

  describe('transformUserForExport', () => {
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
        roles: [{ role: 'Sales User' }],
        user_emails: [],
        social_logins: [],
        user_permissions: [],
        block_modules: [],
        phone: '555-1234',
        mobile_no: '555-5678',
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
      expect(result.roles).toEqual(['Sales User']);
      expect(result.custom_fields).toBeDefined();
      expect(result.custom_fields.phone).toBe('555-1234');
      expect(result.custom_fields.mobile_no).toBe('555-5678');
    });

    it('should transform user without optional fields', () => {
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
      };

      const options = {
        includeRoles: false,
        includeCustomFields: false
      };

      // Act
      const result = (service as any).transformUserForExport(user, options);

      // Assert
      expect(result.email).toBe('user1@frutossecos.local');
      expect(result.first_name).toBe('John');
      expect(result.last_name).toBe('Doe');
      expect(result.enabled).toBe(true);
      expect(result.user_type).toBe('System User');
      expect(result.roles).toBeUndefined();
      expect(result.custom_fields).toBeUndefined();
    });
  });

  describe('transformRoleForExport', () => {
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
          }
        ],
        blocked_modules: [],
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
      expect(result.custom_fields).toBeDefined();
      expect(result.custom_fields.restrict_to_domain).toBe('example.com');
    });

    it('should transform role without optional fields', () => {
      // Arrange
      const role = {
        name: 'Test Role',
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
        permissions: [],
        blocked_modules: [],
        creation: '2024-01-01 00:00:00',
        modified: '2024-01-01 00:00:00'
      };

      const options = {
        includePermissions: false,
        includeCustomFields: false
      };

      // Act
      const result = (service as any).transformRoleForExport(role, options);

      // Assert
      expect(result.name).toBe('Test Role');
      expect(result.disabled).toBe(false);
      expect(result.desk_access).toBe(true);
      expect(result.is_custom).toBe(false);
      expect(result.permissions).toBeUndefined();
      expect(result.custom_fields).toBeUndefined();
    });
  });
});
