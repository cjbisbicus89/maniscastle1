import { Test, TestingModule } from '@nestjs/testing';
import { AuditTrailService } from '../audit-trail.service';
import { ConfigService } from '@nestjs/config';
import { ErpNextClientService } from '../../erpnext/erpnext-client.service';
import { EventBusService } from '../../../events/event-bus.service';
import { CacheService } from '../cache.service';
import * as crypto from 'crypto';

describe('AuditTrailService', () => {
  let service: AuditTrailService;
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
        AuditTrailService,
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

    service = module.get<AuditTrailService>(AuditTrailService);
    configService = module.get(ConfigService);
    erpNextClient = module.get(ErpNextClientService);
    eventBus = module.get(EventBusService);
    cacheService = module.get(CacheService);
  });

  describe('onModuleInit', () => {
    it('should initialize service successfully', async () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      
      await service.onModuleInit();
      
      expect(consoleSpy).toHaveBeenCalledWith('Audit Trail Service initialized');
      expect(eventBus.subscribe).toHaveBeenCalledTimes(7); // 7 event listeners
      
      consoleSpy.mockRestore();
    });
  });

  describe('createAuditRecord', () => {
    it('should create audit record successfully', async () => {
      const auditRequest = {
        operation: 'create' as const,
        entity: {
          type: 'User',
          id: 'user-123',
          name: 'Test User'
        },
        user: {
          id: 'user-456',
          name: 'Admin User',
          email: 'admin@example.com',
          role: 'System Manager'
        },
        system: {
          service: 'UserService',
          method: 'createUser',
          endpoint: '/api/users',
          ip: '192.168.1.1',
          userAgent: 'Mozilla/5.0 (Test Browser)',
          requestId: 'req-123',
          sessionId: 'sess-456'
        },
        data: {
          before: null,
          after: {
            email: 'test@example.com',
            first_name: 'Test',
            last_name: 'User',
            role: 'Sales User'
          },
          changes: [
            {
              field: 'email',
              oldValue: null,
              newValue: 'test@example.com'
            },
            {
              field: 'first_name',
              oldValue: null,
              newValue: 'Test'
            }
          ]
        },
        metadata: {
          source: 'web_ui',
          category: 'user_management',
          priority: 'medium',
          tags: {
            department: 'IT',
            region: 'US'
          },
          customData: {
            approvalRequired: false,
            workflowId: 'wf-123'
          }
        }
      };

      const result = await service.createAuditRecord(auditRequest);

      expect(result).toBeDefined();
      expect(result.operation).toBe('create');
      expect(result.entity.type).toBe('User');
      expect(result.entity.id).toBe('user-123');
      expect(result.user.id).toBe('user-456');
      expect(result.system.service).toBe('UserService');
      expect(result.hash).toBeDefined();
      expect(result.previousHash).toBeNull();
      expect(result.verified).toBe(false);
      expect(erpNextClient.insert).toHaveBeenCalledWith('Audit Trail', expect.any(Object));
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'audit_record_created',
        payload: expect.objectContaining({
          record: expect.objectContaining({
            operation: 'create',
            entity: expect.objectContaining({
              type: 'User'
            })
          })
        })
      });
    });

    it('should generate proper hash for audit record', async () => {
      const auditRequest = {
        operation: 'update' as const,
        entity: {
          type: 'User',
          id: 'user-123',
          name: 'Test User'
        },
        user: {
          id: 'user-456',
          name: 'Admin User',
          email: 'admin@example.com',
          role: 'System Manager'
        },
        system: {
          service: 'UserService',
          method: 'updateUser',
          endpoint: '/api/users',
          ip: '192.168.1.1',
          userAgent: 'Mozilla/5.0 (Test Browser)',
          requestId: 'req-123',
          sessionId: 'sess-456'
        },
        data: {
          before: {
            email: 'old@example.com',
            first_name: 'Old'
          },
          after: {
            email: 'new@example.com',
            first_name: 'New'
          },
          changes: [
            {
              field: 'email',
              oldValue: 'old@example.com',
              newValue: 'new@example.com'
            }
          ]
        },
        metadata: {
          source: 'web_ui',
          category: 'user_management',
          priority: 'medium',
          tags: {},
          customData: {}
        }
      };

      const result = await service.createAuditRecord(auditRequest);

      expect(result.hash).toBeDefined();
      expect(result.hash).toMatch(/^[a-f0-9]{64}$/); // SHA-256 hash
      expect(result.previousHash).toBeDefined();
    });

    it('should handle update operations with previous record', async () => {
      // Create initial record
      const initialRecord = await service.createAuditRecord({
        operation: 'create' as const,
        entity: {
          type: 'User',
          id: 'user-123',
          name: 'Test User'
        },
        user: {
          id: 'user-456',
          name: 'Admin User',
          email: 'admin@example.com',
          role: 'System Manager'
        },
        system: {
          service: 'UserService',
          method: 'createUser',
          endpoint: '/api/users',
          ip: '192.168.1.1',
          userAgent: 'Mozilla/5.0 (Test Browser)',
          requestId: 'req-123',
          sessionId: 'sess-456'
        },
        data: {
          before: null,
          after: {
            email: 'test@example.com',
            first_name: 'Test',
            last_name: 'User'
          },
          changes: []
        },
        metadata: {
          source: 'web_ui',
          category: 'user_management',
          priority: 'medium',
          tags: {},
          customData: {}
        }
      });

      // Create update record
      const updateRequest = {
        operation: 'update' as const,
        entity: {
          type: 'User',
          id: 'user-123',
          name: 'Test User'
        },
        user: {
          id: 'user-456',
          name: 'Admin User',
          email: 'admin@example.com',
          role: 'System Manager'
        },
        system: {
          service: 'UserService',
          method: 'updateUser',
          endpoint: '/api/users',
          ip: '192.168.1.1',
          userAgent: 'Mozilla/5.0 (Test Browser)',
          requestId: 'req-124',
          sessionId: 'sess-456'
        },
        data: {
          before: {
            email: 'test@example.com',
            first_name: 'Test'
          },
          after: {
            email: 'updated@example.com',
            first_name: 'Updated'
          },
          changes: [
            {
              field: 'email',
              oldValue: 'test@example.com',
              newValue: 'updated@example.com'
            },
            {
              field: 'first_name',
              oldValue: 'Test',
              newValue: 'Updated'
            }
          ]
        },
        metadata: {
          source: 'web_ui',
          category: 'user_management',
          priority: 'medium',
          tags: {},
          customData: {}
        }
      };

      const result = await service.createAuditRecord(updateRequest);

      expect(result.operation).toBe('update');
      expect(result.previousHash).toBe(initialRecord.hash);
      expect(result.hash).not.toBe(initialRecord.hash);
    });

    it('should validate required fields', async () => {
      const invalidRequest = {
        operation: 'create' as const,
        entity: {
          type: '', // Invalid empty type
          id: '',
          name: ''
        },
        user: {
          id: '', // Invalid empty user ID
          name: '',
          email: '',
          role: ''
        },
        system: {
          service: '', // Invalid empty service
          method: '',
          endpoint: '',
          ip: '',
          userAgent: '',
          requestId: '',
          sessionId: ''
        },
        data: {
          before: null,
          after: {},
          changes: []
        },
        metadata: {
          source: '',
          category: '',
          priority: 'medium' as const,
          tags: {},
          customData: {}
        }
      };

      await expect(service.createAuditRecord(invalidRequest)).rejects.toThrow();
    });
  });

  describe('getAuditRecord', () => {
    it('should return audit record by id', async () => {
      const record = await service.createAuditRecord({
        operation: 'create' as const,
        entity: {
          type: 'User',
          id: 'user-123',
          name: 'Test User'
        },
        user: {
          id: 'user-456',
          name: 'Admin User',
          email: 'admin@example.com',
          role: 'System Manager'
        },
        system: {
          service: 'UserService',
          method: 'createUser',
          endpoint: '/api/users',
          ip: '192.168.1.1',
          userAgent: 'Mozilla/5.0 (Test Browser)',
          requestId: 'req-123',
          sessionId: 'sess-456'
        },
        data: {
          before: null,
          after: {
            email: 'test@example.com',
            first_name: 'Test',
            last_name: 'User'
          },
          changes: []
        },
        metadata: {
          source: 'web_ui',
          category: 'user_management',
          priority: 'medium',
          tags: {},
          customData: {}
        }
      });

      const result = await service.getAuditRecord(record.id);

      expect(result).toBeDefined();
      expect(result.id).toBe(record.id);
      expect(result.operation).toBe('create');
      expect(result.entity.type).toBe('User');
    });

    it('should throw error for non-existent record', async () => {
      await expect(service.getAuditRecord('non-existent-id')).rejects.toThrow('Audit record not found');
    });
  });

  describe('getAuditRecords', () => {
    it('should return filtered audit records', async () => {
      // Create multiple records
      const records = [];
      for (let i = 0; i < 5; i++) {
        const record = await service.createAuditRecord({
          operation: i % 2 === 0 ? 'create' as const : 'update' as const,
          entity: {
            type: i % 2 === 0 ? 'User' : 'Role',
            id: `entity-${i}`,
            name: `Entity ${i}`
          },
          user: {
            id: 'user-456',
            name: 'Admin User',
            email: 'admin@example.com',
            role: 'System Manager'
          },
          system: {
            service: 'UserService',
            method: i % 2 === 0 ? 'createUser' : 'updateUser',
            endpoint: '/api/users',
            ip: '192.168.1.1',
            userAgent: 'Mozilla/5.0 (Test Browser)',
            requestId: `req-${i}`,
            sessionId: 'sess-456'
          },
          data: {
            before: null,
            after: { name: `Entity ${i}` },
            changes: []
          },
          metadata: {
            source: 'web_ui',
            category: i % 2 === 0 ? 'user_management' : 'role_management',
            priority: 'medium' as const,
            tags: {},
            customData: {}
          }
        });
        records.push(record);
      }

      const result = await service.getAuditRecords({
        operation: 'create',
        entityType: 'User',
        category: 'user_management'
      });

      expect(result.records).toHaveLength(3);
      expect(result.total).toBe(3);
      result.records.forEach(record => {
        expect(record.operation).toBe('create');
        expect(record.entity.type).toBe('User');
        expect(record.metadata.category).toBe('user_management');
      });
    });

    it('should handle pagination', async () => {
      // Create many records
      for (let i = 0; i < 25; i++) {
        await service.createAuditRecord({
          operation: 'create' as const,
          entity: {
            type: 'User',
            id: `user-${i}`,
            name: `User ${i}`
          },
          user: {
            id: 'user-456',
            name: 'Admin User',
            email: 'admin@example.com',
            role: 'System Manager'
          },
          system: {
            service: 'UserService',
            method: 'createUser',
            endpoint: '/api/users',
            ip: '192.168.1.1',
            userAgent: 'Mozilla/5.0 (Test Browser)',
            requestId: `req-${i}`,
            sessionId: 'sess-456'
          },
          data: {
            before: null,
            after: { name: `User ${i}` },
            changes: []
          },
          metadata: {
            source: 'web_ui',
            category: 'user_management',
            priority: 'medium' as const,
            tags: {},
            customData: {}
          }
        });
      }

      const result = await service.getAuditRecords({
        pagination: {
          offset: 0,
          limit: 10
        }
      });

      expect(result.records).toHaveLength(10);
      expect(result.total).toBe(25);
      expect(result.hasMore).toBe(true);
    });

    it('should handle date range filtering', async () => {
      const now = new Date();
      const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);

      // Create records with different timestamps
      await service.createAuditRecord({
        operation: 'create' as const,
        entity: {
          type: 'User',
          id: 'user-recent',
          name: 'Recent User'
        },
        user: {
          id: 'user-456',
          name: 'Admin User',
          email: 'admin@example.com',
          role: 'System Manager'
        },
        system: {
          service: 'UserService',
          method: 'createUser',
          endpoint: '/api/users',
          ip: '192.168.1.1',
          userAgent: 'Mozilla/5.0 (Test Browser)',
          requestId: 'req-recent',
          sessionId: 'sess-456'
        },
        data: {
          before: null,
          after: { name: 'Recent User' },
          changes: []
        },
        metadata: {
          source: 'web_ui',
          category: 'user_management',
          priority: 'medium' as const,
          tags: {},
          customData: {}
        }
      });

      const result = await service.getAuditRecords({
        dateRange: {
          startDate: yesterday,
          endDate: now
        }
      });

      expect(result.records.length).toBeGreaterThan(0);
      result.records.forEach(record => {
        const recordDate = new Date(record.timestamp);
        expect(recordDate.getTime()).toBeGreaterThanOrEqual(yesterday.getTime());
        expect(recordDate.getTime()).toBeLessThanOrEqual(now.getTime());
      });
    });
  });

  describe('verifyAuditTrail', () => {
    it('should verify audit trail integrity', async () => {
      // Create a chain of audit records
      const records = [];
      for (let i = 0; i < 3; i++) {
        const record = await service.createAuditRecord({
          operation: i === 0 ? 'create' as const : 'update' as const,
          entity: {
            type: 'User',
            id: 'user-123',
            name: 'Test User'
          },
          user: {
            id: 'user-456',
            name: 'Admin User',
            email: 'admin@example.com',
            role: 'System Manager'
          },
          system: {
            service: 'UserService',
            method: i === 0 ? 'createUser' : 'updateUser',
            endpoint: '/api/users',
            ip: '192.168.1.1',
            userAgent: 'Mozilla/5.0 (Test Browser)',
            requestId: `req-${i}`,
            sessionId: 'sess-456'
          },
          data: {
            before: i === 0 ? null : { name: `User ${i - 1}` },
            after: { name: `User ${i}` },
            changes: i === 0 ? [] : [
              {
                field: 'name',
                oldValue: `User ${i - 1}`,
                newValue: `User ${i}`
              }
            ]
          },
          metadata: {
            source: 'web_ui',
            category: 'user_management',
            priority: 'medium' as const,
            tags: {},
            customData: {}
          }
        });
        records.push(record);
      }

      const result = await service.verifyAuditTrail({
        entityId: 'user-123',
        entityType: 'User'
      });

      expect(result).toBeDefined();
      expect(result.entityId).toBe('user-123');
      expect(result.entityType).toBe('User');
      expect(result.totalRecords).toBe(3);
      expect(result.verifiedRecords).toBe(3);
      expect(result.integrityPassed).toBe(true);
      expect(result.verificationScore).toBe(100);
    });

    it('should detect integrity violations', async () => {
      // Create a record and simulate tampering
      const record = await service.createAuditRecord({
        operation: 'create' as const,
        entity: {
          type: 'User',
          id: 'user-123',
          name: 'Test User'
        },
        user: {
          id: 'user-456',
          name: 'Admin User',
          email: 'admin@example.com',
          role: 'System Manager'
        },
        system: {
          service: 'UserService',
          method: 'createUser',
          endpoint: '/api/users',
          ip: '192.168.1.1',
          userAgent: 'Mozilla/5.0 (Test Browser)',
          requestId: 'req-123',
          sessionId: 'sess-456'
        },
        data: {
          before: null,
          after: { name: 'Test User' },
          changes: []
        },
        metadata: {
          source: 'web_ui',
          category: 'user_management',
          priority: 'medium' as const,
          tags: {},
          customData: {}
        }
      });

      // Simulate hash mismatch (tampering)
      cacheService.get.mockResolvedValue(JSON.stringify({
        ...record,
        hash: 'tampered_hash'
      }));

      const result = await service.verifyAuditTrail({
        entityId: 'user-123',
        entityType: 'User'
      });

      expect(result.integrityPassed).toBe(false);
      expect(result.verificationScore).toBe(0);
      expect(result.violations).toHaveLength(1);
      expect(result.violations[0].type).toBe('hash_mismatch');
    });

    it('should handle missing records in chain', async () => {
      // Create records with gaps
      const record1 = await service.createAuditRecord({
        operation: 'create' as const,
        entity: {
          type: 'User',
          id: 'user-123',
          name: 'Test User'
        },
        user: {
          id: 'user-456',
          name: 'Admin User',
          email: 'admin@example.com',
          role: 'System Manager'
        },
        system: {
          service: 'UserService',
          method: 'createUser',
          endpoint: '/api/users',
          ip: '192.168.1.1',
          userAgent: 'Mozilla/5.0 (Test Browser)',
          requestId: 'req-1',
          sessionId: 'sess-456'
        },
        data: {
          before: null,
          after: { name: 'Test User' },
          changes: []
        },
        metadata: {
          source: 'web_ui',
          category: 'user_management',
          priority: 'medium' as const,
          tags: {},
          customData: {}
        }
      });

      const record3 = await service.createAuditRecord({
        operation: 'update' as const,
        entity: {
          type: 'User',
          id: 'user-123',
          name: 'Test User'
        },
        user: {
          id: 'user-456',
          name: 'Admin User',
          email: 'admin@example.com',
          role: 'System Manager'
        },
        system: {
          service: 'UserService',
          method: 'updateUser',
          endpoint: '/api/users',
          ip: '192.168.1.1',
          userAgent: 'Mozilla/5.0 (Test Browser)',
          requestId: 'req-3',
          sessionId: 'sess-456'
        },
        data: {
          before: { name: 'Test User' },
          after: { name: 'Updated User' },
          changes: [
            {
              field: 'name',
              oldValue: 'Test User',
              newValue: 'Updated User'
            }
          ]
        },
        metadata: {
          source: 'web_ui',
          category: 'user_management',
          priority: 'medium' as const,
          tags: {},
          customData: {}
        }
      });

      // Set record3 to reference non-existent record2
      cacheService.get.mockImplementation((key) => {
        if (key.includes(record3.id)) {
          return Promise.resolve(JSON.stringify({
            ...record3,
            previousHash: 'non_existent_hash'
          }));
        }
        return Promise.resolve(null);
      });

      const result = await service.verifyAuditTrail({
        entityId: 'user-123',
        entityType: 'User'
      });

      expect(result.integrityPassed).toBe(false);
      expect(result.violations.some(v => v.type === 'missing_record')).toBe(true);
    });
  });

  describe('getAuditStatistics', () => {
    it('should return statistics for time range', async () => {
      // Create some audit records
      for (let i = 0; i < 10; i++) {
        await service.createAuditRecord({
          operation: i % 2 === 0 ? 'create' as const : 'update' as const,
          entity: {
            type: i % 3 === 0 ? 'User' : i % 3 === 1 ? 'Role' : 'Permission',
            id: `entity-${i}`,
            name: `Entity ${i}`
          },
          user: {
            id: 'user-456',
            name: 'Admin User',
            email: 'admin@example.com',
            role: 'System Manager'
          },
          system: {
            service: 'UserService',
            method: i % 2 === 0 ? 'createUser' : 'updateUser',
            endpoint: '/api/users',
            ip: '192.168.1.1',
            userAgent: 'Mozilla/5.0 (Test Browser)',
            requestId: `req-${i}`,
            sessionId: 'sess-456'
          },
          data: {
            before: null,
            after: { name: `Entity ${i}` },
            changes: []
          },
          metadata: {
            source: i % 2 === 0 ? 'web_ui' : 'api',
            category: i % 3 === 0 ? 'user_management' : i % 3 === 1 ? 'role_management' : 'permission_management',
            priority: i % 2 === 0 ? 'medium' as const : 'high' as const,
            tags: {},
            customData: {}
          }
        });
      }

      const statistics = await service.getAuditStatistics('day');

      expect(statistics).toBeDefined();
      expect(statistics.totalRecords).toBe(10);
      expect(statistics.recordsByOperation).toBeDefined();
      expect(statistics.recordsByEntityType).toBeDefined();
      expect(statistics.recordsBySource).toBeDefined();
      expect(statistics.recordsByCategory).toBeDefined();
      expect(statistics.recordsByPriority).toBeDefined();
      expect(statistics.verifiedRecords).toBe(0);
      expect(statistics.integrityScore).toBe(0);
    });

    it('should cache statistics', async () => {
      cacheService.get.mockResolvedValue(null);
      cacheService.set.mockResolvedValue('OK');

      await service.getAuditStatistics('day');

      expect(cacheService.get).toHaveBeenCalledWith('audit_stats_day');
      expect(cacheService.set).toHaveBeenCalledWith(
        'audit_stats_day',
        expect.any(String),
        300
      );
    });
  });

  describe('generateAuditReport', () => {
    it('should generate comprehensive audit report', async () => {
      // Create some audit records
      for (let i = 0; i < 5; i++) {
        await service.createAuditRecord({
          operation: 'create' as const,
          entity: {
            type: 'User',
            id: `user-${i}`,
            name: `User ${i}`
          },
          user: {
            id: 'user-456',
            name: 'Admin User',
            email: 'admin@example.com',
            role: 'System Manager'
          },
          system: {
            service: 'UserService',
            method: 'createUser',
            endpoint: '/api/users',
            ip: '192.168.1.1',
            userAgent: 'Mozilla/5.0 (Test Browser)',
            requestId: `req-${i}`,
            sessionId: 'sess-456'
          },
          data: {
            before: null,
            after: { name: `User ${i}` },
            changes: []
          },
          metadata: {
            source: 'web_ui',
            category: 'user_management',
            priority: 'medium' as const,
            tags: {
              department: 'IT'
            },
            customData: {
              approvalRequired: false
            }
          }
        });
      }

      const reportRequest = {
        dateRange: {
          startDate: new Date(Date.now() - 24 * 60 * 60 * 1000),
          endDate: new Date()
        },
        filters: {
          entityType: 'User',
          operation: 'create'
        },
        options: {
          includeDetails: true,
          includeStatistics: true,
          includeIntegrityCheck: true,
          format: 'json' as const
        },
        requestedBy: 'admin'
      };

      const result = await service.generateAuditReport(reportRequest);

      expect(result).toBeDefined();
      expect(result.title).toBe('Audit Report');
      expect(result.generatedAt).toBeDefined();
      expect(result.generatedBy).toBe('admin');
      expect(result.dateRange).toBeDefined();
      expect(result.summary).toBeDefined();
      expect(result.statistics).toBeDefined();
      expect(result.records).toBeDefined();
      expect(result.integrityCheck).toBeDefined();
      expect(result.format).toBe('json');
    });

    it('should generate CSV format report', async () => {
      // Create some records
      await service.createAuditRecord({
        operation: 'create' as const,
        entity: {
          type: 'User',
          id: 'user-123',
          name: 'Test User'
        },
        user: {
          id: 'user-456',
          name: 'Admin User',
          email: 'admin@example.com',
          role: 'System Manager'
        },
        system: {
          service: 'UserService',
          method: 'createUser',
          endpoint: '/api/users',
          ip: '192.168.1.1',
          userAgent: 'Mozilla/5.0 (Test Browser)',
          requestId: 'req-123',
          sessionId: 'sess-456'
        },
        data: {
          before: null,
          after: { name: 'Test User' },
          changes: []
        },
        metadata: {
          source: 'web_ui',
          category: 'user_management',
          priority: 'medium' as const,
          tags: {},
          customData: {}
        }
      });

      const reportRequest = {
        dateRange: {
          startDate: new Date(Date.now() - 24 * 60 * 60 * 1000),
          endDate: new Date()
        },
        filters: {},
        options: {
          includeDetails: false,
          includeStatistics: true,
          includeIntegrityCheck: false,
          format: 'csv' as const
        },
        requestedBy: 'admin'
      };

      const result = await service.generateAuditReport(reportRequest);

      expect(result.format).toBe('csv');
      expect(result.csvData).toBeDefined();
      expect(result.csvData).toContain('Timestamp,Operation,Entity Type,Entity ID,User ID,Service,Method');
    });
  });

  describe('exportAuditData', () => {
    it('should export audit data successfully', async () => {
      // Create some records
      for (let i = 0; i < 3; i++) {
        await service.createAuditRecord({
          operation: 'create' as const,
          entity: {
            type: 'User',
            id: `user-${i}`,
            name: `User ${i}`
          },
          user: {
            id: 'user-456',
            name: 'Admin User',
            email: 'admin@example.com',
            role: 'System Manager'
          },
          system: {
            service: 'UserService',
            method: 'createUser',
            endpoint: '/api/users',
            ip: '192.168.1.1',
            userAgent: 'Mozilla/5.0 (Test Browser)',
            requestId: `req-${i}`,
            sessionId: 'sess-456'
          },
          data: {
            before: null,
            after: { name: `User ${i}` },
            changes: []
          },
          metadata: {
            source: 'web_ui',
            category: 'user_management',
            priority: 'medium' as const,
            tags: {},
            customData: {}
          }
        });
      }

      const exportRequest = {
        dateRange: {
          startDate: new Date(Date.now() - 24 * 60 * 60 * 1000),
          endDate: new Date()
        },
        filters: {
          entityType: 'User'
        },
        format: 'json' as const,
        options: {
          includeHashes: true,
          includeData: true,
          compress: false
        },
        requestedBy: 'admin'
      };

      const result = await service.exportAuditData(exportRequest);

      expect(result).toBeDefined();
      expect(result.format).toBe('json');
      expect(result.exportedAt).toBeDefined();
      expect(result.requestedBy).toBe('admin');
      expect(result.records).toHaveLength(3);
      expect(result.fileName).toContain('audit_export');
      expect(result.fileSize).toBeGreaterThan(0);
    });

    it('should export compressed data', async () => {
      await service.createAuditRecord({
        operation: 'create' as const,
        entity: {
          type: 'User',
          id: 'user-123',
          name: 'Test User'
        },
        user: {
          id: 'user-456',
          name: 'Admin User',
          email: 'admin@example.com',
          role: 'System Manager'
        },
        system: {
          service: 'UserService',
          method: 'createUser',
          endpoint: '/api/users',
          ip: '192.168.1.1',
          userAgent: 'Mozilla/5.0 (Test Browser)',
          requestId: 'req-123',
          sessionId: 'sess-456'
        },
        data: {
          before: null,
          after: { name: 'Test User' },
          changes: []
        },
        metadata: {
          source: 'web_ui',
          category: 'user_management',
          priority: 'medium' as const,
          tags: {},
          customData: {}
        }
      });

      const exportRequest = {
        dateRange: {
          startDate: new Date(Date.now() - 24 * 60 * 60 * 1000),
          endDate: new Date()
        },
        filters: {},
        format: 'json' as const,
        options: {
          includeHashes: true,
          includeData: true,
          compress: true
        },
        requestedBy: 'admin'
      };

      const result = await service.exportAuditData(exportRequest);

      expect(result.compressed).toBe(true);
      expect(result.fileName).toContain('.json.gz');
    });
  });

  describe('Performance Tests', () => {
    it('should handle large volume audit records efficiently', async () => {
      const startTime = Date.now();
      
      // Create many audit records
      const promises = [];
      for (let i = 0; i < 100; i++) {
        promises.push(
          service.createAuditRecord({
            operation: 'create' as const,
            entity: {
              type: 'User',
              id: `user-${i}`,
              name: `User ${i}`
            },
            user: {
              id: 'user-456',
              name: 'Admin User',
              email: 'admin@example.com',
              role: 'System Manager'
            },
            system: {
              service: 'UserService',
              method: 'createUser',
              endpoint: '/api/users',
              ip: '192.168.1.1',
              userAgent: 'Mozilla/5.0 (Test Browser)',
              requestId: `req-${i}`,
              sessionId: 'sess-456'
            },
            data: {
              before: null,
              after: { name: `User ${i}` },
              changes: []
            },
            metadata: {
              source: 'web_ui',
              category: 'user_management',
              priority: 'medium' as const,
              tags: {},
              customData: {}
            }
          })
        );
      }

      const results = await Promise.all(promises);

      const endTime = Date.now();
      const duration = endTime - startTime;

      expect(results).toHaveLength(100);
      expect(results.every(result => result.hash)).toBe(true);
      expect(duration).toBeLessThan(10000); // Should complete within 10 seconds
    });

    it('should handle concurrent audit record creation', async () => {
      const concurrentRecords = 10;
      const promises = [];

      for (let i = 0; i < concurrentRecords; i++) {
        promises.push(
          service.createAuditRecord({
            operation: 'create' as const,
            entity: {
              type: 'User',
              id: `concurrent-user-${i}`,
              name: `Concurrent User ${i}`
            },
            user: {
              id: 'user-456',
              name: 'Admin User',
              email: 'admin@example.com',
              role: 'System Manager'
            },
            system: {
              service: 'UserService',
              method: 'createUser',
              endpoint: '/api/users',
              ip: '192.168.1.1',
              userAgent: 'Mozilla/5.0 (Test Browser)',
              requestId: `concurrent-req-${i}`,
              sessionId: 'sess-456'
            },
            data: {
              before: null,
              after: { name: `Concurrent User ${i}` },
              changes: []
            },
            metadata: {
              source: 'web_ui',
              category: 'user_management',
              priority: 'medium' as const,
              tags: {},
              customData: {}
            }
          })
        );
      }

      const results = await Promise.all(promises);

      results.forEach(result => {
        expect(result.hash).toBeDefined();
        expect(result.verified).toBe(false);
      });
    });
  });

  describe('Security Tests', () => {
    it('should prevent hash collision attacks', async () => {
      const record = await service.createAuditRecord({
        operation: 'create' as const,
        entity: {
          type: 'User',
          id: 'user-123',
          name: 'Test User'
        },
        user: {
          id: 'user-456',
          name: 'Admin User',
          email: 'admin@example.com',
          role: 'System Manager'
        },
        system: {
          service: 'UserService',
          method: 'createUser',
          endpoint: '/api/users',
          ip: '192.168.1.1',
          userAgent: 'Mozilla/5.0 (Test Browser)',
          requestId: 'req-123',
          sessionId: 'sess-456'
        },
        data: {
          before: null,
          after: { name: 'Test User' },
          changes: []
        },
        metadata: {
          source: 'web_ui',
          category: 'user_management',
          priority: 'medium' as const,
          tags: {},
          customData: {}
        }
      });

      // Hash should be unique and secure
      expect(record.hash).toMatch(/^[a-f0-9]{64}$/);
      expect(record.hash).toHaveLength(64); // SHA-256
      
      // Different records should have different hashes
      const record2 = await service.createAuditRecord({
        operation: 'create' as const,
        entity: {
          type: 'User',
          id: 'user-456',
          name: 'Another User'
        },
        user: {
          id: 'user-456',
          name: 'Admin User',
          email: 'admin@example.com',
          role: 'System Manager'
        },
        system: {
          service: 'UserService',
          method: 'createUser',
          endpoint: '/api/users',
          ip: '192.168.1.1',
          userAgent: 'Mozilla/5.0 (Test Browser)',
          requestId: 'req-456',
          sessionId: 'sess-456'
        },
        data: {
          before: null,
          after: { name: 'Another User' },
          changes: []
        },
        metadata: {
          source: 'web_ui',
          category: 'user_management',
          priority: 'medium' as const,
          tags: {},
          customData: {}
        }
      });

      expect(record.hash).not.toBe(record2.hash);
    });

    it('should validate input data for security', async () => {
      const maliciousRequest = {
        operation: 'create' as const,
        entity: {
          type: '<script>alert("xss")</script>', // XSS attempt
          id: '../../../etc/passwd', // Path traversal attempt
          name: 'Test User'
        },
        user: {
          id: 'user-456',
          name: 'Admin User',
          email: 'admin@example.com',
          role: 'System Manager'
        },
        system: {
          service: 'UserService',
          method: 'createUser',
          endpoint: '/api/users',
          ip: '192.168.1.1',
          userAgent: '<script>alert("xss")</script>', // XSS in user agent
          requestId: 'req-123',
          sessionId: 'sess-456'
        },
        data: {
          before: null,
          after: { name: 'Test User' },
          changes: []
        },
        metadata: {
          source: 'web_ui',
          category: 'user_management',
          priority: 'medium' as const,
          tags: {
            malicious: '<script>alert("xss")</script>'
          },
          customData: {
            payload: '../../../etc/passwd'
          }
        }
      };

      await expect(service.createAuditRecord(maliciousRequest)).rejects.toThrow();
    });
  });

  describe('Error Handling', () => {
    it('should handle database errors gracefully', async () => {
      const validRequest = {
        operation: 'create' as const,
        entity: {
          type: 'User',
          id: 'user-123',
          name: 'Test User'
        },
        user: {
          id: 'user-456',
          name: 'Admin User',
          email: 'admin@example.com',
          role: 'System Manager'
        },
        system: {
          service: 'UserService',
          method: 'createUser',
          endpoint: '/api/users',
          ip: '192.168.1.1',
          userAgent: 'Mozilla/5.0 (Test Browser)',
          requestId: 'req-123',
          sessionId: 'sess-456'
        },
        data: {
          before: null,
          after: { name: 'Test User' },
          changes: []
        },
        metadata: {
          source: 'web_ui',
          category: 'user_management',
          priority: 'medium' as const,
          tags: {},
          customData: {}
        }
      };

      erpNextClient.insert.mockRejectedValue(new Error('Database connection failed'));

      await expect(service.createAuditRecord(validRequest)).rejects.toThrow('Failed to create audit record');
    });

    it('should handle cache service errors gracefully', async () => {
      const validRequest = {
        operation: 'create' as const,
        entity: {
          type: 'User',
          id: 'user-123',
          name: 'Test User'
        },
        user: {
          id: 'user-456',
          name: 'Admin User',
          email: 'admin@example.com',
          role: 'System Manager'
        },
        system: {
          service: 'UserService',
          method: 'createUser',
          endpoint: '/api/users',
          ip: '192.168.1.1',
          userAgent: 'Mozilla/5.0 (Test Browser)',
          requestId: 'req-123',
          sessionId: 'sess-456'
        },
        data: {
          before: null,
          after: { name: 'Test User' },
          changes: []
        },
        metadata: {
          source: 'web_ui',
          category: 'user_management',
          priority: 'medium' as const,
          tags: {},
          customData: {}
        }
      };

      cacheService.get.mockRejectedValue(new Error('Cache service unavailable'));
      cacheService.set.mockRejectedValue(new Error('Cache service unavailable'));

      // Should still work even if cache fails
      const result = await service.createAuditRecord(validRequest);

      expect(result).toBeDefined();
      expect(result.hash).toBeDefined();
    });
  });
});
