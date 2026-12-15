import { Test, TestingModule } from '@nestjs/testing';
import { ApiRateLimitingService } from '../api-rate-limiting.service';
import { ConfigService } from '@nestjs/config';
import { ErpNextClientService } from '../../erpnext/erpnext-client.service';
import { EventBusService } from '../../../events/event-bus.service';
import { CacheService } from '../cache.service';

describe('ApiRateLimitingService', () => {
  let service: ApiRateLimitingService;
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
        ApiRateLimitingService,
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

    service = module.get<ApiRateLimitingService>(ApiRateLimitingService);
    configService = module.get(ConfigService);
    erpNextClient = module.get(ErpNextClientService);
    eventBus = module.get(EventBusService);
    cacheService = module.get(CacheService);
  });

  describe('onModuleInit', () => {
    it('should initialize service successfully', async () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      
      await service.onModuleInit();
      
      expect(consoleSpy).toHaveBeenCalledWith('API Rate Limiting Service initialized');
      expect(eventBus.subscribe).toHaveBeenCalledTimes(3); // 3 event listeners
      
      consoleSpy.mockRestore();
    });
  });

  describe('checkRateLimit', () => {
    it('should allow request within limits', async () => {
      const rateLimitRequest = {
        key: 'user-123',
        algorithm: 'token_bucket' as const,
        limit: 100,
        window: 60000, // 1 minute
        cost: 1,
        userId: 'user-123',
        endpoint: '/api/users',
        method: 'GET',
        ip: '192.168.1.1'
      };

      cacheService.get.mockResolvedValue(null);
      cacheService.set.mockResolvedValue('OK');

      const result = await service.checkRateLimit(rateLimitRequest);

      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(99);
      expect(result.resetTime).toBeDefined();
      expect(result.retryAfter).toBeUndefined();
      expect(cacheService.get).toHaveBeenCalled();
      expect(cacheService.set).toHaveBeenCalled();
    });

    it('should deny request exceeding limits', async () => {
      const rateLimitRequest = {
        key: 'user-123',
        algorithm: 'token_bucket' as const,
        limit: 10,
        window: 60000,
        cost: 1,
        userId: 'user-123',
        endpoint: '/api/users',
        method: 'GET',
        ip: '192.168.1.1'
      };

      // Mock existing rate limit data (already at limit)
      cacheService.get.mockResolvedValue(JSON.stringify({
        tokens: 0,
        lastRefill: Date.now(),
        windowStart: Date.now() - 30000
      }));

      const result = await service.checkRateLimit(rateLimitRequest);

      expect(result.allowed).toBe(false);
      expect(result.remaining).toBe(0);
      expect(result.retryAfter).toBeGreaterThan(0);
    });

    it('should handle token bucket algorithm', async () => {
      const rateLimitRequest = {
        key: 'user-123',
        algorithm: 'token_bucket' as const,
        limit: 10,
        window: 60000,
        cost: 1,
        userId: 'user-123',
        endpoint: '/api/users',
        method: 'GET',
        ip: '192.168.1.1'
      };

      cacheService.get.mockResolvedValue(null);
      cacheService.set.mockResolvedValue('OK');

      const result = await service.checkRateLimit(rateLimitRequest);

      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(9);
      expect(result.algorithm).toBe('token_bucket');
    });

    it('should handle sliding window algorithm', async () => {
      const rateLimitRequest = {
        key: 'user-123',
        algorithm: 'sliding_window' as const,
        limit: 10,
        window: 60000,
        cost: 1,
        userId: 'user-123',
        endpoint: '/api/users',
        method: 'GET',
        ip: '192.168.1.1'
      };

      cacheService.get.mockResolvedValue(null);
      cacheService.set.mockResolvedValue('OK');

      const result = await service.checkRateLimit(rateLimitRequest);

      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(9);
      expect(result.algorithm).toBe('sliding_window');
    });

    it('should handle fixed window algorithm', async () => {
      const rateLimitRequest = {
        key: 'user-123',
        algorithm: 'fixed_window' as const,
        limit: 10,
        window: 60000,
        cost: 1,
        userId: 'user-123',
        endpoint: '/api/users',
        method: 'GET',
        ip: '192.168.1.1'
      };

      cacheService.get.mockResolvedValue(null);
      cacheService.set.mockResolvedValue('OK');

      const result = await service.checkRateLimit(rateLimitRequest);

      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(9);
      expect(result.algorithm).toBe('fixed_window');
    });

    it('should handle leaky bucket algorithm', async () => {
      const rateLimitRequest = {
        key: 'user-123',
        algorithm: 'leaky_bucket' as const,
        limit: 10,
        window: 60000,
        cost: 1,
        userId: 'user-123',
        endpoint: '/api/users',
        method: 'GET',
        ip: '192.168.1.1'
      };

      cacheService.get.mockResolvedValue(null);
      cacheService.set.mockResolvedValue('OK');

      const result = await service.checkRateLimit(rateLimitRequest);

      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(9);
      expect(result.algorithm).toBe('leaky_bucket');
    });

    it('should apply penalties for repeated violations', async () => {
      const rateLimitRequest = {
        key: 'user-123',
        algorithm: 'token_bucket' as const,
        limit: 10,
        window: 60000,
        cost: 1,
        userId: 'user-123',
        endpoint: '/api/users',
        method: 'GET',
        ip: '192.168.1.1'
      };

      // Mock violation history
      cacheService.get.mockResolvedValue(JSON.stringify({
        tokens: 0,
        lastRefill: Date.now(),
        windowStart: Date.now() - 30000,
        violations: 5,
        lastViolation: Date.now() - 10000
      }));

      const result = await service.checkRateLimit(rateLimitRequest);

      expect(result.allowed).toBe(false);
      expect(result.penaltyApplied).toBe(true);
      expect(result.retryAfter).toBeGreaterThan(60000); // Increased penalty
    });
  });

  describe('createRateLimitRule', () => {
    it('should create rate limit rule successfully', async () => {
      const ruleRequest = {
        name: 'User API Limit',
        description: 'Rate limit for user API endpoints',
        entityType: 'User',
        keyPattern: 'user-{userId}',
        algorithm: 'token_bucket' as const,
        limit: 100,
        window: 60000,
        cost: 1,
        conditions: [
          {
            field: 'endpoint',
            operator: 'starts_with' as const,
            value: '/api/users'
          },
          {
            field: 'method',
            operator: 'in' as const,
            value: ['GET', 'POST']
          }
        ],
        penalties: [
          {
            threshold: 10,
            action: 'increase_penalty' as const,
            multiplier: 2,
            duration: 300000
          },
          {
            threshold: 20,
            action: 'block_temporarily' as const,
            duration: 600000
          }
        ],
        isActive: true,
        isPublic: false,
        tags: {
          category: 'api',
          type: 'user_limit'
        },
        createdBy: 'admin'
      };

      const result = await service.createRateLimitRule(ruleRequest);

      expect(result).toBeDefined();
      expect(result.name).toBe('User API Limit');
      expect(result.entityType).toBe('User');
      expect(result.algorithm).toBe('token_bucket');
      expect(result.limit).toBe(100);
      expect(result.window).toBe(60000);
      expect(result.cost).toBe(1);
      expect(result.isActive).toBe(true);
      expect(result.createdBy).toBe('admin');
      expect(erpNextClient.insert).toHaveBeenCalledWith('Rate Limit Rule', expect.any(Object));
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'rate_limit_rule_created',
        payload: expect.objectContaining({
          rule: expect.objectContaining({
            name: 'User API Limit'
          })
        })
      });
    });

    it('should validate rule configuration', async () => {
      const invalidRuleRequest = {
        name: 'Invalid Rule',
        description: 'Rule with invalid configuration',
        entityType: 'User',
        keyPattern: 'user-{userId}',
        algorithm: 'invalid_algorithm' as any,
        limit: -1, // Invalid limit
        window: 60000,
        cost: 1,
        conditions: [],
        penalties: [],
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      };

      await expect(service.createRateLimitRule(invalidRuleRequest)).rejects.toThrow('Invalid algorithm');
    });
  });

  describe('getRateLimitRules', () => {
    it('should return filtered rate limit rules', async () => {
      // Create some rules first
      const rules = [];
      for (let i = 0; i < 5; i++) {
        const rule = await service.createRateLimitRule({
          name: `Test Rule ${i}`,
          description: `Test rule ${i}`,
          entityType: i % 2 === 0 ? 'User' : 'Role',
          keyPattern: 'test-{id}',
          algorithm: 'token_bucket' as const,
          limit: 100,
          window: 60000,
          cost: 1,
          conditions: [],
          penalties: [],
          isActive: i % 2 === 0,
          isPublic: false,
          tags: {},
          createdBy: 'admin'
        });
        rules.push(rule);
      }

      const result = await service.getRateLimitRules({
        entityType: 'User',
        isActive: true
      });

      expect(result.rules).toHaveLength(2);
      expect(result.total).toBe(2);
      result.rules.forEach(rule => {
        expect(rule.entityType).toBe('User');
        expect(rule.isActive).toBe(true);
      });
    });

    it('should handle pagination', async () => {
      // Create many rules
      for (let i = 0; i < 25; i++) {
        await service.createRateLimitRule({
          name: `Test Rule ${i}`,
          description: `Test rule ${i}`,
          entityType: 'User',
          keyPattern: 'test-{id}',
          algorithm: 'token_bucket' as const,
          limit: 100,
          window: 60000,
          cost: 1,
          conditions: [],
          penalties: [],
          isActive: true,
          isPublic: false,
          tags: {},
          createdBy: 'admin'
        });
      }

      const result = await service.getRateLimitRules({
        createdBy: 'admin',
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

  describe('updateRateLimitRule', () => {
    it('should update rate limit rule successfully', async () => {
      const rule = await service.createRateLimitRule({
        name: 'Original Rule',
        description: 'Original description',
        entityType: 'User',
        keyPattern: 'user-{userId}',
        algorithm: 'token_bucket' as const,
        limit: 100,
        window: 60000,
        cost: 1,
        conditions: [],
        penalties: [],
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      });

      const updates = {
        name: 'Updated Rule',
        description: 'Updated description',
        limit: 200,
        isActive: false
      };

      const result = await service.updateRateLimitRule(rule.id, updates);

      expect(result.name).toBe('Updated Rule');
      expect(result.description).toBe('Updated description');
      expect(result.limit).toBe(200);
      expect(result.isActive).toBe(false);
      expect(result.updatedAt).toBeDefined();
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'rate_limit_rule_updated',
        payload: expect.objectContaining({
          rule: expect.objectContaining({
            name: 'Updated Rule'
          })
        })
      });
    });

    it('should throw error for non-existent rule', async () => {
      await expect(service.updateRateLimitRule('non-existent-id', {})).rejects.toThrow('Rate limit rule not found');
    });
  });

  describe('deleteRateLimitRule', () => {
    it('should delete rate limit rule successfully', async () => {
      const rule = await service.createRateLimitRule({
        name: 'Test Rule',
        description: 'Test rule deletion',
        entityType: 'User',
        keyPattern: 'user-{userId}',
        algorithm: 'token_bucket' as const,
        limit: 100,
        window: 60000,
        cost: 1,
        conditions: [],
        penalties: [],
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      });

      await service.deleteRateLimitRule(rule.id);

      await expect(service.getRateLimitRules({ id: rule.id })).rejects.toThrow('Rate limit rule not found');
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'rate_limit_rule_deleted',
        payload: expect.objectContaining({
          ruleId: rule.id
        })
      });
    });

    it('should throw error for non-existent rule', async () => {
      await expect(service.deleteRateLimitRule('non-existent-id')).rejects.toThrow('Rate limit rule not found');
    });
  });

  describe('getRateLimitStatistics', () => {
    it('should return statistics for time range', async () => {
      // Create some rules and perform rate limit checks
      for (let i = 0; i < 5; i++) {
        await service.createRateLimitRule({
          name: `Test Rule ${i}`,
          description: `Test rule ${i}`,
          entityType: i % 2 === 0 ? 'User' : 'Role',
          keyPattern: 'test-{id}',
          algorithm: 'token_bucket' as const,
          limit: 100,
          window: 60000,
          cost: 1,
          conditions: [],
          penalties: [],
          isActive: true,
          isPublic: false,
          tags: {},
          createdBy: 'admin'
        });
      }

      // Perform some rate limit checks
      cacheService.get.mockResolvedValue(null);
      cacheService.set.mockResolvedValue('OK');

      await service.checkRateLimit({
        key: 'user-123',
        algorithm: 'token_bucket',
        limit: 100,
        window: 60000,
        cost: 1,
        userId: 'user-123',
        endpoint: '/api/users',
        method: 'GET',
        ip: '192.168.1.1'
      });

      const statistics = await service.getRateLimitStatistics('day');

      expect(statistics).toBeDefined();
      expect(statistics.totalRules).toBe(5);
      expect(statistics.activeRules).toBe(5);
      expect(statistics.rulesByEntityType).toBeDefined();
      expect(statistics.rulesByAlgorithm).toBeDefined();
      expect(statistics.totalChecks).toBe(1);
      expect(statistics.allowedRequests).toBe(1);
      expect(statistics.blockedRequests).toBe(0);
      expect(statistics.allowRate).toBe(100);
    });

    it('should cache statistics', async () => {
      cacheService.get.mockResolvedValue(null);
      cacheService.set.mockResolvedValue('OK');

      await service.getRateLimitStatistics('day');

      expect(cacheService.get).toHaveBeenCalledWith('rate_limit_stats_day');
      expect(cacheService.set).toHaveBeenCalledWith(
        'rate_limit_stats_day',
        expect.any(String),
        300
      );
    });
  });

  describe('resetRateLimit', () => {
    it('should reset rate limit for key', async () => {
      const resetRequest = {
        key: 'user-123',
        userId: 'admin',
        reason: 'Manual reset for testing'
      };

      cacheService.delete.mockResolvedValue('OK');

      const result = await service.resetRateLimit(resetRequest);

      expect(result).toBeDefined();
      expect(result.key).toBe('user-123');
      expect(result.resetAt).toBeDefined();
      expect(result.reason).toBe('Manual reset for testing');
      expect(cacheService.delete).toHaveBeenCalled();
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'rate_limit_reset',
        payload: expect.objectContaining({
          reset: expect.objectContaining({
            key: 'user-123'
          })
        })
      });
    });

    it('should reset rate limit with pattern', async () => {
      const resetRequest = {
        keyPattern: 'user-*',
        userId: 'admin',
        reason: 'Bulk reset for maintenance'
      };

      cacheService.delete.mockResolvedValue('OK');

      const result = await service.resetRateLimit(resetRequest);

      expect(result).toBeDefined();
      expect(result.keyPattern).toBe('user-*');
      expect(result.resetCount).toBeGreaterThan(0);
      expect(result.reason).toBe('Bulk reset for maintenance');
    });
  });

  describe('getRateLimitHistory', () => {
    it('should return rate limit history', async () => {
      // Perform some rate limit checks first
      cacheService.get.mockResolvedValue(null);
      cacheService.set.mockResolvedValue('OK');

      await service.checkRateLimit({
        key: 'user-123',
        algorithm: 'token_bucket',
        limit: 100,
        window: 60000,
        cost: 1,
        userId: 'user-123',
        endpoint: '/api/users',
        method: 'GET',
        ip: '192.168.1.1'
      });

      const history = await service.getRateLimitHistory({
        key: 'user-123',
        userId: 'user-123'
      });

      expect(history).toBeDefined();
      expect(history.entries).toHaveLength(1);
      expect(history.total).toBe(1);
      history.entries.forEach(entry => {
        expect(entry.key).toBe('user-123');
        expect(entry.userId).toBe('user-123');
      });
    });

    it('should filter history by status', async () => {
      // Perform checks with different results
      cacheService.get.mockResolvedValueOnce(null);
      cacheService.set.mockResolvedValue('OK');

      await service.checkRateLimit({
        key: 'user-123',
        algorithm: 'token_bucket',
        limit: 10,
        window: 60000,
        cost: 1,
        userId: 'user-123',
        endpoint: '/api/users',
        method: 'GET',
        ip: '192.168.1.1'
      });

      // Mock blocked request
      cacheService.get.mockResolvedValueOnce(JSON.stringify({
        tokens: 0,
        lastRefill: Date.now(),
        windowStart: Date.now() - 30000
      }));

      await service.checkRateLimit({
        key: 'user-123',
        algorithm: 'token_bucket',
        limit: 10,
        window: 60000,
        cost: 1,
        userId: 'user-123',
        endpoint: '/api/users',
        method: 'GET',
        ip: '192.168.1.1'
      });

      const allowedHistory = await service.getRateLimitHistory({
        key: 'user-123',
        allowed: true
      });

      const blockedHistory = await service.getRateLimitHistory({
        key: 'user-123',
        allowed: false
      });

      expect(allowedHistory.entries).toHaveLength(1);
      expect(allowedHistory.entries[0].allowed).toBe(true);

      expect(blockedHistory.entries).toHaveLength(1);
      expect(blockedHistory.entries[0].allowed).toBe(false);
    });
  });

  describe('testRateLimitRule', () => {
    it('should test rate limit rule successfully', async () => {
      const rule = await service.createRateLimitRule({
        name: 'Test Rule',
        description: 'Test rule validation',
        entityType: 'User',
        keyPattern: 'user-{userId}',
        algorithm: 'token_bucket',
        limit: 5,
        window: 60000,
        cost: 1,
        conditions: [],
        penalties: [],
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      });

      const testScenarios = [
        {
          key: 'user-123',
          requests: 3,
          expectedAllowed: true
        },
        {
          key: 'user-456',
          requests: 6,
          expectedAllowed: false
        }
      ];

      const result = await service.testRateLimitRule(rule.id, testScenarios);

      expect(result).toBeDefined();
      expect(result.ruleId).toBe(rule.id);
      expect(result.testResults).toHaveLength(2);
      expect(result.testResults[0].allowed).toBe(true);
      expect(result.testResults[1].allowed).toBe(false);
      expect(result.successRate).toBe(0.5);
    });

    it('should throw error for non-existent rule', async () => {
      await expect(service.testRateLimitRule('non-existent-id', [])).rejects.toThrow('Rate limit rule not found');
    });
  });

  describe('Performance Tests', () => {
    it('should handle high volume rate limit checks efficiently', async () => {
      const startTime = Date.now();
      
      // Perform many rate limit checks
      const promises = [];
      for (let i = 0; i < 1000; i++) {
        promises.push(
          service.checkRateLimit({
            key: `user-${i}`,
            algorithm: 'token_bucket',
            limit: 100,
            window: 60000,
            cost: 1,
            userId: `user-${i}`,
            endpoint: '/api/users',
            method: 'GET',
            ip: `192.168.1.${i % 255}`
          })
        );
      }

      const results = await Promise.all(promises);

      const endTime = Date.now();
      const duration = endTime - startTime;

      expect(results).toHaveLength(1000);
      expect(results.every(result => result.allowed)).toBe(true);
      expect(duration).toBeLessThan(5000); // Should complete within 5 seconds
    });

    it('should handle concurrent checks for same key', async () => {
      const concurrentChecks = 10;
      const promises = [];

      for (let i = 0; i < concurrentChecks; i++) {
        promises.push(
          service.checkRateLimit({
            key: 'user-123',
            algorithm: 'token_bucket',
            limit: 20,
            window: 60000,
            cost: 1,
            userId: 'user-123',
            endpoint: '/api/users',
            method: 'GET',
            ip: '192.168.1.1'
          })
        );
      }

      const results = await Promise.all(promises);

      expect(results).toHaveLength(10);
      expect(results[0].allowed).toBe(true);
      expect(results[0].remaining).toBe(19);
    });
  });

  describe('Algorithm Tests', () => {
    it('should handle token bucket refill', async () => {
      const rateLimitRequest = {
        key: 'user-123',
        algorithm: 'token_bucket',
        limit: 10,
        window: 60000, // 1 minute
        cost: 1,
        userId: 'user-123',
        endpoint: '/api/users',
        method: 'GET',
        ip: '192.168.1.1'
      };

      // Mock existing bucket with some tokens used
      const pastTime = Date.now() - 30000; // 30 seconds ago
      cacheService.get.mockResolvedValue(JSON.stringify({
        tokens: 5,
        lastRefill: pastTime,
        windowStart: pastTime
      }));
      cacheService.set.mockResolvedValue('OK');

      const result = await service.checkRateLimit(rateLimitRequest);

      expect(result.allowed).toBe(true);
      // Should have refilled some tokens (5 tokens over 30 seconds = 2.5 tokens)
      expect(result.remaining).toBeGreaterThan(5);
    });

    it('should handle sliding window cleanup', async () => {
      const rateLimitRequest = {
        key: 'user-123',
        algorithm: 'sliding_window',
        limit: 10,
        window: 60000,
        cost: 1,
        userId: 'user-123',
        endpoint: '/api/users',
        method: 'GET',
        ip: '192.168.1.1'
      };

      // Mock existing window with old requests
      const oldTime = Date.now() - 70000; // 70 seconds ago (outside window)
      cacheService.get.mockResolvedValue(JSON.stringify({
        requests: [
          { timestamp: oldTime },
          { timestamp: Date.now() - 10000 } // Recent request
        ]
      }));
      cacheService.set.mockResolvedValue('OK');

      const result = await service.checkRateLimit(rateLimitRequest);

      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(9); // Only 1 recent request in window
    });

    it('should handle fixed window reset', async () => {
      const rateLimitRequest = {
        key: 'user-123',
        algorithm: 'fixed_window',
        limit: 10,
        window: 60000,
        cost: 1,
        userId: 'user-123',
        endpoint: '/api/users',
        method: 'GET',
        ip: '192.168.1.1'
      };

      // Mock existing window that should be reset
      const oldWindowStart = Date.now() - 70000; // 70 seconds ago
      cacheService.get.mockResolvedValue(JSON.stringify({
        count: 8,
        windowStart: oldWindowStart
      }));
      cacheService.set.mockResolvedValue('OK');

      const result = await service.checkRateLimit(rateLimitRequest);

      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(9); // Window reset, count starts at 1
    });

    it('should handle leaky bucket processing', async () => {
      const rateLimitRequest = {
        key: 'user-123',
        algorithm: 'leaky_bucket',
        limit: 10,
        window: 60000,
        cost: 1,
        userId: 'user-123',
        endpoint: '/api/users',
        method: 'GET',
        ip: '192.168.1.1'
      };

      // Mock existing bucket with queue
      cacheService.get.mockResolvedValue(JSON.stringify({
        queue: [],
        lastProcess: Date.now() - 1000,
        capacity: 10,
        rate: 10 / 60 // 10 tokens per minute
      }));
      cacheService.set.mockResolvedValue('OK');

      const result = await service.checkRateLimit(rateLimitRequest);

      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(9);
    });
  });

  describe('Error Handling', () => {
    it('should handle cache service errors gracefully', async () => {
      const rateLimitRequest = {
        key: 'user-123',
        algorithm: 'token_bucket',
        limit: 100,
        window: 60000,
        cost: 1,
        userId: 'user-123',
        endpoint: '/api/users',
        method: 'GET',
        ip: '192.168.1.1'
      };

      cacheService.get.mockRejectedValue(new Error('Cache service unavailable'));
      cacheService.set.mockRejectedValue(new Error('Cache service unavailable'));

      // Should still work with fallback to in-memory storage
      const result = await service.checkRateLimit(rateLimitRequest);

      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(99);
    });

    it('should handle invalid algorithm gracefully', async () => {
      const rateLimitRequest = {
        key: 'user-123',
        algorithm: 'invalid_algorithm' as any,
        limit: 100,
        window: 60000,
        cost: 1,
        userId: 'user-123',
        endpoint: '/api/users',
        method: 'GET',
        ip: '192.168.1.1'
      };

      await expect(service.checkRateLimit(rateLimitRequest)).rejects.toThrow('Invalid algorithm');
    });

    it('should handle negative cost', async () => {
      const rateLimitRequest = {
        key: 'user-123',
        algorithm: 'token_bucket',
        limit: 100,
        window: 60000,
        cost: -1, // Invalid negative cost
        userId: 'user-123',
        endpoint: '/api/users',
        method: 'GET',
        ip: '192.168.1.1'
      };

      await expect(service.checkRateLimit(rateLimitRequest)).rejects.toThrow('Cost must be positive');
    });
  });

  describe('Security Tests', () => {
    it('should prevent rate limit bypass attempts', async () => {
      const rateLimitRequest = {
        key: '../../../etc/passwd', // Path traversal attempt
        algorithm: 'token_bucket',
        limit: 100,
        window: 60000,
        cost: 1,
        userId: 'user-123',
        endpoint: '/api/users',
        method: 'GET',
        ip: '192.168.1.1'
      };

      await expect(service.checkRateLimit(rateLimitRequest)).rejects.toThrow('Invalid key format');
    });

    it('should validate key patterns in rules', async () => {
      const maliciousRuleRequest = {
        name: 'Malicious Rule',
        description: 'Rule with dangerous pattern',
        entityType: 'User',
        keyPattern: '../../../etc/passwd', // Dangerous pattern
        algorithm: 'token_bucket',
        limit: 100,
        window: 60000,
        cost: 1,
        conditions: [],
        penalties: [],
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      };

      await expect(service.createRateLimitRule(maliciousRuleRequest)).rejects.toThrow('Invalid key pattern');
    });

    it('should handle IP-based rate limiting with IPv6', async () => {
      const rateLimitRequest = {
        key: 'user-123',
        algorithm: 'token_bucket',
        limit: 100,
        window: 60000,
        cost: 1,
        userId: 'user-123',
        endpoint: '/api/users',
        method: 'GET',
        ip: '2001:0db8:85a3:0000:0000:8a2e:0370:7334' // IPv6 address
      };

      cacheService.get.mockResolvedValue(null);
      cacheService.set.mockResolvedValue('OK');

      const result = await service.checkRateLimit(rateLimitRequest);

      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(99);
    });
  });
});
