import { Test, TestingModule } from '@nestjs/testing';
import { AdvancedDataValidationService } from '../data-validation-advanced.service';
import { ConfigService } from '@nestjs/config';
import { ErpNextClientService } from '../../erpnext/erpnext-client.service';
import { EventBusService } from '../../../events/event-bus.service';
import { CacheService } from '../cache.service';

describe('AdvancedDataValidationService', () => {
  let service: AdvancedDataValidationService;
  let configService: jest.Mocked<ConfigService>;
  let erpNextClient: jest.Mocked<ErpNextClientService>;
  let eventBus: jest.Mocked<EventBusService>;
  let cacheService: jest.Mocked<CacheService>;

  beforeEach(async () => {
    const mockConfigService = {
      get: jest.fn(),
    };
    const mockErpNextClient = {
      insert: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      get: jest.fn(),
      get_list: jest.fn(),
    };
    const mockEventBus = {
      publishUserEvent: jest.fn(),
      subscribe: jest.fn(),
    };
    const mockCacheService = {
      get: jest.fn(),
      set: jest.fn(),
      delete: jest.fn(),
      clear: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdvancedDataValidationService,
        {
          provide: ConfigService,
          useValue: mockConfigService,
        },
        {
          provide: ErpNextClientService,
          useValue: mockErpNextClient,
        },
        {
          provide: EventBusService,
          useValue: mockEventBus,
        },
        {
          provide: CacheService,
          useValue: mockCacheService,
        },
      ],
    }).compile();

    service = module.get<AdvancedDataValidationService>(AdvancedDataValidationService);
    configService = module.get(ConfigService);
    erpNextClient = module.get(ErpNextClientService);
    eventBus = module.get(EventBusService);
    cacheService = module.get(CacheService);
  });

  describe('onModuleInit', () => {
    it('should initialize service successfully', async () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      
      await service.onModuleInit();
      
      expect(consoleSpy).toHaveBeenCalledWith('Advanced Data Validation Service initialized');
      expect(eventBus.subscribe).toHaveBeenCalledTimes(5); // 5 event listeners
      
      consoleSpy.mockRestore();
    });
  });

  describe('validateData', () => {
    it('should validate user data successfully', async () => {
      const validationRequest = {
        entityType: 'User',
        data: {
          email: 'test@example.com',
          first_name: 'Test',
          last_name: 'User',
          role: 'Sales User',
          enabled: true
        },
        rules: ['required', 'email_format', 'role_validation'],
        options: {
          strictMode: true,
          skipWarnings: false,
          returnScore: true
        },
        userId: 'test-user',
        correlationId: 'test-correlation'
      };

      const result = await service.validateData(validationRequest);

      expect(result).toBeDefined();
      expect(result.isValid).toBe(true);
      expect(result.score).toBeGreaterThan(80);
      expect(result.errors).toHaveLength(0);
      expect(result.warnings).toHaveLength(0);
      expect(result.validatedFields).toContain('email');
      expect(result.validatedFields).toContain('first_name');
      expect(result.validatedFields).toContain('last_name');
    });

    it('should detect validation errors', async () => {
      const validationRequest = {
        entityType: 'User',
        data: {
          email: 'invalid-email', // Invalid email format
          first_name: '', // Required field missing
          last_name: 'User',
          role: 'Invalid Role', // Invalid role
          enabled: 'not-boolean' // Invalid type
        },
        rules: ['required', 'email_format', 'role_validation', 'type_validation'],
        options: {
          strictMode: true,
          skipWarnings: false
        },
        userId: 'test-user'
      };

      const result = await service.validateData(validationRequest);

      expect(result.isValid).toBe(false);
      expect(result.score).toBeLessThan(50);
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors.some(error => error.field === 'email')).toBe(true);
      expect(result.errors.some(error => error.field === 'first_name')).toBe(true);
      expect(result.errors.some(error => error.field === 'role')).toBe(true);
    });

    it('should handle cross-field validation', async () => {
      const validationRequest = {
        entityType: 'User',
        data: {
          email: 'test@example.com',
          confirm_email: 'different@example.com', // Mismatched emails
          password: 'password123',
          confirm_password: 'different123', // Mismatched passwords
          first_name: 'Test',
          last_name: 'User'
        },
        rules: ['required', 'email_format', 'password_confirmation', 'email_confirmation'],
        options: {
          strictMode: true
        },
        userId: 'test-user'
      };

      const result = await service.validateData(validationRequest);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => error.code === 'EMAIL_MISMATCH')).toBe(true);
      expect(result.errors.some(error => error.code === 'PASSWORD_MISMATCH')).toBe(true);
    });

    it('should apply custom validation rules', async () => {
      const validationRequest = {
        entityType: 'User',
        data: {
          email: 'test@company.com',
          first_name: 'Test',
          last_name: 'User',
          phone: '+1234567890'
        },
        rules: ['required', 'email_format'],
        customRules: [
          {
            id: 'company_email_only',
            name: 'Company Email Only',
            field: 'email',
            type: 'pattern' as const,
            rule: '^[\\w\\.-]+@company\\.com$',
            errorMessage: 'Only company email addresses are allowed',
            severity: 'error' as const,
            priority: 1
          },
          {
            id: 'phone_format',
            name: 'Phone Format',
            field: 'phone',
            type: 'pattern' as const,
            rule: '^\\+\\d{10,15}$',
            errorMessage: 'Phone must be in international format',
            severity: 'warning' as const,
            priority: 2
          }
        ],
        options: {
          strictMode: true
        },
        userId: 'test-user'
      };

      const result = await service.validateData(validationRequest);

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
      expect(result.warnings).toHaveLength(0);
    });

    it('should handle business rule validation', async () => {
      const validationRequest = {
        entityType: 'User',
        data: {
          email: 'test@example.com',
          first_name: 'Test',
          last_name: 'User',
          role: 'System Manager',
          department: 'IT'
        },
        rules: ['required', 'business_rules'],
        businessRules: [
          {
            id: 'system_manager_it_only',
            name: 'System Manager IT Only',
            condition: 'role === "System Manager" && department !== "IT"',
            action: 'reject',
            errorMessage: 'System Manager role can only be assigned to IT department',
            severity: 'error' as const
          }
        ],
        options: {
          strictMode: true
        },
        userId: 'test-user'
      };

      const result = await service.validateData(validationRequest);

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should calculate validation score', async () => {
      const validationRequest = {
        entityType: 'User',
        data: {
          email: 'test@example.com',
          first_name: 'Test',
          last_name: 'User',
          role: 'Sales User',
          phone: '', // Missing phone (warning)
          department: 'Sales'
        },
        rules: ['required', 'email_format', 'role_validation'],
        options: {
          strictMode: false,
          returnScore: true,
          scoreWeights: {
            required: 40,
            format: 30,
            business: 20,
            security: 10
          }
        },
        userId: 'test-user'
      };

      const result = await service.validateData(validationRequest);

      expect(result.isValid).toBe(true);
      expect(result.score).toBeGreaterThan(70);
      expect(result.scoreBreakdown).toBeDefined();
      expect(result.scoreBreakdown.required).toBe(40);
      expect(result.scoreBreakdown.format).toBe(30);
    });
  });

  describe('validateBulkData', () => {
    it('should validate bulk data successfully', async () => {
      const bulkValidationRequest = {
        entityType: 'User',
        data: [
          {
            email: 'user1@example.com',
            first_name: 'User',
            last_name: 'One',
            role: 'Sales User'
          },
          {
            email: 'user2@example.com',
            first_name: 'User',
            last_name: 'Two',
            role: 'Sales User'
          },
          {
            email: 'user3@example.com',
            first_name: 'User',
            last_name: 'Three',
            role: 'Sales User'
          }
        ],
        rules: ['required', 'email_format', 'role_validation'],
        options: {
          batchSize: 2,
          maxConcurrent: 2,
          stopOnError: false,
          returnIndividualResults: true
        },
        userId: 'test-user'
      };

      const result = await service.validateBulkData(bulkValidationRequest);

      expect(result).toBeDefined();
      expect(result.totalRecords).toBe(3);
      expect(result.validRecords).toBe(3);
      expect(result.invalidRecords).toBe(0);
      expect(result.warningRecords).toBe(0);
      expect(result.overallScore).toBeGreaterThan(80);
      expect(result.individualResults).toHaveLength(3);
      expect(result.individualResults.every(r => r.isValid)).toBe(true);
    });

    it('should handle bulk validation with errors', async () => {
      const bulkValidationRequest = {
        entityType: 'User',
        data: [
          {
            email: 'valid@example.com',
            first_name: 'Valid',
            last_name: 'User',
            role: 'Sales User'
          },
          {
            email: 'invalid-email', // Invalid email
            first_name: 'Invalid',
            last_name: '',
            role: 'Invalid Role'
          },
          {
            email: 'another@example.com',
            first_name: 'Another',
            last_name: 'User',
            role: 'Sales User'
          }
        ],
        rules: ['required', 'email_format', 'role_validation'],
        options: {
          batchSize: 2,
          stopOnError: false,
          returnIndividualResults: true
        },
        userId: 'test-user'
      };

      const result = await service.validateBulkData(bulkValidationRequest);

      expect(result.totalRecords).toBe(3);
      expect(result.validRecords).toBe(2);
      expect(result.invalidRecords).toBe(1);
      expect(result.overallScore).toBeLessThan(80);
      expect(result.individualResults).toHaveLength(3);
      expect(result.individualResults[0].isValid).toBe(true);
      expect(result.individualResults[1].isValid).toBe(false);
      expect(result.individualResults[2].isValid).toBe(true);
    });

    it('should handle batch processing', async () => {
      const data = Array.from({ length: 10 }, (_, i) => ({
        email: `user${i + 1}@example.com`,
        first_name: `User${i + 1}`,
        last_name: `Test${i + 1}`,
        role: 'Sales User'
      }));

      const bulkValidationRequest = {
        entityType: 'User',
        data,
        rules: ['required', 'email_format'],
        options: {
          batchSize: 3,
          maxConcurrent: 2,
          returnIndividualResults: true
        },
        userId: 'test-user'
      };

      const result = await service.validateBulkData(bulkValidationRequest);

      expect(result.totalRecords).toBe(10);
      expect(result.validRecords).toBe(10);
      expect(result.invalidRecords).toBe(0);
      expect(result.processingTime).toBeGreaterThan(0);
    });

    it('should stop on error when configured', async () => {
      const bulkValidationRequest = {
        entityType: 'User',
        data: [
          {
            email: 'valid@example.com',
            first_name: 'Valid',
            last_name: 'User',
            role: 'Sales User'
          },
          {
            email: 'invalid-email',
            first_name: 'Invalid',
            last_name: '',
            role: 'Invalid Role'
          },
          {
            email: 'another@example.com',
            first_name: 'Another',
            last_name: 'User',
            role: 'Sales User'
          }
        ],
        rules: ['required', 'email_format'],
        options: {
          stopOnError: true,
          returnIndividualResults: true
        },
        userId: 'test-user'
      };

      const result = await service.validateBulkData(bulkValidationRequest);

      expect(result.totalRecords).toBe(2); // Should stop after second record
      expect(result.validRecords).toBe(1);
      expect(result.invalidRecords).toBe(1);
      expect(result.stoppedOnError).toBe(true);
    });
  });

  describe('createValidationRule', () => {
    it('should create validation rule successfully', async () => {
      const ruleRequest = {
        name: 'Custom Email Domain',
        description: 'Only allow specific email domains',
        entityType: 'User',
        field: 'email',
        type: 'pattern' as const,
        rule: '^[\\w\\.-]+@(example\\.com|company\\.org)$',
        errorMessage: 'Only example.com or company.org email addresses are allowed',
        severity: 'error' as const,
        priority: 1,
        isActive: true,
        isPublic: false,
        tags: {
          category: 'email',
          type: 'security'
        },
        createdBy: 'test-user'
      };

      const result = await service.createValidationRule(ruleRequest);

      expect(result).toBeDefined();
      expect(result.name).toBe('Custom Email Domain');
      expect(result.entityType).toBe('User');
      expect(result.field).toBe('email');
      expect(result.type).toBe('pattern');
      expect(result.isActive).toBe(true);
      expect(result.createdBy).toBe('test-user');
      expect(erpNextClient.insert).toHaveBeenCalledWith('Validation Rule', expect.any(Object));
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'validation_rule_created',
        payload: expect.objectContaining({
          rule: expect.objectContaining({
            name: 'Custom Email Domain'
          })
        })
      });
    });

    it('should validate rule configuration', async () => {
      const invalidRuleRequest = {
        name: 'Invalid Rule',
        description: 'Rule with invalid configuration',
        entityType: 'User',
        field: 'email',
        type: 'pattern' as const,
        rule: '[invalid-regex', // Invalid regex pattern
        errorMessage: 'Error message',
        severity: 'error' as const,
        priority: 1,
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'test-user'
      };

      await expect(service.createValidationRule(invalidRuleRequest)).rejects.toThrow('Invalid regex pattern');
    });
  });

  describe('getValidationRules', () => {
    it('should return filtered validation rules', async () => {
      // Create some validation rules first
      const rules = [];
      for (let i = 0; i < 5; i++) {
        const rule = await service.createValidationRule({
          name: `Test Rule ${i}`,
          description: `Test rule ${i}`,
          entityType: i % 2 === 0 ? 'User' : 'Role',
          field: 'email',
          type: 'pattern' as const,
          rule: '^[\\w\\.-]+@[\\w\\.-]+\\.[a-zA-Z]{2,}$',
          errorMessage: 'Invalid email format',
          severity: i % 2 === 0 ? 'error' as const : 'warning' as const,
          priority: 1,
          isActive: i % 2 === 0,
          isPublic: false,
          tags: {},
          createdBy: 'test-user'
        });
        rules.push(rule);
      }

      const result = await service.getValidationRules({
        entityType: 'User',
        isActive: true,
        severity: 'error'
      });

      expect(result.rules).toHaveLength(2);
      expect(result.total).toBe(2);
      result.rules.forEach(rule => {
        expect(rule.entityType).toBe('User');
        expect(rule.isActive).toBe(true);
        expect(rule.severity).toBe('error');
      });
    });

    it('should handle pagination', async () => {
      // Create many rules
      for (let i = 0; i < 25; i++) {
        await service.createValidationRule({
          name: `Test Rule ${i}`,
          description: `Test rule ${i}`,
          entityType: 'User',
          field: 'email',
          type: 'pattern' as const,
          rule: '^[\\w\\.-]+@[\\w\\.-]+\\.[a-zA-Z]{2,}$',
          errorMessage: 'Invalid email format',
          severity: 'error' as const,
          priority: 1,
          isActive: true,
          isPublic: false,
          tags: {},
          createdBy: 'test-user'
        });
      }

      const result = await service.getValidationRules({
        createdBy: 'test-user',
        pagination: {
          offset: 0,
          limit: 10
        }
      });

      expect(result.rules).toHaveLength(10);
      expect(result.total).toBe(25);
      expect(result.hasMore).toBe(true);
    });
  });

  describe('updateValidationRule', () => {
    it('should update validation rule successfully', async () => {
      const rule = await service.createValidationRule({
        name: 'Original Rule',
        description: 'Original description',
        entityType: 'User',
        field: 'email',
        type: 'pattern' as const,
        rule: '^[\\w\\.-]+@[\\w\\.-]+\\.[a-zA-Z]{2,}$',
        errorMessage: 'Invalid email format',
        severity: 'error' as const,
        priority: 1,
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'test-user'
      });

      const updates = {
        name: 'Updated Rule',
        description: 'Updated description',
        severity: 'warning' as const,
        isActive: false
      };

      const result = await service.updateValidationRule(rule.id, updates);

      expect(result.name).toBe('Updated Rule');
      expect(result.description).toBe('Updated description');
      expect(result.severity).toBe('warning');
      expect(result.isActive).toBe(false);
      expect(result.updatedAt).toBeDefined();
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'validation_rule_updated',
        payload: expect.objectContaining({
          rule: expect.objectContaining({
            name: 'Updated Rule'
          })
        })
      });
    });

    it('should throw error for non-existent rule', async () => {
      await expect(service.updateValidationRule('non-existent-id', {})).rejects.toThrow('Validation rule not found');
    });
  });

  describe('deleteValidationRule', () => {
    it('should delete validation rule successfully', async () => {
      const rule = await service.createValidationRule({
        name: 'Test Rule',
        description: 'Test rule deletion',
        entityType: 'User',
        field: 'email',
        type: 'pattern' as const,
        rule: '^[\\w\\.-]+@[\\w\\.-]+\\.[a-zA-Z]{2,}$',
        errorMessage: 'Invalid email format',
        severity: 'error' as const,
        priority: 1,
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'test-user'
      });

      await service.deleteValidationRule(rule.id);

      await expect(service.getValidationRules({ id: rule.id })).rejects.toThrow('Validation rule not found');
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'validation_rule_deleted',
        payload: expect.objectContaining({
          ruleId: rule.id
        })
      });
    });

    it('should throw error for non-existent rule', async () => {
      await expect(service.deleteValidationRule('non-existent-id')).rejects.toThrow('Validation rule not found');
    });
  });

  describe('getValidationHistory', () => {
    it('should return validation history', async () => {
      // Perform some validations first
      await service.validateData({
        entityType: 'User',
        data: {
          email: 'test@example.com',
          first_name: 'Test',
          last_name: 'User'
        },
        rules: ['required', 'email_format'],
        options: {},
        userId: 'test-user'
      });

      await service.validateData({
        entityType: 'User',
        data: {
          email: 'invalid-email',
          first_name: 'Test',
          last_name: 'User'
        },
        rules: ['required', 'email_format'],
        options: {},
        userId: 'test-user'
      });

      const history = await service.getValidationHistory({
        entityType: 'User',
        userId: 'test-user'
      });

      expect(history).toBeDefined();
      expect(history.validations).toHaveLength(2);
      expect(history.total).toBe(2);
      history.validations.forEach(validation => {
        expect(validation.entityType).toBe('User');
        expect(validation.userId).toBe('test-user');
      });
    });

    it('should filter validation history by status', async () => {
      // Perform validations with different results
      await service.validateData({
        entityType: 'User',
        data: {
          email: 'valid@example.com',
          first_name: 'Test',
          last_name: 'User'
        },
        rules: ['required', 'email_format'],
        options: {},
        userId: 'test-user'
      });

      await service.validateData({
        entityType: 'User',
        data: {
          email: 'invalid-email',
          first_name: 'Test',
          last_name: 'User'
        },
        rules: ['required', 'email_format'],
        options: {},
        userId: 'test-user'
      });

      const validHistory = await service.getValidationHistory({
        entityType: 'User',
        userId: 'test-user',
        isValid: true
      });

      const invalidHistory = await service.getValidationHistory({
        entityType: 'User',
        userId: 'test-user',
        isValid: false
      });

      expect(validHistory.validations).toHaveLength(1);
      expect(validHistory.validations[0].isValid).toBe(true);

      expect(invalidHistory.validations).toHaveLength(1);
      expect(invalidHistory.validations[0].isValid).toBe(false);
    });
  });

  describe('getStatistics', () => {
    it('should return statistics for time range', async () => {
      // Create some validation rules and perform validations
      for (let i = 0; i < 5; i++) {
        await service.createValidationRule({
          name: `Test Rule ${i}`,
          description: `Test rule ${i}`,
          entityType: i % 2 === 0 ? 'User' : 'Role',
          field: 'email',
          type: 'pattern' as const,
          rule: '^[\\w\\.-]+@[\\w\\.-]+\\.[a-zA-Z]{2,}$',
          errorMessage: 'Invalid email format',
          severity: i % 2 === 0 ? 'error' as const : 'warning' as const,
          priority: 1,
          isActive: true,
          isPublic: false,
          tags: {},
          createdBy: 'test-user'
        });
      }

      // Perform validations
      await service.validateData({
        entityType: 'User',
        data: {
          email: 'test@example.com',
          first_name: 'Test',
          last_name: 'User'
        },
        rules: ['required', 'email_format'],
        options: {},
        userId: 'test-user'
      });

      const statistics = await service.getStatistics('day');

      expect(statistics).toBeDefined();
      expect(statistics.totalRules).toBe(5);
      expect(statistics.activeRules).toBe(5);
      expect(statistics.rulesByEntityType).toBeDefined();
      expect(statistics.rulesByType).toBeDefined();
      expect(statistics.rulesBySeverity).toBeDefined();
      expect(statistics.totalValidations).toBe(1);
      expect(statistics.successRate).toBeGreaterThanOrEqual(0);
      expect(statistics.errorRate).toBeGreaterThanOrEqual(0);
    });

    it('should cache statistics', async () => {
      cacheService.get.mockResolvedValue(null);
      cacheService.set.mockResolvedValue('OK');

      await service.getStatistics('day');

      expect(cacheService.get).toHaveBeenCalledWith('validation_stats_day');
      expect(cacheService.set).toHaveBeenCalledWith(
        'validation_stats_day',
        expect.any(String),
        300
      );
    });
  });

  describe('testValidationRule', () => {
    it('should test validation rule successfully', async () => {
      const rule = await service.createValidationRule({
        name: 'Email Format Test',
        description: 'Test email format validation',
        entityType: 'User',
        field: 'email',
        type: 'pattern' as const,
        rule: '^[\\w\\.-]+@[\\w\\.-]+\\.[a-zA-Z]{2,}$',
        errorMessage: 'Invalid email format',
        severity: 'error' as const,
        priority: 1,
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'test-user'
      });

      const testCases = [
        { data: 'valid@example.com', expected: true },
        { data: 'invalid-email', expected: false },
        { data: 'another.valid@company.org', expected: true }
      ];

      const result = await service.testValidationRule(rule.id, testCases);

      expect(result).toBeDefined();
      expect(result.ruleId).toBe(rule.id);
      expect(result.testResults).toHaveLength(3);
      expect(result.testResults[0].passed).toBe(true);
      expect(result.testResults[1].passed).toBe(false);
      expect(result.testResults[2].passed).toBe(true);
      expect(result.successRate).toBe(2 / 3);
    });

    it('should throw error for non-existent rule', async () => {
      await expect(service.testValidationRule('non-existent-id', [])).rejects.toThrow('Validation rule not found');
    });
  });

  describe('Performance Tests', () => {
    it('should handle large validation efficiently', async () => {
      const startTime = Date.now();
      
      // Create complex validation with many rules
      const data = Array.from({ length: 100 }, (_, i) => ({
        email: `user${i + 1}@example.com`,
        first_name: `User${i + 1}`,
        last_name: `Test${i + 1}`,
        role: 'Sales User',
        department: 'Sales',
        phone: `+123456789${i.toString().padStart(2, '0')}`
      }));

      const bulkValidationRequest = {
        entityType: 'User',
        data,
        rules: ['required', 'email_format', 'role_validation', 'phone_format'],
        options: {
          batchSize: 20,
          maxConcurrent: 5,
          returnIndividualResults: false
        },
        userId: 'test-user'
      };

      const result = await service.validateBulkData(bulkValidationRequest);

      const endTime = Date.now();
      const duration = endTime - startTime;

      expect(result.totalRecords).toBe(100);
      expect(result.validRecords).toBe(100);
      expect(result.invalidRecords).toBe(0);
      expect(duration).toBeLessThan(10000); // Should complete within 10 seconds
    });

    it('should handle concurrent validations', async () => {
      const concurrentValidations = 5;
      const promises = [];

      for (let i = 0; i < concurrentValidations; i++) {
        promises.push(
          service.validateData({
            entityType: 'User',
            data: {
              email: `concurrent${i}@example.com`,
              first_name: `Concurrent${i}`,
              last_name: 'User',
              role: 'Sales User'
            },
            rules: ['required', 'email_format'],
            options: {},
            userId: 'test-user'
          })
        );
      }

      const results = await Promise.all(promises);

      results.forEach(result => {
        expect(result.isValid).toBe(true);
        expect(result.score).toBeGreaterThan(80);
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid entity type', async () => {
      const validationRequest = {
        entityType: 'InvalidEntity',
        data: {
          email: 'test@example.com'
        },
        rules: ['required'],
        options: {},
        userId: 'test-user'
      };

      await expect(service.validateData(validationRequest)).rejects.toThrow('Unsupported entity type');
    });

    it('should handle invalid rule type', async () => {
      const validationRequest = {
        entityType: 'User',
        data: {
          email: 'test@example.com'
        },
        rules: ['invalid_rule'],
        options: {},
        userId: 'test-user'
      };

      await expect(service.validateData(validationRequest)).rejects.toThrow('Unknown validation rule');
    });

    it('should handle regex compilation errors', async () => {
      const ruleRequest = {
        name: 'Invalid Regex Rule',
        description: 'Rule with invalid regex',
        entityType: 'User',
        field: 'email',
        type: 'pattern' as const,
        rule: '[unclosed-bracket',
        errorMessage: 'Invalid format',
        severity: 'error' as const,
        priority: 1,
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'test-user'
      };

      await expect(service.createValidationRule(ruleRequest)).rejects.toThrow('Invalid regex pattern');
    });
  });

  describe('Security Tests', () => {
    it('should prevent regex injection attacks', async () => {
      const maliciousRuleRequest = {
        name: 'Malicious Rule',
        description: 'Attempt to inject malicious regex',
        entityType: 'User',
        field: 'email',
        type: 'pattern' as const,
        rule: '(?<=password).*', // Lookbehind assertion (potentially dangerous)
        errorMessage: 'Malicious pattern detected',
        severity: 'error' as const,
        priority: 1,
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'test-user'
      };

      await expect(service.createValidationRule(maliciousRuleRequest)).rejects.toThrow();
    });

    it('should validate rule permissions', async () => {
      const restrictedRuleRequest = {
        name: 'Restricted Rule',
        description: 'Rule with restricted access',
        entityType: 'User',
        field: 'password', // Sensitive field
        type: 'pattern' as const,
        rule: '.*',
        errorMessage: 'Password validation',
        severity: 'error' as const,
        priority: 1,
        isActive: true,
        isPublic: true, // Public rule on sensitive field
        tags: {},
        createdBy: 'test-user'
      };

      await expect(service.createValidationRule(restrictedRuleRequest)).rejects.toThrow('Cannot create public rule for sensitive field');
    });
  });
});
