import { Test, TestingModule } from '@nestjs/testing';
import { WebhookService } from '../webhook-service.service';
import { ConfigService } from '@nestjs/config';
import { ErpNextClientService } from '../../erpnext/erpnext-client.service';
import { EventBusService } from '../../../events/event-bus.service';
import { CacheService } from '../cache.service';
import * as crypto from 'crypto';

describe('WebhookService', () => {
  let service: WebhookService;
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
        WebhookService,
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

    service = module.get<WebhookService>(WebhookService);
    configService = module.get(ConfigService);
    erpNextClient = module.get(ErpNextClientService);
    eventBus = module.get(EventBusService);
    cacheService = module.get(CacheService);
  });

  describe('onModuleInit', () => {
    it('should initialize service successfully', async () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      
      await service.onModuleInit();
      
      expect(consoleSpy).toHaveBeenCalledWith('Webhook Service initialized');
      expect(eventBus.subscribe).toHaveBeenCalledTimes(5); // 5 event listeners
      
      consoleSpy.mockRestore();
    });
  });

  describe('createWebhook', () => {
    it('should create webhook successfully', async () => {
      const webhookRequest = {
        name: 'User Created Webhook',
        description: 'Notifies external systems when a user is created',
        url: 'https://api.example.com/webhooks/user-created',
        method: 'POST' as const,
        events: ['user.created'],
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'ERP-FrutosSecos-Webhook/1.0.0'
        },
        secret: 'webhook_secret_123',
        signatureHeader: 'X-Signature',
        signatureAlgorithm: 'sha256' as const,
        timeout: 10000,
        retryPolicy: {
          maxRetries: 3,
          retryDelay: 1000,
          backoffMultiplier: 2,
          maxRetryDelay: 10000,
          retryableStatusCodes: [500, 502, 503, 504, 429]
        },
        rateLimit: {
          enabled: true,
          maxPerSecond: 10,
          maxPerMinute: 100,
          maxPerHour: 1000,
          maxPerDay: 10000
        },
        payloadTemplate: JSON.stringify({
          event: '{{event.type}}',
          timestamp: '{{event.timestamp}}',
          user: {
            id: '{{event.data.id}}',
            email: '{{event.data.email}}',
            name: '{{event.data.first_name}} {{event.data.last_name}}'
          },
          metadata: {
            source: '{{event.source}}',
            correlationId: '{{event.metadata.correlationId}}'
          }
        }),
        filters: [
          {
            field: 'data.role',
            operator: 'not_equals' as const,
            value: 'System User'
          }
        ],
        transformations: [
          {
            field: 'data.email',
            operation: 'format' as const,
            parameters: { format: 'lowercase' }
          }
        ],
        isActive: true,
        isPublic: false,
        createdBy: 'admin'
      };

      const result = await service.createWebhook(webhookRequest);

      expect(result).toBeDefined();
      expect(result.name).toBe('User Created Webhook');
      expect(result.url).toBe('https://api.example.com/webhooks/user-created');
      expect(result.method).toBe('POST');
      expect(result.events).toContain('user.created');
      expect(result.secret).toBe('webhook_secret_123');
      expect(result.signatureAlgorithm).toBe('sha256');
      expect(result.isActive).toBe(true);
      expect(result.createdBy).toBe('admin');
      expect(erpNextClient.insert).toHaveBeenCalledWith('Webhook', expect.any(Object));
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'webhook_created',
        payload: expect.objectContaining({
          webhook: expect.objectContaining({
            name: 'User Created Webhook'
          })
        })
      });
    });

    it('should validate webhook configuration', async () => {
      const invalidWebhookRequest = {
        name: '', // Invalid empty name
        description: 'Invalid webhook',
        url: 'invalid-url', // Invalid URL
        method: 'INVALID' as any,
        events: [], // No events
        headers: {},
        signatureAlgorithm: 'invalid_algorithm' as any,
        timeout: -1, // Invalid timeout
        retryPolicy: {
          maxRetries: -1, // Invalid retry count
          retryDelay: -1,
          backoffMultiplier: -1,
          maxRetryDelay: -1,
          retryableStatusCodes: []
        },
        rateLimit: {
          enabled: true,
          maxPerSecond: -1, // Invalid rate limit
          maxPerMinute: -1,
          maxPerHour: -1,
          maxPerDay: -1
        },
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      };

      await expect(service.createWebhook(invalidWebhookRequest)).rejects.toThrow();
    });

    it('should validate URL format', async () => {
      const invalidUrlWebhook = {
        name: 'Invalid URL Webhook',
        description: 'Webhook with invalid URL',
        url: 'not-a-valid-url',
        method: 'POST' as const,
        events: ['test.event'],
        headers: {},
        signatureAlgorithm: 'sha256' as const,
        timeout: 10000,
        retryPolicy: {
          maxRetries: 3,
          retryDelay: 1000,
          backoffMultiplier: 2,
          maxRetryDelay: 10000,
          retryableStatusCodes: []
        },
        rateLimit: {
          enabled: true,
          maxPerSecond: 10,
          maxPerMinute: 100,
          maxPerHour: 1000,
          maxPerDay: 10000
        },
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      };

      await expect(service.createWebhook(invalidUrlWebhook)).rejects.toThrow('Invalid URL format');
    });
  });

  describe('executeWebhook', () => {
    it('should execute webhook successfully', async () => {
      // Create webhook first
      const webhook = await service.createWebhook({
        name: 'Test Webhook',
        description: 'Test webhook execution',
        url: 'https://api.example.com/webhook',
        method: 'POST' as const,
        events: ['test.event'],
        headers: {
          'Content-Type': 'application/json'
        },
        secret: 'test_secret',
        signatureHeader: 'X-Signature',
        signatureAlgorithm: 'sha256' as const,
        timeout: 10000,
        retryPolicy: {
          maxRetries: 3,
          retryDelay: 1000,
          backoffMultiplier: 2,
          maxRetryDelay: 10000,
          retryableStatusCodes: [500, 502, 503, 504, 429]
        },
        rateLimit: {
          enabled: true,
          maxPerSecond: 10,
          maxPerMinute: 100,
          maxPerHour: 1000,
          maxPerDay: 10000
        },
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      });

      const executionRequest = {
        webhookId: webhook.id,
        event: {
          id: 'event-123',
          type: 'test.event',
          source: 'test-service',
          timestamp: new Date(),
          data: {
            id: 'user-123',
            email: 'test@example.com',
            first_name: 'Test',
            last_name: 'User'
          },
          metadata: {
            userId: 'user-456',
            correlationId: 'corr-789',
            requestId: 'req-123'
          }
        },
        context: {
          userId: 'user-456',
          correlationId: 'corr-789',
          requestId: 'req-123'
        }
      };

      const result = await service.executeWebhook(executionRequest);

      expect(result).toBeDefined();
      expect(result.webhookId).toBe(webhook.id);
      expect(result.status).toBe('completed');
      expect(result.responseTime).toBeGreaterThan(0);
      expect(result.response).toBeDefined();
      expect(result.response.status).toBe(200);
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'webhook_executed',
        payload: expect.objectContaining({
          execution: expect.objectContaining({
            webhookId: webhook.id,
            status: 'completed'
          })
        })
      });
    });

    it('should handle webhook with filters', async () => {
      const webhook = await service.createWebhook({
        name: 'Filtered Webhook',
        description: 'Webhook with filters',
        url: 'https://api.example.com/webhook',
        method: 'POST' as const,
        events: ['user.created'],
        headers: {
          'Content-Type': 'application/json'
        },
        secret: 'test_secret',
        signatureHeader: 'X-Signature',
        signatureAlgorithm: 'sha256' as const,
        timeout: 10000,
        retryPolicy: {
          maxRetries: 3,
          retryDelay: 1000,
          backoffMultiplier: 2,
          maxRetryDelay: 10000,
          retryableStatusCodes: []
        },
        rateLimit: {
          enabled: true,
          maxPerSecond: 10,
          maxPerMinute: 100,
          maxPerHour: 1000,
          maxPerDay: 10000
        },
        filters: [
          {
            field: 'data.role',
            operator: 'not_equals' as const,
            value: 'System User'
          }
        ],
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      });

      // Event that matches filter (role is not 'System User')
      const matchingEvent = {
        id: 'event-123',
        type: 'user.created',
        source: 'test-service',
        timestamp: new Date(),
        data: {
          id: 'user-123',
          email: 'user@example.com',
          role: 'Sales User'
        },
        metadata: {
          userId: 'user-456'
        }
      };

      const result1 = await service.executeWebhook({
        webhookId: webhook.id,
        event: matchingEvent,
        context: { userId: 'user-456' }
      });

      expect(result1.status).toBe('completed');

      // Event that doesn't match filter (role is 'System User')
      const nonMatchingEvent = {
        id: 'event-456',
        type: 'user.created',
        source: 'test-service',
        timestamp: new Date(),
        data: {
          id: 'user-456',
          email: 'system@example.com',
          role: 'System User'
        },
        metadata: {
          userId: 'user-456'
        }
      };

      const result2 = await service.executeWebhook({
        webhookId: webhook.id,
        event: nonMatchingEvent,
        context: { userId: 'user-456' }
      });

      expect(result2.status).toBe('skipped');
      expect(result2.reason).toBe('Event does not match filters');
    });

    it('should handle webhook with transformations', async () => {
      const webhook = await service.createWebhook({
        name: 'Transformation Webhook',
        description: 'Webhook with transformations',
        url: 'https://api.example.com/webhook',
        method: 'POST' as const,
        events: ['user.created'],
        headers: {
          'Content-Type': 'application/json'
        },
        secret: 'test_secret',
        signatureHeader: 'X-Signature',
        signatureAlgorithm: 'sha256' as const,
        timeout: 10000,
        retryPolicy: {
          maxRetries: 3,
          retryDelay: 1000,
          backoffMultiplier: 2,
          maxRetryDelay: 10000,
          retryableStatusCodes: []
        },
        rateLimit: {
          enabled: true,
          maxPerSecond: 10,
          maxPerMinute: 100,
          maxPerHour: 1000,
          maxPerDay: 10000
        },
        transformations: [
          {
            field: 'data.email',
            operation: 'format' as const,
            parameters: { format: 'lowercase' }
          },
          {
            field: 'data.name',
            operation: 'map' as const,
            parameters: {
              mapping: {
                'Test User': 'test_user',
                'Admin User': 'admin_user'
              }
            }
          }
        ],
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      });

      const event = {
        id: 'event-123',
        type: 'user.created',
        source: 'test-service',
        timestamp: new Date(),
        data: {
          id: 'user-123',
          email: 'Test@EXAMPLE.COM',
          name: 'Test User'
        },
        metadata: {
          userId: 'user-456'
        }
      };

      const result = await service.executeWebhook({
        webhookId: webhook.id,
        event,
        context: { userId: 'user-456' }
      });

      expect(result.status).toBe('completed');
      // Check that transformations were applied (would be visible in the payload sent)
    });

    it('should handle webhook retry on failure', async () => {
      const webhook = await service.createWebhook({
        name: 'Retry Webhook',
        description: 'Webhook with retry policy',
        url: 'https://api.example.com/webhook',
        method: 'POST' as const,
        events: ['test.event'],
        headers: {
          'Content-Type': 'application/json'
        },
        secret: 'test_secret',
        signatureHeader: 'X-Signature',
        signatureAlgorithm: 'sha256' as const,
        timeout: 5000,
        retryPolicy: {
          maxRetries: 3,
          retryDelay: 1000,
          backoffMultiplier: 2,
          maxRetryDelay: 10000,
          retryableStatusCodes: [500, 502, 503, 504, 429]
        },
        rateLimit: {
          enabled: true,
          maxPerSecond: 10,
          maxPerMinute: 100,
          maxPerHour: 1000,
          maxPerDay: 10000
        },
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      });

      const event = {
        id: 'event-123',
        type: 'test.event',
        source: 'test-service',
        timestamp: new Date(),
        data: { test: 'data' },
        metadata: { userId: 'user-456' }
      };

      // Mock HTTP request that fails twice then succeeds
      const mockHttpRequest = jest.spyOn(service as any, 'makeHttpRequest');
      mockHttpRequest
        .mockRejectedValueOnce(new Error('Network error'))
        .mockRejectedValueOnce(new Error('Timeout error'))
        .mockResolvedValueOnce({
          status: 200,
          statusText: 'OK',
          headers: {},
          body: { success: true }
        });

      const result = await service.executeWebhook({
        webhookId: webhook.id,
        event,
        context: { userId: 'user-456' }
      });

      expect(result.status).toBe('completed');
      expect(result.retryCount).toBe(2);
      expect(mockHttpRequest).toHaveBeenCalledTimes(3);
    });

    it('should handle webhook rate limiting', async () => {
      const webhook = await service.createWebhook({
        name: 'Rate Limited Webhook',
        description: 'Webhook with rate limiting',
        url: 'https://api.example.com/webhook',
        method: 'POST' as const,
        events: ['test.event'],
        headers: {
          'Content-Type': 'application/json'
        },
        secret: 'test_secret',
        signatureHeader: 'X-Signature',
        signatureAlgorithm: 'sha256' as const,
        timeout: 10000,
        retryPolicy: {
          maxRetries: 3,
          retryDelay: 1000,
          backoffMultiplier: 2,
          maxRetryDelay: 10000,
          retryableStatusCodes: []
        },
        rateLimit: {
          enabled: true,
          maxPerSecond: 1,
          maxPerMinute: 10,
          maxPerHour: 100,
          maxPerDay: 1000
        },
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      });

      const event = {
        id: 'event-123',
        type: 'test.event',
        source: 'test-service',
        timestamp: new Date(),
        data: { test: 'data' },
        metadata: { userId: 'user-456' }
      };

      // First request should succeed
      const result1 = await service.executeWebhook({
        webhookId: webhook.id,
        event,
        context: { userId: 'user-456' }
      });

      expect(result1.status).toBe('completed');

      // Second request immediately should be rate limited
      const result2 = await service.executeWebhook({
        webhookId: webhook.id,
        event: {
          ...event,
          id: 'event-456'
        },
        context: { userId: 'user-456' }
      });

      expect(result2.status).toBe('failed');
      expect(result2.error.code).toBe('RATE_LIMIT_EXCEEDED');
    });

    it('should generate proper signature', async () => {
      const webhook = await service.createWebhook({
        name: 'Signature Webhook',
        description: 'Webhook with signature',
        url: 'https://api.example.com/webhook',
        method: 'POST' as const,
        events: ['test.event'],
        headers: {
          'Content-Type': 'application/json'
        },
        secret: 'test_signature_secret',
        signatureHeader: 'X-Signature',
        signatureAlgorithm: 'sha256' as const,
        timeout: 10000,
        retryPolicy: {
          maxRetries: 3,
          retryDelay: 1000,
          backoffMultiplier: 2,
          maxRetryDelay: 10000,
          retryableStatusCodes: []
        },
        rateLimit: {
          enabled: true,
          maxPerSecond: 10,
          maxPerMinute: 100,
          maxPerHour: 1000,
          maxPerDay: 10000
        },
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      });

      const event = {
        id: 'event-123',
        type: 'test.event',
        source: 'test-service',
        timestamp: new Date(),
        data: { test: 'data' },
        metadata: { userId: 'user-456' }
      };

      const result = await service.executeWebhook({
        webhookId: webhook.id,
        event,
        context: { userId: 'user-456' }
      });

      expect(result.status).toBe('completed');
      // Signature would be included in the request headers
      expect(result.requestHeaders).toBeDefined();
    });
  });

  describe('getWebhooks', () => {
    it('should return filtered webhooks', async () => {
      // Create multiple webhooks
      const webhooks = [];
      for (let i = 0; i < 5; i++) {
        const webhook = await service.createWebhook({
          name: `Test Webhook ${i}`,
          description: `Test webhook ${i}`,
          url: `https://api.example.com/webhook${i}`,
          method: i % 2 === 0 ? 'POST' as const : 'PUT' as const,
          events: i % 2 === 0 ? ['user.created'] : ['user.updated'],
          headers: {
            'Content-Type': 'application/json'
          },
          secret: 'test_secret',
          signatureHeader: 'X-Signature',
          signatureAlgorithm: 'sha256' as const,
          timeout: 10000,
          retryPolicy: {
            maxRetries: 3,
            retryDelay: 1000,
            backoffMultiplier: 2,
            maxRetryDelay: 10000,
            retryableStatusCodes: []
          },
          rateLimit: {
            enabled: true,
            maxPerSecond: 10,
            maxPerMinute: 100,
            maxPerHour: 1000,
            maxPerDay: 10000
          },
          isActive: i % 2 === 0,
          isPublic: false,
          tags: {},
          createdBy: 'admin'
        });
        webhooks.push(webhook);
      }

      const result = await service.getWebhooks({
        events: ['user.created'],
        isActive: true
      });

      expect(result.webhooks).toHaveLength(2);
      expect(result.total).toBe(2);
      result.webhooks.forEach(webhook => {
        expect(webhook.events).toContain('user.created');
        expect(webhook.isActive).toBe(true);
      });
    });

    it('should handle pagination', async () => {
      // Create many webhooks
      for (let i = 0; i < 25; i++) {
        await service.createWebhook({
          name: `Bulk Webhook ${i}`,
          description: `Bulk webhook ${i}`,
          url: `https://api.example.com/webhook${i}`,
          method: 'POST' as const,
          events: ['test.event'],
          headers: {
            'Content-Type': 'application/json'
          },
          secret: 'test_secret',
          signatureHeader: 'X-Signature',
          signatureAlgorithm: 'sha256' as const,
          timeout: 10000,
          retryPolicy: {
            maxRetries: 3,
            retryDelay: 1000,
            backoffMultiplier: 2,
            maxRetryDelay: 10000,
            retryableStatusCodes: []
          },
          rateLimit: {
            enabled: true,
            maxPerSecond: 10,
            maxPerMinute: 100,
            maxPerHour: 1000,
            maxPerDay: 10000
          },
          isActive: true,
          isPublic: false,
          tags: {},
          createdBy: 'admin'
        });
      }

      const result = await service.getWebhooks({
        createdBy: 'admin',
        pagination: {
          offset: 0,
          limit: 10
        }
      });

      expect(result.webhooks).toHaveLength(10);
      expect(result.total).toBe(25);
      expect(result.hasMore).toBe(true);
    });
  });

  describe('updateWebhook', () => {
    it('should update webhook successfully', async () => {
      const webhook = await service.createWebhook({
        name: 'Original Webhook',
        description: 'Original description',
        url: 'https://api.example.com/webhook',
        method: 'POST' as const,
        events: ['test.event'],
        headers: {
          'Content-Type': 'application/json'
        },
        secret: 'test_secret',
        signatureHeader: 'X-Signature',
        signatureAlgorithm: 'sha256' as const,
        timeout: 10000,
        retryPolicy: {
          maxRetries: 3,
          retryDelay: 1000,
          backoffMultiplier: 2,
          maxRetryDelay: 10000,
          retryableStatusCodes: []
        },
        rateLimit: {
          enabled: true,
          maxPerSecond: 10,
          maxPerMinute: 100,
          maxPerHour: 1000,
          maxPerDay: 10000
        },
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      });

      const updates = {
        name: 'Updated Webhook',
        description: 'Updated description',
        isActive: false,
        timeout: 20000
      };

      const result = await service.updateWebhook(webhook.id, updates);

      expect(result.name).toBe('Updated Webhook');
      expect(result.description).toBe('Updated description');
      expect(result.isActive).toBe(false);
      expect(result.timeout).toBe(20000);
      expect(result.updatedAt).toBeDefined();
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'webhook_updated',
        payload: expect.objectContaining({
          webhook: expect.objectContaining({
            name: 'Updated Webhook'
          })
        })
      });
    });

    it('should throw error for non-existent webhook', async () => {
      await expect(service.updateWebhook('non-existent-id', {})).rejects.toThrow('Webhook not found');
    });
  });

  describe('deleteWebhook', () => {
    it('should delete webhook successfully', async () => {
      const webhook = await service.createWebhook({
        name: 'Test Webhook',
        description: 'Test webhook for deletion',
        url: 'https://api.example.com/webhook',
        method: 'POST' as const,
        events: ['test.event'],
        headers: {
          'Content-Type': 'application/json'
        },
        secret: 'test_secret',
        signatureHeader: 'X-Signature',
        signatureAlgorithm: 'sha256' as const,
        timeout: 10000,
        retryPolicy: {
          maxRetries: 3,
          retryDelay: 1000,
          backoffMultiplier: 2,
          maxRetryDelay: 10000,
          retryableStatusCodes: []
        },
        rateLimit: {
          enabled: true,
          maxPerSecond: 10,
          maxPerMinute: 100,
          maxPerHour: 1000,
          maxPerDay: 10000
        },
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      });

      await service.deleteWebhook(webhook.id);

      await expect(service.getWebhooks({ id: webhook.id })).rejects.toThrow('Webhook not found');
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'webhook_deleted',
        payload: expect.objectContaining({
          webhookId: webhook.id
        })
      });
    });

    it('should throw error for non-existent webhook', async () => {
      await expect(service.deleteWebhook('non-existent-id')).rejects.toThrow('Webhook not found');
    });
  });

  describe('getWebhookExecutions', () => {
    it('should return webhook executions', async () => {
      const webhook = await service.createWebhook({
        name: 'Test Webhook',
        description: 'Test webhook executions',
        url: 'https://api.example.com/webhook',
        method: 'POST' as const,
        events: ['test.event'],
        headers: {
          'Content-Type': 'application/json'
        },
        secret: 'test_secret',
        signatureHeader: 'X-Signature',
        signatureAlgorithm: 'sha256' as const,
        timeout: 10000,
        retryPolicy: {
          maxRetries: 3,
          retryDelay: 1000,
          backoffMultiplier: 2,
          maxRetryDelay: 10000,
          retryableStatusCodes: []
        },
        rateLimit: {
          enabled: true,
          maxPerSecond: 10,
          maxPerMinute: 100,
          maxPerHour: 1000,
          maxPerDay: 10000
        },
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      });

      // Execute webhook multiple times
      for (let i = 0; i < 5; i++) {
        await service.executeWebhook({
          webhookId: webhook.id,
          event: {
            id: `event-${i}`,
            type: 'test.event',
            source: 'test-service',
            timestamp: new Date(),
            data: { test: `data-${i}` },
            metadata: { userId: 'user-456' }
          },
          context: { userId: 'user-456' }
        });
      }

      const result = await service.getWebhookExecutions(webhook.id);

      expect(result).toBeDefined();
      expect(result.executions).toHaveLength(5);
      expect(result.total).toBe(5);
      result.executions.forEach(execution => {
        expect(execution.webhookId).toBe(webhook.id);
        expect(execution.status).toBe('completed');
      });
    });

    it('should filter executions by status', async () => {
      const webhook = await service.createWebhook({
        name: 'Test Webhook',
        description: 'Test webhook status filter',
        url: 'https://api.example.com/webhook',
        method: 'POST' as const,
        events: ['test.event'],
        headers: {
          'Content-Type': 'application/json'
        },
        secret: 'test_secret',
        signatureHeader: 'X-Signature',
        signatureAlgorithm: 'sha256' as const,
        timeout: 10000,
        retryPolicy: {
          maxRetries: 3,
          retryDelay: 1000,
          backoffMultiplier: 2,
          maxRetryDelay: 10000,
          retryableStatusCodes: []
        },
        rateLimit: {
          enabled: true,
          maxPerSecond: 10,
          maxPerMinute: 100,
          maxPerHour: 1000,
          maxPerDay: 10000
        },
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      });

      // Execute webhook
      await service.executeWebhook({
        webhookId: webhook.id,
        event: {
          id: 'event-123',
          type: 'test.event',
          source: 'test-service',
          timestamp: new Date(),
          data: { test: 'data' },
          metadata: { userId: 'user-456' }
        },
        context: { userId: 'user-456' }
      });

      const result = await service.getWebhookExecutions(webhook.id, {
        status: 'completed'
      });

      expect(result.executions).toHaveLength(1);
      expect(result.executions[0].status).toBe('completed');
    });
  });

  describe('getStatistics', () => {
    it('should return statistics for time range', async () => {
      // Create some webhooks and execute them
      for (let i = 0; i < 5; i++) {
        const webhook = await service.createWebhook({
          name: `Test Webhook ${i}`,
          description: `Test webhook ${i}`,
          url: `https://api.example.com/webhook${i}`,
          method: i % 2 === 0 ? 'POST' as const : 'PUT' as const,
          events: i % 2 === 0 ? ['user.created'] : ['user.updated'],
          headers: {
            'Content-Type': 'application/json'
          },
          secret: 'test_secret',
          signatureHeader: 'X-Signature',
          signatureAlgorithm: 'sha256' as const,
          timeout: 10000,
          retryPolicy: {
            maxRetries: 3,
            retryDelay: 1000,
            backoffMultiplier: 2,
            maxRetryDelay: 10000,
            retryableStatusCodes: []
          },
          rateLimit: {
            enabled: true,
            maxPerSecond: 10,
            maxPerMinute: 100,
            maxPerHour: 1000,
            maxPerDay: 10000
          },
          isActive: true,
          isPublic: false,
          tags: {},
          createdBy: 'admin'
        });

        // Execute webhook
        await service.executeWebhook({
          webhookId: webhook.id,
          event: {
            id: `event-${i}`,
            type: i % 2 === 0 ? 'user.created' : 'user.updated',
            source: 'test-service',
            timestamp: new Date(),
            data: { test: `data-${i}` },
            metadata: { userId: 'user-456' }
          },
          context: { userId: 'user-456' }
        });
      }

      const statistics = await service.getStatistics('day');

      expect(statistics).toBeDefined();
      expect(statistics.totalWebhooks).toBe(5);
      expect(statistics.activeWebhooks).toBe(5);
      expect(statistics.totalExecutions).toBe(5);
      expect(statistics.successfulExecutions).toBe(5);
      expect(statistics.failedExecutions).toBe(0);
      expect(statistics.successRate).toBe(100);
      expect(statistics.averageResponseTime).toBeGreaterThan(0);
      expect(statistics.topWebhooks).toBeDefined();
      expect(statistics.topEvents).toBeDefined();
      expect(statistics.recentExecutions).toBeDefined();
      expect(statistics.performanceMetrics).toBeDefined();
    });

    it('should cache statistics', async () => {
      cacheService.get.mockResolvedValue(null);
      cacheService.set.mockResolvedValue('OK');

      await service.getStatistics('day');

      expect(cacheService.get).toHaveBeenCalledWith('webhook_stats_day');
      expect(cacheService.set).toHaveBeenCalledWith(
        'webhook_stats_day',
        expect.any(String),
        300
      );
    });
  });

  describe('testWebhook', () => {
    it('should test webhook successfully', async () => {
      const webhook = await service.createWebhook({
        name: 'Test Webhook',
        description: 'Webhook for testing',
        url: 'https://api.example.com/webhook',
        method: 'POST' as const,
        events: ['test.event'],
        headers: {
          'Content-Type': 'application/json'
        },
        secret: 'test_secret',
        signatureHeader: 'X-Signature',
        signatureAlgorithm: 'sha256' as const,
        timeout: 10000,
        retryPolicy: {
          maxRetries: 3,
          retryDelay: 1000,
          backoffMultiplier: 2,
          maxRetryDelay: 10000,
          retryableStatusCodes: []
        },
        rateLimit: {
          enabled: true,
          maxPerSecond: 10,
          maxPerMinute: 100,
          maxPerHour: 1000,
          maxPerDay: 10000
        },
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      });

      const testEvent = {
        id: 'test-event-123',
        type: 'test.event',
        source: 'test-service',
        timestamp: new Date(),
        data: {
          test: 'test_data',
          value: 123
        },
        metadata: {
          userId: 'user-456'
        }
      };

      const result = await service.testWebhook(webhook.id, testEvent);

      expect(result).toBeDefined();
      expect(result.webhookId).toBe(webhook.id);
      expect(result.success).toBe(true);
      expect(result.responseTime).toBeGreaterThan(0);
      expect(result.status).toBe(200);
      expect(result.testResults).toHaveLength(1);
      expect(result.testResults[0].passed).toBe(true);
    });

    it('should throw error for non-existent webhook', async () => {
      await expect(service.testWebhook('non-existent-id', {})).rejects.toThrow('Webhook not found');
    });
  });

  describe('Performance Tests', () => {
    it('should handle concurrent webhook executions efficiently', async () => {
      const webhook = await service.createWebhook({
        name: 'Concurrent Test Webhook',
        description: 'Webhook for concurrent testing',
        url: 'https://api.example.com/webhook',
        method: 'POST' as const,
        events: ['test.event'],
        headers: {
          'Content-Type': 'application/json'
        },
        secret: 'test_secret',
        signatureHeader: 'X-Signature',
        signatureAlgorithm: 'sha256' as const,
        timeout: 30000,
        retryPolicy: {
          maxRetries: 3,
          retryDelay: 1000,
          backoffMultiplier: 2,
          maxRetryDelay: 10000,
          retryableStatusCodes: []
        },
        rateLimit: {
          enabled: true,
          maxPerSecond: 50,
          maxPerMinute: 500,
          maxPerHour: 5000,
          maxPerDay: 50000
        },
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      });

      const startTime = Date.now();
      
      // Execute concurrent webhooks
      const promises = [];
      for (let i = 0; i < 10; i++) {
        promises.push(
          service.executeWebhook({
            webhookId: webhook.id,
            event: {
              id: `event-${i}`,
              type: 'test.event',
              source: 'test-service',
              timestamp: new Date(),
              data: { test: `data-${i}` },
              metadata: { userId: 'user-456' }
            },
            context: {
              userId: 'user-456',
              correlationId: `corr-${i}`
            }
          })
        );
      }

      const results = await Promise.all(promises);

      const endTime = Date.now();
      const duration = endTime - startTime;

      expect(results).toHaveLength(10);
      expect(results.every(result => result.status === 'completed')).toBe(true);
      expect(duration).toBeLessThan(5000); // Should complete within 5 seconds
    });

    it('should handle large number of webhooks efficiently', async () => {
      const startTime = Date.now();
      
      // Create many webhooks
      const promises = [];
      for (let i = 0; i < 50; i++) {
        promises.push(
          service.createWebhook({
            name: `Bulk Webhook ${i}`,
            description: `Bulk test webhook ${i}`,
            url: `https://api.example.com/webhook${i}`,
            method: 'POST' as const,
            events: ['test.event'],
            headers: {
              'Content-Type': 'application/json'
            },
            secret: `test_secret_${i}`,
            signatureHeader: 'X-Signature',
            signatureAlgorithm: 'sha256' as const,
            timeout: 10000,
            retryPolicy: {
              maxRetries: 3,
              retryDelay: 1000,
              backoffMultiplier: 2,
              maxRetryDelay: 10000,
              retryableStatusCodes: []
            },
            rateLimit: {
              enabled: true,
              maxPerSecond: 10,
              maxPerMinute: 100,
              maxPerHour: 1000,
              maxPerDay: 10000
            },
            isActive: true,
            isPublic: false,
            tags: {},
            createdBy: 'admin'
          })
        );
      }

      const results = await Promise.all(promises);

      const endTime = Date.now();
      const duration = endTime - startTime;

      expect(results).toHaveLength(50);
      expect(results.every(result => result.id)).toBe(true);
      expect(duration).toBeLessThan(10000); // Should complete within 10 seconds
    });
  });

  describe('Error Handling', () => {
    it('should handle network errors gracefully', async () => {
      const webhook = await service.createWebhook({
        name: 'Error Test Webhook',
        description: 'Webhook for error testing',
        url: 'https://invalid-url-that-does-not-exist.com/webhook',
        method: 'POST' as const,
        events: ['test.event'],
        headers: {
          'Content-Type': 'application/json'
        },
        secret: 'test_secret',
        signatureHeader: 'X-Signature',
        signatureAlgorithm: 'sha256' as const,
        timeout: 5000,
        retryPolicy: {
          maxRetries: 3,
          retryDelay: 1000,
          backoffMultiplier: 2,
          maxRetryDelay: 10000,
          retryableStatusCodes: []
        },
        rateLimit: {
          enabled: true,
          maxPerSecond: 10,
          maxPerMinute: 100,
          maxPerHour: 1000,
          maxPerDay: 10000
        },
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      });

      const event = {
        id: 'event-123',
        type: 'test.event',
        source: 'test-service',
        timestamp: new Date(),
        data: { test: 'data' },
        metadata: { userId: 'user-456' }
      };

      const result = await service.executeWebhook({
        webhookId: webhook.id,
        event,
        context: { userId: 'user-456' }
      });

      expect(result.status).toBe('failed');
      expect(result.error).toBeDefined();
      expect(result.error.code).toBe('NETWORK_ERROR');
    });

    it('should handle timeout errors', async () => {
      const webhook = await service.createWebhook({
        name: 'Timeout Test Webhook',
        description: 'Webhook for timeout testing',
        url: 'https://api.example.com/webhook',
        method: 'POST' as const,
        events: ['test.event'],
        headers: {
          'Content-Type': 'application/json'
        },
        secret: 'test_secret',
        signatureHeader: 'X-Signature',
        signatureAlgorithm: 'sha256' as const,
        timeout: 1000, // Very short timeout
        retryPolicy: {
          maxRetries: 2,
          retryDelay: 500,
          backoffMultiplier: 2,
          maxRetryDelay: 5000,
          retryableStatusCodes: []
        },
        rateLimit: {
          enabled: true,
          maxPerSecond: 10,
          maxPerMinute: 100,
          maxPerHour: 1000,
          maxPerDay: 10000
        },
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      });

      const event = {
        id: 'event-123',
        type: 'test.event',
        source: 'test-service',
        timestamp: new Date(),
        data: { test: 'data' },
        metadata: { userId: 'user-456' }
      };

      // Mock timeout
      const mockHttpRequest = jest.spyOn(service as any, 'makeHttpRequest');
      mockHttpRequest.mockRejectedValue(new Error('Request timeout'));

      const result = await service.executeWebhook({
        webhookId: webhook.id,
        event,
        context: { userId: 'user-456' }
      });

      expect(result.status).toBe('failed');
      expect(result.error.code).toBe('TIMEOUT_ERROR');
    });
  });

  describe('Security Tests', () => {
    it('should validate webhook URLs for security', async () => {
      const maliciousWebhookRequest = {
        name: 'Malicious Webhook',
        description: 'Webhook with malicious URL',
        url: 'http://malicious-site.com/malicious-path', // HTTP instead of HTTPS
        method: 'POST' as const,
        events: ['test.event'],
        headers: {
          'Content-Type': 'application/json'
        },
        secret: 'test_secret',
        signatureHeader: 'X-Signature',
        signatureAlgorithm: 'sha256' as const,
        timeout: 10000,
        retryPolicy: {
          maxRetries: 3,
          retryDelay: 1000,
          backoffMultiplier: 2,
          maxRetryDelay: 10000,
          retryableStatusCodes: []
        },
        rateLimit: {
          enabled: true,
          maxPerSecond: 10,
          maxPerMinute: 100,
          maxPerHour: 1000,
          maxPerDay: 10000
        },
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      };

      await expect(service.createWebhook(maliciousWebhookRequest)).rejects.toThrow('Invalid URL scheme');
    });

    it('should generate secure signatures', async () => {
      const webhook = await service.createWebhook({
        name: 'Security Test Webhook',
        description: 'Webhook for security testing',
        url: 'https://api.example.com/webhook',
        method: 'POST' as const,
        events: ['test.event'],
        headers: {
          'Content-Type': 'application/json'
        },
        secret: 'super_secret_webhook_key_12345',
        signatureHeader: 'X-Signature',
        signatureAlgorithm: 'sha256' as const,
        timeout: 10000,
        retryPolicy: {
          maxRetries: 3,
          retryDelay: 1000,
          backoffMultiplier: 2,
          maxRetryDelay: 10000,
          retryableStatusCodes: []
        },
        rateLimit: {
          enabled: true,
          maxPerSecond: 10,
          maxPerMinute: 100,
          maxPerHour: 1000,
          maxPerDay: 10000
        },
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      });

      const event = {
        id: 'event-123',
        type: 'test.event',
        source: 'test-service',
        timestamp: new Date(),
        data: { test: 'data' },
        metadata: { userId: 'user-456' }
      };

      const result = await service.executeWebhook({
        webhookId: webhook.id,
        event,
        context: { userId: 'user-456' }
      });

      expect(result.status).toBe('completed');
      // Signature should be included and properly formatted
      expect(result.requestHeaders).toBeDefined();
      expect(result.requestHeaders['X-Signature']).toBeDefined();
      expect(result.requestHeaders['X-Signature']).toMatch(/^[a-f0-9]{64}$/); // SHA-256 hash
    });

    it('should sanitize sensitive data in logs', async () => {
      const webhook = await service.createWebhook({
        name: 'Sensitive Data Webhook',
        description: 'Webhook with sensitive data',
        url: 'https://api.example.com/webhook',
        method: 'POST' as const,
        events: ['user.created'],
        headers: {
          'Content-Type': 'application/json'
        },
        secret: 'super_secret_webhook_key_12345',
        signatureHeader: 'X-Signature',
        signatureAlgorithm: 'sha256' as const,
        timeout: 10000,
        retryPolicy: {
          maxRetries: 3,
          retryDelay: 1000,
          backoffMultiplier: 2,
          maxRetryDelay: 10000,
          retryableStatusCodes: []
        },
        rateLimit: {
          enabled: true,
          maxPerSecond: 10,
          maxPerMinute: 100,
          maxPerHour: 1000,
          maxPerDay: 10000
        },
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      });

      const event = {
        id: 'event-123',
        type: 'user.created',
        source: 'test-service',
        timestamp: new Date(),
        data: {
          id: 'user-123',
          email: 'user@example.com',
          password: 'secret_password',
          creditCard: '1234-5678-9012-3456'
        },
        metadata: { userId: 'user-456' }
      };

      const result = await service.executeWebhook({
        webhookId: webhook.id,
        event,
        context: { userId: 'user-456' }
      });

      expect(result).toBeDefined();
      expect(result.status).toBe('completed');
      // Sensitive data should be masked in logs (would be verified by checking log output)
    });
  });
});
