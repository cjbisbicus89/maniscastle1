import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { HttpModule } from '@nestjs/axios';
import { ErpNextSchemaSyncService } from '../erpnext-schema-sync.service';
import { EventBusService } from '../../events/event-bus.service';
import { CacheService } from '../services/cache.service';

/**
 * ERPNext Schema Sync Service Tests - Sprint 2 Testing
 * Verifier Agent Implementation
 * 
 * Tests completos para ERPNext Schema Sync Service
 * Cobertura de validación y sincronización de schema
 */
describe('ErpNextSchemaSyncService', () => {
  let service: ErpNextSchemaSyncService;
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
        ErpNextSchemaSyncService,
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

    service = module.get<ErpNextSchemaSyncService>(ErpNextSchemaSyncService);
    eventBus = module.get<EventBusService>(EventBusService);
    cacheService = module.get<CacheService>(CacheService);
    configService = module.get<ConfigService>(ConfigService);

    // Mock ERPNext client
    (service as any).erpNextClient = mockErpNextClient;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('validateSchemaCompatibility', () => {
    it('should validate schema compatibility successfully', async () => {
      // Arrange
      const mockDoctypes = [
        {
          name: 'User',
          custom_fields: [
            { fieldname: 'email', fieldtype: 'Data' },
            { fieldname: 'first_name', fieldtype: 'Data' },
            { fieldname: 'last_name', fieldtype: 'Data' },
            { fieldname: 'enabled', fieldtype: 'Check' },
            { fieldname: 'user_type', fieldtype: 'Link' }
          ]
        },
        {
          name: 'Role',
          custom_fields: [
            { fieldname: 'name', fieldtype: 'Data' },
            { fieldname: 'disabled', fieldtype: 'Check' },
            { fieldname: 'desk_access', fieldtype: 'Check' }
          ]
        }
      ];

      mockErpNextClient.get.mockResolvedValue({ data: mockDoctypes });

      // Act
      const result = await service.validateSchemaCompatibility();

      // Assert
      expect(result.compatible).toBe(true);
      expect(result.issues).toHaveLength(0);
      expect(result.recommendations).toHaveLength(0);
      expect(mockErpNextClient.get).toHaveBeenCalledWith('DocType', {
        fields: ['name', 'custom_fields'],
        filters: [['custom', '=', 1]]
      });
    });

    it('should detect missing required fields', async () => {
      // Arrange
      const mockDoctypes = [
        {
          name: 'User',
          custom_fields: [
            { fieldname: 'email', fieldtype: 'Data' },
            { fieldname: 'first_name', fieldtype: 'Data' }
            // Missing required fields: last_name, enabled, user_type
          ]
        }
      ];

      mockErpNextClient.get.mockResolvedValue({ data: mockDoctypes });

      // Act
      const result = await service.validateSchemaCompatibility();

      // Assert
      expect(result.compatible).toBe(false);
      expect(result.issues).toHaveLength(3);
      expect(result.issues.map(i => i.field)).toEqual([
        'User.last_name',
        'User.enabled',
        'User.user_type'
      ]);
      expect(result.issues.every(i => i.type === 'missing')).toBe(true);
      expect(result.issues.every(i => i.severity === 'error')).toBe(true);
    });

    it('should detect field type mismatches', async () => {
      // Arrange
      const mockDoctypes = [
        {
          name: 'User',
          custom_fields: [
            { fieldname: 'email', fieldtype: 'Data' },
            { fieldname: 'first_name', fieldtype: 'Data' },
            { fieldname: 'last_name', fieldtype: 'Data' },
            { fieldname: 'enabled', fieldtype: 'Data' }, // Should be Check
            { fieldname: 'user_type', fieldtype: 'Data' } // Should be Link
          ]
        }
      ];

      mockErpNextClient.get.mockResolvedValue({ data: mockDoctypes });

      // Act
      const result = await service.validateSchemaCompatibility();

      // Assert
      expect(result.compatible).toBe(true); // Still compatible, just warnings
      expect(result.issues).toHaveLength(2);
      expect(result.issues.map(i => i.field)).toEqual([
        'User.enabled',
        'User.user_type'
      ]);
      expect(result.issues.every(i => i.type === 'mismatch')).toBe(true);
      expect(result.issues.every(i => i.severity === 'warning')).toBe(true);
    });

    it('should detect missing doctypes', async () => {
      // Arrange
      const mockDoctypes = [
        {
          name: 'User',
          custom_fields: [
            { fieldname: 'email', fieldtype: 'Data' },
            { fieldname: 'first_name', fieldtype: 'Data' },
            { fieldname: 'last_name', fieldtype: 'Data' },
            { fieldname: 'enabled', fieldtype: 'Check' },
            { fieldname: 'user_type', fieldtype: 'Link' }
          ]
        }
        // Missing Role doctype
      ];

      mockErpNextClient.get.mockResolvedValue({ data: mockDoctypes });

      // Act
      const result = await service.validateSchemaCompatibility();

      // Assert
      expect(result.compatible).toBe(false);
      expect(result.issues).toHaveLength(1);
      expect(result.issues[0].field).toBe('Role');
      expect(result.issues[0].type).toBe('missing');
      expect(result.issues[0].severity).toBe('error');
    });

    it('should validate custom fields correctly', async () => {
      // Arrange
      const mockDoctypes = [
        {
          name: 'User',
          custom_fields: [
            { fieldname: 'email', fieldtype: 'Data' },
            { fieldname: 'first_name', fieldtype: 'Data' },
            { fieldname: 'last_name', fieldtype: 'Data' },
            { fieldname: 'enabled', fieldtype: 'Check' },
            { fieldname: 'user_type', fieldtype: 'Link' }
          ]
        },
        {
          name: 'Role',
          custom_fields: [
            { fieldname: 'name', fieldtype: 'Data' },
            { fieldname: 'disabled', fieldtype: 'Check' },
            { fieldname: 'desk_access', fieldtype: 'Check' }
          ]
        }
      ];

      mockErpNextClient.get.mockResolvedValue({ data: mockDoctypes });

      // Act
      const result = await service.validateSchemaCompatibility();

      // Assert
      expect(result.compatible).toBe(true);
      expect(result.issues).toHaveLength(0);
    });

    it('should handle API errors gracefully', async () => {
      // Arrange
      mockErpNextClient.get.mockRejectedValue(new Error('API Error'));

      // Act & Assert
      await expect(service.validateSchemaCompatibility()).rejects.toThrow('API Error');
    });
  });

  describe('syncSchema', () => {
    it('should sync schema successfully', async () => {
      // Arrange
      const mockValidationResult = {
        compatible: true,
        issues: [],
        recommendations: []
      };

      jest.spyOn(service as any, 'validateSchemaCompatibility').mockResolvedValue(mockValidationResult);
      jest.spyOn(service as any, 'syncDoctypes').mockResolvedValue([]);
      jest.spyOn(service as any, 'syncCustomFields').mockResolvedValue([]);
      jest.spyOn(service as any, 'syncPermissions').mockResolvedValue([]);

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.syncSchema();

      // Assert
      expect(result.success).toBe(true);
      expect(result.changes).toHaveLength(0);
      expect(result.errors).toHaveLength(0);
      expect(result.warnings).toHaveLength(0);
      expect(service['validateSchemaCompatibility']).toHaveBeenCalled();
      expect(service['syncDoctypes']).toHaveBeenCalled();
      expect(service['syncCustomFields']).toHaveBeenCalled();
      expect(service['syncPermissions']).toHaveBeenCalled();
      expect(cacheService.delete).toHaveBeenCalledWith('schema:*');
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'schema_synced',
        payload: expect.objectContaining({
          changes: [],
          errors: [],
          warnings: [],
          timestamp: expect.any(String),
          triggered_by: 'system'
        })
      });
    });

    it('should sync schema with changes', async () => {
      // Arrange
      const mockValidationResult = {
        compatible: true,
        issues: [],
        recommendations: []
      };

      const mockDoctypeChanges = [
        { type: 'create', doctype: 'NewDocType', field: 'name', description: 'Created new doctype' }
      ];

      const mockCustomFieldChanges = [
        { type: 'create', doctype: 'User', field: 'custom_field', description: 'Created custom field' }
      ];

      jest.spyOn(service as any, 'validateSchemaCompatibility').mockResolvedValue(mockValidationResult);
      jest.spyOn(service as any, 'syncDoctypes').mockResolvedValue(mockDoctypeChanges);
      jest.spyOn(service as any, 'syncCustomFields').mockResolvedValue(mockCustomFieldChanges);
      jest.spyOn(service as any, 'syncPermissions').mockResolvedValue([]);

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.syncSchema();

      // Assert
      expect(result.success).toBe(true);
      expect(result.changes).toHaveLength(2);
      expect(result.changes[0]).toEqual(mockDoctypeChanges[0]);
      expect(result.changes[1]).toEqual(mockCustomFieldChanges[0]);
      expect(result.errors).toHaveLength(0);
      expect(result.warnings).toHaveLength(0);
    });

    it('should handle sync errors', async () => {
      // Arrange
      const mockValidationResult = {
        compatible: true,
        issues: [],
        recommendations: []
      };

      jest.spyOn(service as any, 'validateSchemaCompatibility').mockResolvedValue(mockValidationResult);
      jest.spyOn(service as any, 'syncDoctypes').mockRejectedValue(new Error('Sync error'));
      jest.spyOn(service as any, 'syncCustomFields').mockResolvedValue([]);
      jest.spyOn(service as any, 'syncPermissions').mockResolvedValue([]);

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.syncSchema();

      // Assert
      expect(result.success).toBe(true); // Still success, but with errors
      expect(result.changes).toHaveLength(0);
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0].doctype).toBe('NewDocType');
      expect(result.errors[0].error).toBe('Sync error');
    });

    it('should skip validation when force option is used', async () => {
      // Arrange
      const mockValidationResult = {
        compatible: false,
        issues: [
          { type: 'missing', field: 'User.last_name', description: 'Required field missing', severity: 'error' }
        ],
        recommendations: ['Run bench migrate to update database schema']
      };

      jest.spyOn(service as any, 'validateSchemaCompatibility').mockResolvedValue(mockValidationResult);
      jest.spyOn(service as any, 'syncDoctypes').mockResolvedValue([]);
      jest.spyOn(service as any, 'syncCustomFields').mockResolvedValue([]);
      jest.spyOn(service as any, 'syncPermissions').mockResolvedValue([]);

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.syncSchema({ force: true });

      // Assert
      expect(result.success).toBe(true);
      expect(result.changes).toHaveLength(0);
      expect(result.errors).toHaveLength(0);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0]).toBe('Schema compatibility issues found, but force option was used');
    });

    it('should throw error when validation fails and force is not used', async () => {
      // Arrange
      const mockValidationResult = {
        compatible: false,
        issues: [
          { type: 'missing', field: 'User.last_name', description: 'Required field missing', severity: 'error' }
        ],
        recommendations: ['Run bench migrate to update database schema']
      };

      jest.spyOn(service as any, 'validateSchemaCompatibility').mockResolvedValue(mockValidationResult);

      // Act & Assert
      await expect(service.syncSchema()).rejects.toThrow('Schema compatibility issues found. Use force option to override.');
    });
  });

  describe('getCustomFields', () => {
    it('should get custom fields successfully', async () => {
      // Arrange
      const mockCustomFields = [
        {
          fieldname: 'custom_field_1',
          fieldtype: 'Data',
          label: 'Custom Field 1',
          options: '',
          reqd: false,
          unique: false,
          hidden: false
        },
        {
          fieldname: 'custom_field_2',
          fieldtype: 'Link',
          label: 'Custom Field 2',
          options: 'User',
          reqd: true,
          unique: true,
          hidden: false
        }
      ];

      mockErpNextClient.get.mockResolvedValue({ data: mockCustomFields });

      // Act
      const result = await service.getCustomFields('User');

      // Assert
      expect(result).toHaveLength(2);
      expect(result[0].fieldname).toBe('custom_field_1');
      expect(result[0].fieldtype).toBe('Data');
      expect(result[0].label).toBe('Custom Field 1');
      expect(result[0].reqd).toBe(false);
      expect(result[0].unique).toBe(false);
      expect(result[0].hidden).toBe(false);
      
      expect(result[1].fieldname).toBe('custom_field_2');
      expect(result[1].fieldtype).toBe('Link');
      expect(result[1].label).toBe('Custom Field 2');
      expect(result[1].options).toBe('User');
      expect(result[1].reqd).toBe(true);
      expect(result[1].unique).toBe(true);
      expect(result[1].hidden).toBe(false);
      
      expect(mockErpNextClient.get).toHaveBeenCalledWith('Custom Field', {
        filters: [['dt', '=', 'User']],
        fields: ['fieldname', 'fieldtype', 'label', 'options', 'reqd', 'unique', 'hidden']
      });
    });

    it('should return empty array when no custom fields', async () => {
      // Arrange
      mockErpNextClient.get.mockResolvedValue({ data: [] });

      // Act
      const result = await service.getCustomFields('User');

      // Assert
      expect(result).toHaveLength(0);
    });

    it('should handle API errors gracefully', async () => {
      // Arrange
      mockErpNextClient.get.mockRejectedValue(new Error('API Error'));

      // Act & Assert
      await expect(service.getCustomFields('User')).rejects.toThrow('API Error');
    });
  });

  describe('createCustomField', () => {
    it('should create custom field successfully', async () => {
      // Arrange
      const fieldData = {
        fieldname: 'test_field',
        fieldtype: 'Data',
        label: 'Test Field',
        options: '',
        reqd: false,
        unique: false,
        hidden: false
      };

      mockErpNextClient.insert.mockResolvedValue({ data: {} });

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      await service.createCustomField('User', fieldData);

      // Assert
      expect(mockErpNextClient.insert).toHaveBeenCalledWith('Custom Field', {
        dt: 'User',
        fieldname: 'test_field',
        fieldtype: 'Data',
        label: 'Test Field',
        options: '',
        reqd: 0,
        unique: 0,
        hidden: 0
      });
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'custom_field_created',
        payload: expect.objectContaining({
          doctype: 'User',
          field_data: fieldData
        })
      });
    });

    it('should handle boolean fields correctly', async () => {
      // Arrange
      const fieldData = {
        fieldname: 'test_bool',
        fieldtype: 'Check',
        label: 'Test Boolean',
        options: '',
        reqd: true,
        unique: false,
        hidden: true
      };

      mockErpNextClient.insert.mockResolvedValue({ data: {} });

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      await service.createCustomField('User', fieldData);

      // Assert
      expect(mockErpNextClient.insert).toHaveBeenCalledWith('Custom Field', {
        dt: 'User',
        fieldname: 'test_bool',
        fieldtype: 'Check',
        label: 'Test Boolean',
        options: '',
        reqd: 1,
        unique: 0,
        hidden: 1
      });
    });

    it('should handle API errors gracefully', async () => {
      // Arrange
      const fieldData = {
        fieldname: 'test_field',
        fieldtype: 'Data',
        label: 'Test Field',
        options: '',
        reqd: false,
        unique: false,
        hidden: false
      };

      mockErpNextClient.insert.mockRejectedValue(new Error('API Error'));

      // Act & Assert
      await expect(service.createCustomField('User', fieldData)).rejects.toThrow('API Error');
    });
  });

  describe('updateCustomField', () => {
    it('should update custom field successfully', async () => {
      // Arrange
      const existingField = {
        name: 'test_field',
        fieldname: 'test_field',
        fieldtype: 'Data',
        label: 'Test Field',
        options: '',
        reqd: 0,
        unique: 0,
        hidden: 0
      };

      const updateData = {
        fieldtype: 'Link',
        label: 'Updated Test Field',
        options: 'User',
        reqd: true,
        unique: true,
        hidden: false
      };

      mockErpNextClient.get.mockResolvedValue({ data: existingField });
      mockErpNextClient.update.mockResolvedValue({ data: {} });

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      await service.updateCustomField('User', 'test_field', updateData);

      // Assert
      expect(mockErpNextClient.update).toHaveBeenCalledWith('Custom Field', 'test_field', {
        fieldtype: 'Link',
        label: 'Updated Test Field',
        options: 'User',
        reqd: 1,
        unique: 1,
        hidden: 0
      });
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'custom_field_updated',
        payload: expect.objectContaining({
          doctype: 'User',
          fieldname: 'test_field',
          field_data: updateData
        })
      });
    });

    it('should throw error when custom field not found', async () => {
      // Arrange
      const updateData = {
        fieldtype: 'Data',
        label: 'Updated Field',
        options: '',
        reqd: false,
        unique: false,
        hidden: false
      };

      mockErpNextClient.get.mockRejectedValue(new Error('Not found'));

      // Act & Assert
      await expect(service.updateCustomField('User', 'nonexistent', updateData)).rejects.toThrow('Custom field nonexistent not found for User');
    });

    it('should handle API errors gracefully', async () => {
      // Arrange
      const existingField = {
        name: 'test_field',
        fieldname: 'test_field',
        fieldtype: 'Data',
        label: 'Test Field',
        options: '',
        reqd: 0,
        unique: 0,
        hidden: 0
      };

      const updateData = {
        fieldtype: 'Link',
        label: 'Updated Field',
        options: 'User',
        reqd: false,
        unique: false,
        hidden: false
      };

      mockErpNextClient.get.mockResolvedValue({ data: existingField });
      mockErpNextClient.update.mockRejectedValue(new Error('API Error'));

      // Act & Assert
      await expect(service.updateCustomField('User', 'test_field', updateData)).rejects.toThrow('API Error');
    });
  });

  describe('deleteCustomField', () => {
    it('should delete custom field successfully', async () => {
      // Arrange
      const existingField = {
        name: 'test_field',
        fieldname: 'test_field',
        fieldtype: 'Data',
        label: 'Test Field',
        options: '',
        reqd: 0,
        unique: 0,
        hidden: 0
      };

      mockErpNextClient.get.mockResolvedValue({ data: existingField });
      mockErpNextClient.delete.mockResolvedValue(undefined);

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      await service.deleteCustomField('User', 'test_field');

      // Assert
      expect(mockErpNextClient.delete).toHaveBeenCalledWith('Custom Field', 'test_field');
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'custom_field_deleted',
        payload: expect.objectContaining({
          doctype: 'User',
          fieldname: 'test_field'
        })
      });
    });

    it('should throw error when custom field not found', async () => {
      // Arrange
      mockErpNextClient.get.mockRejectedValue(new Error('Not found'));

      // Act & Assert
      await expect(service.deleteCustomField('User', 'nonexistent')).rejects.toThrow('Custom field nonexistent not found for User');
    });

    it('should handle API errors gracefully', async () => {
      // Arrange
      const existingField = {
        name: 'test_field',
        fieldname: 'test_field',
        fieldtype: 'Data',
        label: 'Test Field',
        options: '',
        reqd: 0,
        unique: 0,
        hidden: 0
      };

      mockErpNextClient.get.mockResolvedValue({ data: existingField });
      mockErpNextClient.delete.mockRejectedValue(new Error('API Error'));

      // Act & Assert
      await expect(service.deleteCustomField('User', 'test_field')).rejects.toThrow('API Error');
    });
  });

  describe('runMigration', () => {
    it('should run migration successfully', async () => {
      // Arrange
      const mockMigrationStatus = {
        apps: [
          { name: 'erpnext', version: '15.33.0', status: 'up-to-date', pendingCount: 0 },
          { name: 'frappe', version: '15.33.0', status: 'up-to-date', pendingCount: 0 }
        ],
        overall: 'up-to-date'
      };

      jest.spyOn(service as any, 'getMigrationStatus').mockResolvedValue(mockMigrationStatus);
      jest.spyOn(service as any, 'executeMigration').mockResolvedValue(undefined);

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.runMigration();

      // Assert
      expect(result.success).toBe(true);
      expect(result.migrations).toHaveLength(2);
      expect(result.migrations[0].app).toBe('erpnext');
      expect(result.migrations[0].status).toBe('up-to-date');
      expect(result.migrations[0].changes).toHaveLength(0);
      expect(result.errors).toHaveLength(0);
      expect(result.overall).toBe('up-to-date');
    });

    it('should run migration with pending migrations', async () => {
      // Arrange
      const mockMigrationStatus = {
        apps: [
          { name: 'erpnext', version: '15.33.0', status: 'pending-migrations', pendingCount: 2 },
          { name: 'frappe', version: '15.33.0', status: 'up-to-date', pendingCount: 0 }
        ],
        overall: 'pending-migrations'
      };

      const mockMigrations = [
        { app: 'erpnext', version: '1.0.0', status: 'completed', changes: ['Updated schema'] },
        { app: 'erpnext', version: '1.1.0', status: 'completed', changes: ['Added new fields'] }
      ];

      jest.spyOn(service as any, 'getMigrationStatus').mockResolvedValue(mockMigrationStatus);
      jest.spyOn(service as any, 'executeMigration').mockResolvedValue(undefined);
      jest.spyOn(service as any, 'getPendingMigrations').mockResolvedValue([
        { version: '1.0.0', changes: ['Updated schema'] },
        { version: '1.1.0', changes: ['Added new fields'] }
      ]);

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.runMigration();

      // Assert
      expect(result.success).toBe(true);
      expect(result.migrations).toHaveLength(2);
      expect(result.migrations[0].status).toBe('completed');
      expect(result.migrations[0].changes).toEqual(['Updated schema']);
      expect(result.errors).toHaveLength(0);
      expect(result.overall).toBe('up-to-date');
    });

    it('should handle migration errors', async () => {
      // Arrange
      const mockMigrationStatus = {
        apps: [
          { name: 'erpnext', version: '15.33.0', status: 'pending-migrations', pendingCount: 1 },
          { name: 'frappe', version: '15.33.0', status: 'up-to-date', pendingCount: 0 }
        ],
        overall: 'pending-migrations'
      };

      jest.spyOn(service as any, 'getMigrationStatus').mockResolvedValue(mockMigrationStatus);
      jest.spyOn(service as any, 'executeMigration').mockRejectedValue(new Error('Migration failed'));
      jest.spyOn(service as any, 'getPendingMigrations').mockResolvedValue([
        { version: '1.0.0', changes: ['Updated schema'] }
      ]);

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.runMigration();

      // Assert
      expect(result.success).toBe(true); // Still success, but with errors
      expect(result.migrations).toHaveLength(1);
      expect(result.migrations[0].status).toBe('failed');
      expect(result.errors).toHaveLength(1);
      expect(result.errors[0]).toBe('Migration failed');
      expect(result.overall).toBe('error');
    });

    it('should run migration for specific apps', async () => {
      // Arrange
      const mockMigrationStatus = {
        apps: [
          { name: 'erpnext', version: '15.33.0', status: 'up-to-date', pendingCount: 0 },
          { name: 'frappe', version: '15.33.0', status: 'up-to-date', pendingCount: 0 }
        ],
        overall: 'up-to-date'
      };

      jest.spyOn(service as any, 'getMigrationStatus').mockResolvedValue(mockMigrationStatus);
      jest.spyOn(service as any, 'executeMigration').mockResolvedValue(undefined);

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.runMigration({ specificApps: ['erpnext'] });

      // Assert
      expect(result.success).toBe(true);
      expect(result.migrations).toHaveLength(1);
      expect(result.migrations[0].app).toBe('erpnext');
      expect(result.errors).toHaveLength(0);
    });

    it('should handle dry run mode', async () => {
      // Arrange
      const mockMigrationStatus = {
        apps: [
          { name: 'erpnext', version: '15.33.0', status: 'pending-migrations', pendingCount: 1 },
          { name: 'frappe', version: '15.33.0', status: 'up-to-date', pendingCount: 0 }
        ],
        overall: 'pending-migrations'
      };

      jest.spyOn(service as any, 'getMigrationStatus').mockResolvedValue(mockMigrationStatus);
      // Don't execute actual migrations in dry run

      jest.spyOn(eventBus, 'publishUserEvent').mockResolvedValue(undefined);
      jest.spyOn(cacheService, 'delete').mockResolvedValue(true);

      // Act
      const result = await service.runMigration({ dryRun: true });

      // Assert
      expect(result.success).toBe(true);
      expect(result.migrations).toHaveLength(1);
      expect(result.migrations[0].status).toBe('pending');
      expect(result.errors).toHaveLength(0);
      expect(result.overall).toBe('pending-migrations');
    });
  });

  describe('getMigrationStatus', () => {
    it('should get migration status successfully', async () => {
      // Arrange
      const mockApps = ['erpnext', 'frappe'];
      const mockAppInfo = {
        name: 'erpnext',
        version: '15.33.0',
        description: 'ERPNext Application'
      };

      mockErpNextClient.call.mockResolvedValue(mockApps);
      mockErpNextClient.call
        .mockResolvedValueOnce({ data: { name: 'erpnext', version: '15.33.0', description: 'ERPNext Application' } })
        .mockResolvedValueOnce({ data: [] }) // No pending migrations for erpnext
        .mockResolvedValueOnce({ data: { name: 'frappe', version: '15.33.0', description: 'Frappe Framework' } })
        .mockResolvedValueOnce({ data: [] }); // No pending migrations for frappe

      // Act
      const result = await service.getMigrationStatus();

      // Assert
      expect(result.apps).toHaveLength(2);
      expect(result.apps[0].name).toBe('erpnext');
      expect(result.apps[0].version).toBe('15.33.0');
      expect(result.apps[0].status).toBe('up-to-date');
      expect(result.apps[0].pendingCount).toBe(0);
      expect(result.apps[1].name).toBe('frappe');
      expect(result.apps[1].version).toBe('15.33.0');
      expect(result.apps[1].status).toBe('up-to-date');
      expect(result.apps[1].pendingCount).toBe(0);
      expect(result.overall).toBe('up-to-date');
    });

    it('should detect pending migrations', async () => {
      // Arrange
      const mockApps = ['erpnext', 'frappe'];
      const mockPendingMigrations = [
        { version: '1.0.0', changes: ['Updated schema'] },
        { version: '1.1.0', changes: ['Added new fields'] }
      ];

      mockErpNextClient.call.mockResolvedValue(mockApps);
      mockErpNextClient.call
        .mockResolvedValueOnce({ data: { name: 'erpnext', version: '15.33.0', description: 'ERPNext Application' } })
        .mockResolvedValueOnce({ data: mockPendingMigrations }) // Pending migrations for erpnext
        .mockResolvedValueOnce({ data: { name: 'frappe', version: '15.33.0', description: 'Frappe Framework' } })
        .mockResolvedValueOnce({ data: [] }); // No pending migrations for frappe

      // Act
      const result = await service.getMigrationStatus();

      // Assert
      expect(result.apps).toHaveLength(2);
      expect(result.apps[0].name).toBe('erpnext');
      expect(result.apps[0].status).toBe('pending-migrations');
      expect(result.apps[0].pendingCount).toBe(2);
      expect(result.apps[1].name).toBe('frappe');
      expect(result.apps[1].status).toBe('up-to-date');
      expect(result.apps[1].pendingCount).toBe(0);
      expect(result.overall).toBe('pending-migrations');
    });

    it('should handle API errors gracefully', async () => {
      // Arrange
      mockErpNextClient.call.mockRejectedValue(new Error('API Error'));

      // Act & Assert
      await expect(service.getMigrationStatus()).rejects.toThrow('API Error');
    });
  });

  describe('Utility Methods', () => {
    it('should extract fields from schema correctly', () => {
      // Arrange
      const schema = {
        fields: [
          { fieldname: 'email', fieldtype: 'Data' },
          { fieldname: 'first_name', fieldtype: 'Data' },
          { fieldname: 'last_name', fieldtype: 'Data' }
        ]
      };

      // Act
      const result = (service as any).extractFieldsFromSchema(schema);

      // Assert
      expect(result).toEqual(['email', 'first_name', 'last_name']);
    });

    it('should handle empty schema', () => {
      // Arrange
      const schema = {
        fields: []
      };

      // Act
      const result = (service as any).extractFieldsFromSchema(schema);

      // Assert
      expect(result).toEqual([]);
    });

    it('should get required fields correctly', () => {
      // Act
      const userFields = (service as any).getRequiredFields('User');
      const roleFields = (service as any).getRequiredFields('Role');

      // Assert
      expect(userFields).toEqual(['email', 'first_name', 'enabled', 'user_type']);
      expect(roleFields).toEqual(['name', 'disabled', 'desk_access']);
    });

    it('should get field types correctly', () => {
      // Act
      const userFieldTypes = (service as any).getFieldTypes('User');
      const roleFieldTypes = (service as any).getFieldTypes('Role');

      // Assert
      expect(userFieldTypes).toEqual({
        email: 'Data',
        first_name: 'Data',
        enabled: 'Check',
        user_type: 'Link',
        two_factor_auth: 'Check'
      });
      expect(roleFieldTypes).toEqual({
        name: 'Data',
        disabled: 'Check',
        desk_access: 'Check'
      });
    });

    it('should get field type from schema correctly', () => {
      // Arrange
      const schema = {
        fields: [
          { fieldname: 'email', fieldtype: 'Data' },
          { fieldname: 'first_name', fieldtype: 'Data' },
          { fieldname: 'enabled', fieldtype: 'Check' }
        ]
      };

      // Act
      const emailType = (service as any).getFieldTypeFromSchema(schema, 'email');
      const enabledType = (service as any).getFieldTypeFromSchema(schema, 'enabled');
      const missingType = (service as any).getFieldTypeFromSchema(schema, 'nonexistent');

      // Assert
      expect(emailType).toBe('Data');
      expect(enabledType).toBe('Check');
      expect(missingType).toBe('Unknown');
    });
  });
});
