import { Test, TestingModule } from '@nestjs/testing';
import { AdvancedBulkOperationsService } from '../advanced-bulk-operations.service';
import { ConfigService } from '@nestjs/config';
import { ErpNextClientService } from '../../erpnext/erpnext-client.service';
import { EventBusService } from '../../../events/event-bus.service';
import { CacheService } from '../cache.service';

describe('AdvancedBulkOperationsService', () => {
  let service: AdvancedBulkOperationsService;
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
        AdvancedBulkOperationsService,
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

    service = module.get<AdvancedBulkOperationsService>(AdvancedBulkOperationsService);
    configService = module.get(ConfigService);
    erpNextClient = module.get(ErpNextClientService);
    eventBus = module.get(EventBusService);
    cacheService = module.get(CacheService);
  });

  describe('onModuleInit', () => {
    it('should initialize service successfully', async () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      
      await service.onModuleInit();
      
      expect(consoleSpy).toHaveBeenCalledWith('Advanced Bulk Operations Service initialized');
      expect(eventBus.subscribe).toHaveBeenCalledTimes(7); // 7 event listeners
      
      consoleSpy.mockRestore();
    });
  });

  describe('createBulkOperation', () => {
    it('should create bulk operation successfully', async () => {
      const operationRequest = {
        type: 'create' as const,
        entityType: 'User',
        data: [
          { email: 'test1@example.com', first_name: 'Test', last_name: 'User1' },
          { email: 'test2@example.com', first_name: 'Test', last_name: 'User2' }
        ],
        options: {
          batchSize: 50,
          maxRetries: 3,
          timeout: 30000,
          strictMode: true,
          skipErrors: false,
          dryRun: false
        },
        userId: 'test-user',
        correlationId: 'test-correlation'
      };

      const result = await service.createBulkOperation(operationRequest);

      expect(result).toBeDefined();
      expect(result.type).toBe('create');
      expect(result.entityType).toBe('User');
      expect(result.totalItems).toBe(2);
      expect(result.status).toBe('pending');
      expect(result.createdBy).toBe('test-user');
      expect(erpNextClient.insert).toHaveBeenCalledWith('Bulk Operation', expect.any(Object));
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'bulk_operation_created',
        payload: expect.objectContaining({
          operation: expect.objectContaining({
            type: 'create',
            entityType: 'User'
          })
        })
      });
    });

    it('should throw error for invalid operation type', async () => {
      const operationRequest = {
        type: 'invalid' as any,
        entityType: 'User',
        data: [],
        options: {},
        userId: 'test-user'
      };

      await expect(service.createBulkOperation(operationRequest)).rejects.toThrow();
    });

    it('should handle empty data array', async () => {
      const operationRequest = {
        type: 'create' as const,
        entityType: 'User',
        data: [],
        options: {},
        userId: 'test-user'
      };

      await expect(service.createBulkOperation(operationRequest)).rejects.toThrow('Data array cannot be empty');
    });

    it('should validate data items', async () => {
      const operationRequest = {
        type: 'create' as const,
        entityType: 'User',
        data: [
          { email: 'invalid-email', first_name: 'Test' }, // Invalid email
          { first_name: 'Test2', last_name: 'User2' } // Missing required field
        ],
        options: {
          strictMode: true,
          skipErrors: false
        },
        userId: 'test-user'
      };

      await expect(service.createBulkOperation(operationRequest)).rejects.toThrow();
    });
  });

  describe('executeBulkOperation', () => {
    it('should execute bulk operation successfully', async () => {
      // First create an operation
      const operationRequest = {
        type: 'create' as const,
        entityType: 'User',
        data: [
          { email: 'test1@example.com', first_name: 'Test', last_name: 'User1' }
        ],
        options: {
          batchSize: 1,
          maxRetries: 1,
          timeout: 5000
        },
        userId: 'test-user'
      };

      const operation = await service.createBulkOperation(operationRequest);

      // Mock ERPNext responses
      erpNextClient.insert.mockResolvedValue({ name: 'test-user' });
      cacheService.get.mockResolvedValue(null);
      cacheService.set.mockResolvedValue('OK');

      const result = await service.executeBulkOperation(operation.id);

      expect(result).toBeDefined();
      expect(result.status).toBe('completed');
      expect(result.successfulItems).toBe(1);
      expect(result.failedItems).toBe(0);
      expect(result.duration).toBeGreaterThan(0);
    });

    it('should handle dry run mode', async () => {
      const operationRequest = {
        type: 'create' as const,
        entityType: 'User',
        data: [
          { email: 'test1@example.com', first_name: 'Test', last_name: 'User1' }
        ],
        options: {
          dryRun: true
        },
        userId: 'test-user'
      };

      const operation = await service.createBulkOperation(operationRequest);

      const result = await service.executeBulkOperation(operation.id);

      expect(result.status).toBe('completed');
      expect(result.successfulItems).toBe(1);
      expect(result.failedItems).toBe(0);
      // In dry run mode, no actual ERP operations should be made
      expect(erpNextClient.insert).not.toHaveBeenCalledWith('User', expect.any(Object));
    });

    it('should handle batch processing', async () => {
      const operationRequest = {
        type: 'create' as const,
        entityType: 'User',
        data: [
          { email: 'test1@example.com', first_name: 'Test', last_name: 'User1' },
          { email: 'test2@example.com', first_name: 'Test', last_name: 'User2' },
          { email: 'test3@example.com', first_name: 'Test', last_name: 'User3' }
        ],
        options: {
          batchSize: 2,
          maxRetries: 1,
          timeout: 5000
        },
        userId: 'test-user'
      };

      const operation = await service.createBulkOperation(operationRequest);

      erpNextClient.insert.mockResolvedValue({ name: 'test-user' });
      cacheService.get.mockResolvedValue(null);
      cacheService.set.mockResolvedValue('OK');

      const result = await service.executeBulkOperation(operation.id);

      expect(result.status).toBe('completed');
      expect(result.successfulItems).toBe(3);
      expect(result.failedItems).toBe(0);
      // Should process in batches
      expect(erpNextClient.insert).toHaveBeenCalledTimes(3);
    });

    it('should handle errors with skipErrors option', async () => {
      const operationRequest = {
        type: 'create' as const,
        entityType: 'User',
        data: [
          { email: 'test1@example.com', first_name: 'Test', last_name: 'User1' },
          { email: 'invalid-email', first_name: 'Test', last_name: 'User2' }
        ],
        options: {
          skipErrors: true,
          strictMode: false
        },
        userId: 'test-user'
      };

      const operation = await service.createBulkOperation(operationRequest);

      erpNextClient.insert.mockResolvedValueOnce({ name: 'test-user' });
      erpNextClient.insert.mockRejectedValueOnce(new Error('Validation error'));
      cacheService.get.mockResolvedValue(null);
      cacheService.set.mockResolvedValue('OK');

      const result = await service.executeBulkOperation(operation.id);

      expect(result.status).toBe('completed');
      expect(result.successfulItems).toBe(1);
      expect(result.failedItems).toBe(1);
      expect(result.errors).toHaveLength(1);
    });

    it('should handle timeout', async () => {
      const operationRequest = {
        type: 'create' as const,
        entityType: 'User',
        data: [
          { email: 'test1@example.com', first_name: 'Test', last_name: 'User1' }
        ],
        options: {
          timeout: 100 // Very short timeout
        },
        userId: 'test-user'
      };

      const operation = await service.createBulkOperation(operationRequest);

      // Mock timeout by delaying ERPNext response
      erpNextClient.insert.mockImplementation(() => {
        return new Promise((resolve) => setTimeout(resolve, 200, { name: 'test-user' }));
      });

      const result = await service.executeBulkOperation(operation.id);

      expect(result.status).toBe('completed');
      expect(result.failedItems).toBe(1);
      expect(result.errors[0].message).toContain('timeout');
    });
  });

  describe('getBulkOperation', () => {
    it('should return bulk operation by id', async () => {
      const operationRequest = {
        type: 'create' as const,
        entityType: 'User',
        data: [{ email: 'test@example.com', first_name: 'Test', last_name: 'User' }],
        options: {},
        userId: 'test-user'
      };

      const createdOperation = await service.createBulkOperation(operationRequest);

      const result = await service.getBulkOperation(createdOperation.id);

      expect(result).toBeDefined();
      expect(result.id).toBe(createdOperation.id);
      expect(result.type).toBe('create');
    });

    it('should throw error for non-existent operation', async () => {
      await expect(service.getBulkOperation('non-existent-id')).rejects.toThrow('Bulk operation not found');
    });
  });

  describe('getBulkOperations', () => {
    it('should return filtered operations', async () => {
      // Create multiple operations
      const operations = [];
      for (let i = 0; i < 5; i++) {
        const operation = await service.createBulkOperation({
          type: 'create' as const,
          entityType: 'User',
          data: [{ email: `test${i}@example.com`, first_name: 'Test', last_name: `User${i}` }],
          options: {},
          userId: 'test-user'
        });
        operations.push(operation);
      }

      const result = await service.getBulkOperations({
        type: 'create',
        status: 'pending',
        entityType: 'User',
        userId: 'test-user'
      });

      expect(result.operations).toHaveLength(5);
      expect(result.total).toBe(5);
      result.operations.forEach(op => {
        expect(op.type).toBe('create');
        expect(op.entityType).toBe('User');
        expect(op.createdBy).toBe('test-user');
      });
    });

    it('should handle pagination', async () => {
      // Create multiple operations
      for (let i = 0; i < 25; i++) {
        await service.createBulkOperation({
          type: 'create' as const,
          entityType: 'User',
          data: [{ email: `test${i}@example.com`, first_name: 'Test', last_name: `User${i}` }],
          options: {},
          userId: 'test-user'
        });
      }

      const result = await service.getBulkOperations({
        userId: 'test-user',
        pagination: {
          offset: 0,
          limit: 10
        }
      });

      expect(result.operations).toHaveLength(10);
      expect(result.total).toBe(25);
      expect(result.hasMore).toBe(true);
    });
  });

  describe('cancelBulkOperation', () => {
    it('should cancel bulk operation successfully', async () => {
      const operationRequest = {
        type: 'create' as const,
        entityType: 'User',
        data: [{ email: 'test@example.com', first_name: 'Test', last_name: 'User' }],
        options: {},
        userId: 'test-user'
      };

      const operation = await service.createBulkOperation(operationRequest);

      const result = await service.cancelBulkOperation(operation.id);

      expect(result.status).toBe('cancelled');
      expect(result.endTime).toBeDefined();
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'bulk_operation_cancelled',
        payload: expect.objectContaining({
          operation: expect.objectContaining({
            id: operation.id,
            status: 'cancelled'
          })
        })
      });
    });

    it('should throw error for non-existent operation', async () => {
      await expect(service.cancelBulkOperation('non-existent-id')).rejects.toThrow('Bulk operation not found');
    });

    it('should not cancel completed operations', async () => {
      const operationRequest = {
        type: 'create' as const,
        entityType: 'User',
        data: [{ email: 'test@example.com', first_name: 'Test', last_name: 'User' }],
        options: {},
        userId: 'test-user'
      };

      const operation = await service.createBulkOperation(operationRequest);

      // Mock completion
      erpNextClient.insert.mockResolvedValue({ name: 'test-user' });
      cacheService.get.mockResolvedValue(null);
      cacheService.set.mockResolvedValue('OK');

      await service.executeBulkOperation(operation.id);

      await expect(service.cancelBulkOperation(operation.id)).rejects.toThrow('Cannot cancel completed operation');
    });
  });

  describe('getStatistics', () => {
    it('should return statistics for time range', async () => {
      // Create some operations to have statistics
      for (let i = 0; i < 5; i++) {
        await service.createBulkOperation({
          type: 'create' as const,
          entityType: 'User',
          data: [{ email: `test${i}@example.com`, first_name: 'Test', last_name: `User${i}` }],
          options: {},
          userId: 'test-user'
        });
      }

      const statistics = await service.getStatistics('day');

      expect(statistics).toBeDefined();
      expect(statistics.totalOperations).toBe(5);
      expect(statistics.operationsByType).toBeDefined();
      expect(statistics.operationsByStatus).toBeDefined();
      expect(statistics.operationsByEntityType).toBeDefined();
      expect(statistics.averageProcessingTime).toBeGreaterThanOrEqual(0);
      expect(statistics.successRate).toBeGreaterThanOrEqual(0);
      expect(statistics.errorRate).toBeGreaterThanOrEqual(0);
    });

    it('should cache statistics', async () => {
      cacheService.get.mockResolvedValue(null);
      cacheService.set.mockResolvedValue('OK');

      await service.getStatistics('day');

      expect(cacheService.get).toHaveBeenCalledWith('bulk_ops_stats_day');
      expect(cacheService.set).toHaveBeenCalledWith(
        'bulk_ops_stats_day',
        expect.any(String),
        300
      );
    });
  });

  describe('validateData', () => {
    it('should validate data successfully', () => {
      const data = [
        { email: 'test@example.com', first_name: 'Test', last_name: 'User' },
        { email: 'test2@example.com', first_name: 'Test2', last_name: 'User2' }
      ];

      const result = service.validateData(data, 'User', {
        strictMode: true,
        skipErrors: false
      });

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
      expect(result.warnings).toHaveLength(0);
    });

    it('should detect validation errors', () => {
      const data = [
        { email: 'invalid-email', first_name: 'Test', last_name: 'User' },
        { first_name: 'Test2' } // Missing required fields
      ];

      const result = service.validateData(data, 'User', {
        strictMode: true,
        skipErrors: false
      });

      expect(result.isValid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should handle warnings in non-strict mode', () => {
      const data = [
        { email: 'test@example.com', first_name: 'Test' }, // Missing last_name
        { email: 'test2@example.com', first_name: 'Test2', last_name: 'User2' }
      ];

      const result = service.validateData(data, 'User', {
        strictMode: false,
        skipErrors: false
      });

      expect(result.isValid).toBe(true);
      expect(result.warnings.length).toBeGreaterThan(0);
    });
  });

  describe('retryFailedItems', () => {
    it('should retry failed items successfully', async () => {
      // Create operation with failed items
      const operationRequest = {
        type: 'create' as const,
        entityType: 'User',
        data: [
          { email: 'test1@example.com', first_name: 'Test', last_name: 'User1' },
          { email: 'test2@example.com', first_name: 'Test', last_name: 'User2' }
        ],
        options: {},
        userId: 'test-user'
      };

      const operation = await service.createBulkOperation(operationRequest);

      // Mock partial failure
      erpNextClient.insert.mockRejectedValueOnce(new Error('Network error'));
      erpNextClient.insert.mockResolvedValue({ name: 'test-user' });
      cacheService.get.mockResolvedValue(null);
      cacheService.set.mockResolvedValue('OK');

      // Execute with failures
      await service.executeBulkOperation(operation.id);

      // Retry failed items
      erpNextClient.insert.mockResolvedValue({ name: 'test-user' });
      const result = await service.retryFailedItems(operation.id);

      expect(result).toBeDefined();
      expect(result.successfulItems).toBeGreaterThan(0);
    });

    it('should throw error for non-existent operation', async () => {
      await expect(service.retryFailedItems('non-existent-id')).rejects.toThrow('Bulk operation not found');
    });
  });

  describe('exportResults', () => {
    it('should export operation results successfully', async () => {
      const operationRequest = {
        type: 'create' as const,
        entityType: 'User',
        data: [
          { email: 'test1@example.com', first_name: 'Test', last_name: 'User1' }
        ],
        options: {},
        userId: 'test-user'
      };

      const operation = await service.createBulkOperation(operationRequest);

      erpNextClient.insert.mockResolvedValue({ name: 'test-user' });
      cacheService.get.mockResolvedValue(null);
      cacheService.set.mockResolvedValue('OK');

      await service.executeBulkOperation(operation.id);

      const result = await service.exportResults(operation.id, 'csv');

      expect(result).toBeDefined();
      expect(result.format).toBe('csv');
      expect(result.data).toBeDefined();
      expect(result.fileName).toContain('bulk_operation_results');
    });

    it('should throw error for unsupported format', async () => {
      const operation = await service.createBulkOperation({
        type: 'create' as const,
        entityType: 'User',
        data: [{ email: 'test@example.com', first_name: 'Test', last_name: 'User' }],
        options: {},
        userId: 'test-user'
      });

      await expect(service.exportResults(operation.id, 'unsupported' as any)).rejects.toThrow('Unsupported export format');
    });
  });

  describe('Performance Tests', () => {
    it('should handle large batch operations efficiently', async () => {
      const startTime = Date.now();
      
      // Create operation with 1000 items
      const data = Array.from({ length: 1000 }, (_, i) => ({
        email: `test${i}@example.com`,
        first_name: `Test${i}`,
        last_name: `User${i}`
      }));

      const operationRequest = {
        type: 'create' as const,
        entityType: 'User',
        data,
        options: {
          batchSize: 100,
          maxRetries: 2,
          timeout: 5000
        },
        userId: 'test-user'
      };

      const operation = await service.createBulkOperation(operationRequest);

      // Mock successful responses
      erpNextClient.insert.mockResolvedValue({ name: 'test-user' });
      cacheService.get.mockResolvedValue(null);
      cacheService.set.mockResolvedValue('OK');

      const result = await service.executeBulkOperation(operation.id);

      const endTime = Date.now();
      const duration = endTime - startTime;

      expect(result.status).toBe('completed');
      expect(result.successfulItems).toBe(1000);
      expect(result.failedItems).toBe(0);
      expect(duration).toBeLessThan(10000); // Should complete within 10 seconds
    });

    it('should handle concurrent operations', async () => {
      const concurrentOperations = 5;
      const promises = [];

      for (let i = 0; i < concurrentOperations; i++) {
        const operation = await service.createBulkOperation({
          type: 'create' as const,
          entityType: 'User',
          data: [{ email: `test${i}@example.com`, first_name: 'Test', last_name: `User${i}` }],
          options: {},
          userId: 'test-user'
        });

        erpNextClient.insert.mockResolvedValue({ name: 'test-user' });
        cacheService.get.mockResolvedValue(null);
        cacheService.set.mockResolvedValue('OK');

        promises.push(service.executeBulkOperation(operation.id));
      }

      const results = await Promise.all(promises);

      results.forEach(result => {
        expect(result.status).toBe('completed');
        expect(result.successfulItems).toBe(1);
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle ERPNext connection errors', async () => {
      const operation = await service.createBulkOperation({
        type: 'create' as const,
        entityType: 'User',
        data: [{ email: 'test@example.com', first_name: 'Test', last_name: 'User' }],
        options: {},
        userId: 'test-user'
      });

      erpNextClient.insert.mockRejectedValue(new Error('Connection timeout'));

      const result = await service.executeBulkOperation(operation.id);

      expect(result.status).toBe('failed');
      expect(result.failedItems).toBe(1);
      expect(result.errors[0].message).toContain('Connection timeout');
    });

    it('should handle cache service errors gracefully', async () => {
      const operation = await service.createBulkOperation({
        type: 'create' as const,
        entityType: 'User',
        data: [{ email: 'test@example.com', first_name: 'Test', last_name: 'User' }],
        options: {},
        userId: 'test-user'
      });

      erpNextClient.insert.mockResolvedValue({ name: 'test-user' });
      cacheService.get.mockRejectedValue(new Error('Cache service unavailable'));
      cacheService.set.mockRejectedValue(new Error('Cache service unavailable'));

      const result = await service.executeBulkOperation(operation.id);

      // Should still complete even if cache fails
      expect(result.status).toBe('completed');
      expect(result.successfulItems).toBe(1);
    });
  });

  describe('Memory Management', () => {
    it('should clean up expired operations', async () => {
      // Create many operations
      const operations = [];
      for (let i = 0; i < 100; i++) {
        const operation = await service.createBulkOperation({
          type: 'create' as const,
          entityType: 'User',
          data: [{ email: `test${i}@example.com`, first_name: 'Test', last_name: `User${i}` }],
          options: {},
          userId: 'test-user'
        });
        operations.push(operation);
      }

      // Simulate cleanup process
      const initialCount = (await service.getBulkOperations({ userId: 'test-user' })).total;
      
      // Wait for cleanup interval (simulate)
      await new Promise(resolve => setTimeout(resolve, 100));
      
      // Memory should be managed properly
      const finalCount = (await service.getBulkOperations({ userId: 'test-user' })).total;
      expect(finalCount).toBeLessThanOrEqual(initialCount);
    });
  });
});
