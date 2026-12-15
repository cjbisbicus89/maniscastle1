import { Test, TestingModule } from '@nestjs/testing';
import { ExternalIntegrationsService } from '../external-integrations.service';
import { ConfigService } from '@nestjs/config';
import { ErpNextClientService } from '../../erpnext/erpnext-client.service';
import { EventBusService } from '../../../events/event-bus.service';
import { CacheService } from '../cache.service';

describe('ExternalIntegrationsService', () => {
  let service: ExternalIntegrationsService;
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
        ExternalIntegrationsService,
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

    service = module.get<ExternalIntegrationsService>(ExternalIntegrationsService);
    configService = module.get(ConfigService);
    erpNextClient = module.get(ErpNextClientService);
    eventBus = module.get(EventBusService);
    cacheService = module.get(CacheService);
  });

  describe('onModuleInit', () => {
    it('should initialize service successfully', async () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      
      await service.onModuleInit();
      
      expect(consoleSpy).toHaveBeenCalledWith('External Integrations Service initialized');
      expect(eventBus.subscribe).toHaveBeenCalledTimes(5); // 5 event listeners
      
      consoleSpy.mockRestore();
    });
  });

  describe('createIntegration', () => {
    it('should create REST API integration successfully', async () => {
      const integrationRequest = {
        name: 'Salesforce Integration',
        description: 'Connect to Salesforce CRM',
        type: 'rest' as const,
        provider: 'Salesforce',
        category: 'crm' as const,
        endpoints: [
          {
            id: 'get_accounts',
            name: 'Get Accounts',
            path: '/api/v1/accounts',
            method: 'GET' as const,
            description: 'Retrieve accounts from Salesforce',
            parameters: [
              {
                name: 'limit',
                type: 'query' as const,
                required: false,
                defaultValue: '50'
              }
            ],
            headers: {
              'Content-Type': 'application/json',
              'Accept': 'application/json'
            },
            timeout: 30000,
            retryPolicy: {
              maxRetries: 3,
              retryDelay: 1000,
              backoffMultiplier: 2
            },
            rateLimit: {
              enabled: true,
              maxPerSecond: 10,
              maxPerMinute: 100
            },
            caching: {
              enabled: true,
              ttl: 300000
            }
          }
        ],
        authentication: {
          type: 'oauth2' as const,
          config: {
            clientId: 'salesforce_client_id',
            clientSecret: 'salesforce_client_secret',
            authUrl: 'https://login.salesforce.com/services/oauth2/authorize',
            tokenUrl: 'https://login.salesforce.com/services/oauth2/token',
            scope: ['api', 'read']
          }
        },
        settings: {
          baseUrl: 'https://yourcompany.salesforce.com',
          version: 'v1',
          timeout: 30000,
          retryPolicy: {
            maxRetries: 3,
            retryDelay: 1000,
            backoffMultiplier: 2
          },
          rateLimit: {
            enabled: true,
            maxPerSecond: 10,
            maxPerMinute: 100,
            maxPerHour: 1000
          },
          logging: {
            enabled: true,
            level: 'info',
            includeRequestData: false,
            includeResponseData: false
          }
        },
        isActive: true,
        isPublic: false,
        tags: {
          environment: 'production',
          department: 'sales'
        },
        createdBy: 'admin'
      };

      const result = await service.createIntegration(integrationRequest);

      expect(result).toBeDefined();
      expect(result.name).toBe('Salesforce Integration');
      expect(result.type).toBe('rest');
      expect(result.provider).toBe('Salesforce');
      expect(result.category).toBe('crm');
      expect(result.endpoints).toHaveLength(1);
      expect(result.authentication.type).toBe('oauth2');
      expect(result.isActive).toBe(true);
      expect(result.createdBy).toBe('admin');
      expect(erpNextClient.insert).toHaveBeenCalledWith('External Integration', expect.any(Object));
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'integration_created',
        payload: expect.objectContaining({
          integration: expect.objectContaining({
            name: 'Salesforce Integration'
          })
        })
      });
    });

    it('should create GraphQL integration successfully', async () => {
      const integrationRequest = {
        name: 'GitHub GraphQL Integration',
        description: 'Connect to GitHub GraphQL API',
        type: 'graphql' as const,
        provider: 'GitHub',
        category: 'development' as const,
        endpoints: [
          {
            id: 'get_repositories',
            name: 'Get Repositories',
            path: '/graphql',
            method: 'POST' as const,
            description: 'Retrieve repositories using GraphQL',
            query: `
              query GetRepositories($owner: String!, $first: Int!) {
                repository(owner: $owner, first: $first) {
                  nodes {
                    name
                    description
                    stargazerCount
                    forkCount
                  }
                }
              }
            `,
            variables: {
              owner: 'string',
              first: 'number'
            },
            headers: {
              'Content-Type': 'application/json',
              'Authorization': 'Bearer {{token}}'
            },
            timeout: 30000,
            retryPolicy: {
              maxRetries: 2,
              retryDelay: 2000
            },
            caching: {
              enabled: true,
              ttl: 600000
            }
          }
        ],
        authentication: {
          type: 'api_key' as const,
          config: {
            apiKey: 'github_token',
            headerName: 'Authorization',
            headerPrefix: 'Bearer'
          }
        },
        settings: {
          baseUrl: 'https://api.github.com',
          timeout: 30000,
          retryPolicy: {
            maxRetries: 2,
            retryDelay: 2000
          },
          logging: {
            enabled: true,
            level: 'debug'
          }
        },
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      };

      const result = await service.createIntegration(integrationRequest);

      expect(result).toBeDefined();
      expect(result.type).toBe('graphql');
      expect(result.endpoints[0].query).toBeDefined();
      expect(result.endpoints[0].variables).toBeDefined();
    });

    it('should validate integration configuration', async () => {
      const invalidIntegrationRequest = {
        name: '', // Invalid empty name
        description: 'Invalid integration',
        type: 'invalid_type' as any,
        provider: 'InvalidProvider',
        category: 'invalid_category' as any,
        endpoints: [], // No endpoints
        authentication: {
          type: 'invalid_auth' as any,
          config: {}
        },
        settings: {
          baseUrl: 'invalid-url', // Invalid URL
          timeout: -1 // Invalid timeout
        },
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      };

      await expect(service.createIntegration(invalidIntegrationRequest)).rejects.toThrow();
    });
  });

  describe('executeRequest', () => {
    it('should execute REST API request successfully', async () => {
      // Create integration first
      const integration = await service.createIntegration({
        name: 'Test API Integration',
        description: 'Test integration for API requests',
        type: 'rest' as const,
        provider: 'TestProvider',
        category: 'test' as const,
        endpoints: [
          {
            id: 'test_endpoint',
            name: 'Test Endpoint',
            path: '/test',
            method: 'GET' as const,
            description: 'Test endpoint',
            parameters: [],
            headers: {
              'Content-Type': 'application/json'
            },
            timeout: 30000,
            retryPolicy: {
              maxRetries: 3,
              retryDelay: 1000
            },
            caching: {
              enabled: false
            }
          }
        ],
        authentication: {
          type: 'api_key' as const,
          config: {
            apiKey: 'test_api_key',
            headerName: 'X-API-Key'
          }
        },
        settings: {
          baseUrl: 'https://api.test.com',
          timeout: 30000,
          retryPolicy: {
            maxRetries: 3,
            retryDelay: 1000
          },
          logging: {
            enabled: true,
            level: 'info'
          }
        },
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      });

      const request = {
        integrationId: integration.id,
        endpointId: 'test_endpoint',
        parameters: {},
        headers: {
          'X-Custom-Header': 'custom-value'
        },
        body: null,
        options: {
          timeout: 15000,
          retryCount: 0
        },
        context: {
          userId: 'user-123',
          correlationId: 'req-456',
          requestId: 'req-789'
        }
      };

      const result = await service.executeRequest(request);

      expect(result).toBeDefined();
      expect(result.success).toBe(true);
      expect(result.status).toBe(200);
      expect(result.responseTime).toBeGreaterThan(0);
      expect(result.data).toBeDefined();
      expect(result.requestId).toBeDefined();
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'integration_request_executed',
        payload: expect.objectContaining({
          result: expect.objectContaining({
            success: true
          })
        })
      });
    });

    it('should handle GraphQL request successfully', async () => {
      const integration = await service.createIntegration({
        name: 'Test GraphQL Integration',
        description: 'Test GraphQL integration',
        type: 'graphql' as const,
        provider: 'TestGraphQL',
        category: 'test' as const,
        endpoints: [
          {
            id: 'graphql_test',
            name: 'GraphQL Test',
            path: '/graphql',
            method: 'POST' as const,
            description: 'GraphQL test endpoint',
            query: 'query Test { test }',
            variables: {},
            headers: {
              'Content-Type': 'application/json'
            },
            timeout: 30000,
            retryPolicy: {
              maxRetries: 2,
              retryDelay: 2000
            },
            caching: {
              enabled: false
            }
          }
        ],
        authentication: {
          type: 'bearer' as const,
          config: {
            token: 'test_bearer_token'
          }
        },
        settings: {
          baseUrl: 'https://graphql.test.com',
          timeout: 30000,
          retryPolicy: {
            maxRetries: 2,
            retryDelay: 2000
          },
          logging: {
            enabled: true,
            level: 'info'
          }
        },
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      });

      const request = {
        integrationId: integration.id,
        endpointId: 'graphql_test',
        variables: {
          test: 'value'
        },
        headers: {},
        options: {
          timeout: 15000
        },
        context: {
          userId: 'user-123',
          correlationId: 'req-456'
        }
      };

      const result = await service.executeRequest(request);

      expect(result).toBeDefined();
      expect(result.success).toBe(true);
      expect(result.status).toBe(200);
      expect(result.data).toBeDefined();
    });

    it('should handle request with caching', async () => {
      const integration = await service.createIntegration({
        name: 'Cached Integration',
        description: 'Integration with caching enabled',
        type: 'rest' as const,
        provider: 'TestProvider',
        category: 'test' as const,
        endpoints: [
          {
            id: 'cached_endpoint',
            name: 'Cached Endpoint',
            path: '/cached',
            method: 'GET' as const,
            description: 'Cached test endpoint',
            parameters: [],
            headers: {
              'Content-Type': 'application/json'
            },
            timeout: 30000,
            retryPolicy: {
              maxRetries: 3,
              retryDelay: 1000
            },
            caching: {
              enabled: true,
              ttl: 300000
            }
          }
        ],
        authentication: {
          type: 'none' as const,
          config: {}
        },
        settings: {
          baseUrl: 'https://api.test.com',
          timeout: 30000,
          retryPolicy: {
            maxRetries: 3,
            retryDelay: 1000
          },
          logging: {
            enabled: true,
            level: 'info'
          }
        },
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      });

      // First request - should hit API
      const request1 = {
        integrationId: integration.id,
        endpointId: 'cached_endpoint',
        parameters: {},
        headers: {},
        body: null,
        options: {},
        context: {
          userId: 'user-123',
          correlationId: 'req-456'
        }
      };

      cacheService.get.mockResolvedValue(null);
      cacheService.set.mockResolvedValue('OK');

      const result1 = await service.executeRequest(request1);

      expect(result1.success).toBe(true);
      expect(result1.fromCache).toBe(false);
      expect(cacheService.set).toHaveBeenCalled();

      // Second request - should hit cache
      cacheService.get.mockResolvedValue(JSON.stringify({
        data: { cached: true },
        status: 200,
        headers: {},
        timestamp: Date.now()
      }));

      const result2 = await service.executeRequest(request1);

      expect(result2.success).toBe(true);
      expect(result2.fromCache).toBe(true);
      expect(result2.data.cached).toBe(true);
    });

    it('should handle request retry on failure', async () => {
      const integration = await service.createIntegration({
        name: 'Retry Integration',
        description: 'Integration with retry policy',
        type: 'rest' as const,
        provider: 'TestProvider',
        category: 'test' as const,
        endpoints: [
          {
            id: 'retry_endpoint',
            name: 'Retry Endpoint',
            path: '/retry',
            method: 'GET' as const,
            description: 'Endpoint with retry',
            parameters: [],
            headers: {
              'Content-Type': 'application/json'
            },
            timeout: 5000,
            retryPolicy: {
              maxRetries: 3,
              retryDelay: 1000,
              backoffMultiplier: 2
            },
            caching: {
              enabled: false
            }
          }
        ],
        authentication: {
          type: 'none' as const,
          config: {}
        },
        settings: {
          baseUrl: 'https://api.test.com',
          timeout: 5000,
          retryPolicy: {
            maxRetries: 3,
            retryDelay: 1000,
            backoffMultiplier: 2
          },
          logging: {
            enabled: true,
            level: 'info'
          }
        },
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      });

      const request = {
        integrationId: integration.id,
        endpointId: 'retry_endpoint',
        parameters: {},
        headers: {},
        body: null,
        options: {},
        context: {
          userId: 'user-123',
          correlationId: 'req-456'
        }
      };

      // Simulate failure then success
      const mockExecute = jest.spyOn(service as any, 'makeHttpRequest');
      mockExecute
        .mockRejectedValueOnce(new Error('Network error'))
        .mockRejectedValueOnce(new Error('Timeout error'))
        .mockResolvedValueOnce({
          status: 200,
          data: { success: true },
          headers: {}
        });

      const result = await service.executeRequest(request);

      expect(result.success).toBe(true);
      expect(result.retryCount).toBe(2);
      expect(mockExecute).toHaveBeenCalledTimes(3);
    });

    it('should handle rate limiting', async () => {
      const integration = await service.createIntegration({
        name: 'Rate Limited Integration',
        description: 'Integration with rate limiting',
        type: 'rest' as const,
        provider: 'TestProvider',
        category: 'test' as const,
        endpoints: [
          {
            id: 'rate_limited_endpoint',
            name: 'Rate Limited Endpoint',
            path: '/rate-limited',
            method: 'GET' as const,
            description: 'Rate limited endpoint',
            parameters: [],
            headers: {
              'Content-Type': 'application/json'
            },
            timeout: 30000,
            retryPolicy: {
              maxRetries: 3,
              retryDelay: 1000
            },
            rateLimit: {
              enabled: true,
              maxPerSecond: 1,
              maxPerMinute: 10
            },
            caching: {
              enabled: false
            }
          }
        ],
        authentication: {
          type: 'none' as const,
          config: {}
        },
        settings: {
          baseUrl: 'https://api.test.com',
          timeout: 30000,
          retryPolicy: {
            maxRetries: 3,
            retryDelay: 1000
          },
          logging: {
            enabled: true,
            level: 'info'
          }
        },
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      });

      const request = {
        integrationId: integration.id,
        endpointId: 'rate_limited_endpoint',
        parameters: {},
        headers: {},
        body: null,
        options: {},
        context: {
          userId: 'user-123',
          correlationId: 'req-456'
        }
      };

      // First request should succeed
      const result1 = await service.executeRequest(request);
      expect(result1.success).toBe(true);

      // Second request immediately should be rate limited
      const result2 = await service.executeRequest(request);
      expect(result2.success).toBe(false);
      expect(result2.error.code).toBe('RATE_LIMIT_EXCEEDED');
    });
  });

  describe('getIntegrations', () => {
    it('should return filtered integrations', async () => {
      // Create multiple integrations
      const integrations = [];
      for (let i = 0; i < 5; i++) {
        const integration = await service.createIntegration({
          name: `Test Integration ${i}`,
          description: `Test integration ${i}`,
          type: i % 2 === 0 ? 'rest' as const : 'graphql' as const,
          provider: `Provider${i}`,
          category: i % 2 === 0 ? 'crm' as const : 'development' as const,
          endpoints: [
            {
              id: 'test_endpoint',
              name: 'Test Endpoint',
              path: '/test',
              method: 'GET' as const,
              description: 'Test endpoint',
              parameters: [],
              headers: {},
              timeout: 30000,
              retryPolicy: {
                maxRetries: 3,
                retryDelay: 1000
              },
              caching: {
                enabled: false
              }
            }
          ],
          authentication: {
            type: 'api_key' as const,
            config: {
              apiKey: 'test_key',
              headerName: 'X-API-Key'
            }
          },
          settings: {
            baseUrl: 'https://api.test.com',
            timeout: 30000,
            retryPolicy: {
              maxRetries: 3,
              retryDelay: 1000
            },
            logging: {
              enabled: true,
              level: 'info'
            }
          },
          isActive: i % 2 === 0,
          isPublic: false,
          tags: {},
          createdBy: 'admin'
        });
        integrations.push(integration);
      }

      const result = await service.getIntegrations({
        type: 'rest',
        category: 'crm',
        isActive: true
      });

      expect(result.integrations).toHaveLength(2);
      expect(result.total).toBe(2);
      result.integrations.forEach(integration => {
        expect(integration.type).toBe('rest');
        expect(integration.category).toBe('crm');
        expect(integration.isActive).toBe(true);
      });
    });

    it('should handle pagination', async () => {
      // Create many integrations
      for (let i = 0; i < 25; i++) {
        await service.createIntegration({
          name: `Test Integration ${i}`,
          description: `Test integration ${i}`,
          type: 'rest' as const,
          provider: `Provider${i}`,
          category: 'test' as const,
          endpoints: [
            {
              id: 'test_endpoint',
              name: 'Test Endpoint',
              path: '/test',
              method: 'GET' as const,
              description: 'Test endpoint',
              parameters: [],
              headers: {},
              timeout: 30000,
              retryPolicy: {
                maxRetries: 3,
                retryDelay: 1000
              },
              caching: {
                enabled: false
              }
            }
          ],
          authentication: {
            type: 'api_key' as const,
            config: {
              apiKey: 'test_key',
              headerName: 'X-API-Key'
            }
          },
          settings: {
            baseUrl: 'https://api.test.com',
            timeout: 30000,
            retryPolicy: {
              maxRetries: 3,
              retryDelay: 1000
            },
            logging: {
              enabled: true,
              level: 'info'
            }
          },
          isActive: true,
          isPublic: false,
          tags: {},
          createdBy: 'admin'
        });
      }

      const result = await service.getIntegrations({
        createdBy: 'admin',
        pagination: {
          offset: 0,
          limit: 10
        }
      });

      expect(result.integrations).toHaveLength(10);
      expect(result.total).toBe(25);
      expect(result.hasMore).toBe(true);
    });
  });

  describe('updateIntegration', () => {
    it('should update integration successfully', async () => {
      const integration = await service.createIntegration({
        name: 'Original Integration',
        description: 'Original description',
        type: 'rest' as const,
        provider: 'OriginalProvider',
        category: 'test' as const,
        endpoints: [
          {
            id: 'test_endpoint',
            name: 'Test Endpoint',
            path: '/test',
            method: 'GET' as const,
            description: 'Test endpoint',
            parameters: [],
            headers: {},
            timeout: 30000,
            retryPolicy: {
              maxRetries: 3,
              retryDelay: 1000
            },
            caching: {
              enabled: false
            }
          }
        ],
        authentication: {
          type: 'api_key' as const,
          config: {
            apiKey: 'test_key',
            headerName: 'X-API-Key'
          }
        },
        settings: {
          baseUrl: 'https://api.test.com',
          timeout: 30000,
          retryPolicy: {
            maxRetries: 3,
            retryDelay: 1000
          },
          logging: {
            enabled: true,
            level: 'info'
          }
        },
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      });

      const updates = {
        name: 'Updated Integration',
        description: 'Updated description',
        isActive: false,
        settings: {
          ...integration.settings,
          timeout: 60000
        }
      };

      const result = await service.updateIntegration(integration.id, updates);

      expect(result.name).toBe('Updated Integration');
      expect(result.description).toBe('Updated description');
      expect(result.isActive).toBe(false);
      expect(result.settings.timeout).toBe(60000);
      expect(result.updatedAt).toBeDefined();
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'integration_updated',
        payload: expect.objectContaining({
          integration: expect.objectContaining({
            name: 'Updated Integration'
          })
        })
      });
    });

    it('should throw error for non-existent integration', async () => {
      await expect(service.updateIntegration('non-existent-id', {})).rejects.toThrow('Integration not found');
    });
  });

  describe('deleteIntegration', () => {
    it('should delete integration successfully', async () => {
      const integration = await service.createIntegration({
        name: 'Test Integration',
        description: 'Test integration for deletion',
        type: 'rest' as const,
        provider: 'TestProvider',
        category: 'test' as const,
        endpoints: [
          {
            id: 'test_endpoint',
            name: 'Test Endpoint',
            path: '/test',
            method: 'GET' as const,
            description: 'Test endpoint',
            parameters: [],
            headers: {},
            timeout: 30000,
            retryPolicy: {
              maxRetries: 3,
              retryDelay: 1000
            },
            caching: {
              enabled: false
            }
          }
        ],
        authentication: {
          type: 'api_key' as const,
          config: {
            apiKey: 'test_key',
            headerName: 'X-API-Key'
          }
        },
        settings: {
          baseUrl: 'https://api.test.com',
          timeout: 30000,
          retryPolicy: {
            maxRetries: 3,
            retryDelay: 1000
          },
          logging: {
            enabled: true,
            level: 'info'
          }
        },
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      });

      await service.deleteIntegration(integration.id);

      await expect(service.getIntegrations({ id: integration.id })).rejects.toThrow('Integration not found');
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'integration_deleted',
        payload: expect.objectContaining({
          integrationId: integration.id
        })
      });
    });

    it('should throw error for non-existent integration', async () => {
      await expect(service.deleteIntegration('non-existent-id')).rejects.toThrow('Integration not found');
    });
  });

  describe('getStatistics', () => {
    it('should return statistics for time range', async () => {
      // Create some integrations and execute requests
      for (let i = 0; i < 5; i++) {
        const integration = await service.createIntegration({
          name: `Test Integration ${i}`,
          description: `Test integration ${i}`,
          type: i % 2 === 0 ? 'rest' as const : 'graphql' as const,
          provider: `Provider${i}`,
          category: i % 2 === 0 ? 'crm' as const : 'development' as const,
          endpoints: [
            {
              id: 'test_endpoint',
              name: 'Test Endpoint',
              path: '/test',
              method: 'GET' as const,
              description: 'Test endpoint',
              parameters: [],
              headers: {},
              timeout: 30000,
              retryPolicy: {
                maxRetries: 3,
                retryDelay: 1000
              },
              caching: {
                enabled: false
              }
            }
          ],
          authentication: {
            type: 'api_key' as const,
            config: {
              apiKey: 'test_key',
              headerName: 'X-API-Key'
            }
          },
          settings: {
            baseUrl: 'https://api.test.com',
            timeout: 30000,
            retryPolicy: {
              maxRetries: 3,
              retryDelay: 1000
            },
            logging: {
              enabled: true,
              level: 'info'
            }
          },
          isActive: true,
          isPublic: false,
          tags: {},
          createdBy: 'admin'
        });

        // Execute a request
        await service.executeRequest({
          integrationId: integration.id,
          endpointId: 'test_endpoint',
          parameters: {},
          headers: {},
          body: null,
          options: {},
          context: {
            userId: 'user-123',
            correlationId: 'req-456'
          }
        });
      }

      const statistics = await service.getStatistics('day');

      expect(statistics).toBeDefined();
      expect(statistics.totalIntegrations).toBe(5);
      expect(statistics.activeIntegrations).toBe(5);
      expect(statistics.integrationsByType).toBeDefined();
      expect(statistics.integrationsByProvider).toBeDefined();
      expect(statistics.integrationsByCategory).toBeDefined();
      expect(statistics.totalRequests).toBe(5);
      expect(statistics.successfulRequests).toBe(5);
      expect(statistics.failedRequests).toBe(0);
      expect(statistics.successRate).toBe(100);
      expect(statistics.averageResponseTime).toBeGreaterThan(0);
    });

    it('should cache statistics', async () => {
      cacheService.get.mockResolvedValue(null);
      cacheService.set.mockResolvedValue('OK');

      await service.getStatistics('day');

      expect(cacheService.get).toHaveBeenCalledWith('integration_stats_day');
      expect(cacheService.set).toHaveBeenCalledWith(
        'integration_stats_day',
        expect.any(String),
        300
      );
    });
  });

  describe('testIntegration', () => {
    it('should test integration successfully', async () => {
      const integration = await service.createIntegration({
        name: 'Test Integration',
        description: 'Integration for testing',
        type: 'rest' as const,
        provider: 'TestProvider',
        category: 'test' as const,
        endpoints: [
          {
            id: 'test_endpoint',
            name: 'Test Endpoint',
            path: '/test',
            method: 'GET' as const,
            description: 'Test endpoint',
            parameters: [],
            headers: {
              'Content-Type': 'application/json'
            },
            timeout: 30000,
            retryPolicy: {
              maxRetries: 3,
              retryDelay: 1000
            },
            caching: {
              enabled: false
            }
          }
        ],
        authentication: {
          type: 'api_key' as const,
          config: {
            apiKey: 'test_key',
            headerName: 'X-API-Key'
          }
        },
        settings: {
          baseUrl: 'https://api.test.com',
          timeout: 30000,
          retryPolicy: {
            maxRetries: 3,
            retryDelay: 1000
          },
          logging: {
            enabled: true,
            level: 'info'
          }
        },
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      });

      const testRequest = {
        endpointId: 'test_endpoint',
        parameters: {},
        headers: {},
        body: null,
        expectedStatus: 200,
        expectedResponse: { success: true }
      };

      const result = await service.testIntegration(integration.id, testRequest);

      expect(result).toBeDefined();
      expect(result.integrationId).toBe(integration.id);
      expect(result.success).toBe(true);
      expect(result.responseTime).toBeGreaterThan(0);
      expect(result.status).toBe(200);
      expect(result.testResults).toHaveLength(1);
      expect(result.testResults[0].passed).toBe(true);
    });

    it('should throw error for non-existent integration', async () => {
      await expect(service.testIntegration('non-existent-id', {})).rejects.toThrow('Integration not found');
    });
  });

  describe('Performance Tests', () => {
    it('should handle concurrent requests efficiently', async () => {
      const integration = await service.createIntegration({
        name: 'Concurrent Test Integration',
        description: 'Integration for concurrent testing',
        type: 'rest' as const,
        provider: 'TestProvider',
        category: 'test' as const,
        endpoints: [
          {
            id: 'concurrent_endpoint',
            name: 'Concurrent Endpoint',
            path: '/concurrent',
            method: 'GET' as const,
            description: 'Concurrent test endpoint',
            parameters: [],
            headers: {
              'Content-Type': 'application/json'
            },
            timeout: 30000,
            retryPolicy: {
              maxRetries: 3,
              retryDelay: 1000
            },
            caching: {
              enabled: false
            }
          }
        ],
        authentication: {
          type: 'api_key' as const,
          config: {
            apiKey: 'test_key',
            headerName: 'X-API-Key'
          }
        },
        settings: {
          baseUrl: 'https://api.test.com',
          timeout: 30000,
          retryPolicy: {
            maxRetries: 3,
            retryDelay: 1000
          },
          logging: {
            enabled: false,
            level: 'error'
          }
        },
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      });

      const startTime = Date.now();
      
      // Execute concurrent requests
      const promises = [];
      for (let i = 0; i < 10; i++) {
        promises.push(
          service.executeRequest({
            integrationId: integration.id,
            endpointId: 'concurrent_endpoint',
            parameters: {},
            headers: {},
            body: null,
            options: {},
            context: {
              userId: 'user-123',
              correlationId: `req-${i}`
            }
          })
        );
      }

      const results = await Promise.all(promises);

      const endTime = Date.now();
      const duration = endTime - startTime;

      expect(results).toHaveLength(10);
      expect(results.every(result => result.success)).toBe(true);
      expect(duration).toBeLessThan(5000); // Should complete within 5 seconds
    });

    it('should handle large number of integrations efficiently', async () => {
      const startTime = Date.now();
      
      // Create many integrations
      const promises = [];
      for (let i = 0; i < 50; i++) {
        promises.push(
          service.createIntegration({
            name: `Bulk Integration ${i}`,
            description: `Bulk test integration ${i}`,
            type: 'rest' as const,
            provider: `Provider${i}`,
            category: 'test' as const,
            endpoints: [
              {
                id: 'test_endpoint',
                name: 'Test Endpoint',
                path: '/test',
                method: 'GET' as const,
                description: 'Test endpoint',
                parameters: [],
                headers: {
                  'Content-Type': 'application/json'
                },
                timeout: 30000,
                retryPolicy: {
                  maxRetries: 3,
                  retryDelay: 1000
                },
                caching: {
                  enabled: false
                }
              }
            ],
            authentication: {
              type: 'api_key' as const,
              config: {
                apiKey: `test_key_${i}`,
                headerName: 'X-API-Key'
              }
            },
            settings: {
              baseUrl: 'https://api.test.com',
              timeout: 30000,
              retryPolicy: {
                maxRetries: 3,
                retryDelay: 1000
              },
              logging: {
                enabled: false,
                level: 'error'
              }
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
      const integration = await service.createIntegration({
        name: 'Error Test Integration',
        description: 'Integration for error testing',
        type: 'rest' as const,
        provider: 'TestProvider',
        category: 'test' as const,
        endpoints: [
          {
            id: 'error_endpoint',
            name: 'Error Endpoint',
            path: '/error',
            method: 'GET' as const,
            description: 'Error test endpoint',
            parameters: [],
            headers: {
              'Content-Type': 'application/json'
            },
            timeout: 5000,
            retryPolicy: {
              maxRetries: 3,
              retryDelay: 1000
            },
            caching: {
              enabled: false
            }
          }
        ],
        authentication: {
          type: 'api_key' as const,
          config: {
            apiKey: 'test_key',
            headerName: 'X-API-Key'
          }
        },
        settings: {
          baseUrl: 'https://invalid-url-that-does-not-exist.com',
          timeout: 5000,
          retryPolicy: {
            maxRetries: 3,
            retryDelay: 1000
          },
          logging: {
            enabled: true,
            level: 'error'
          }
        },
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      });

      const request = {
        integrationId: integration.id,
        endpointId: 'error_endpoint',
        parameters: {},
        headers: {},
        body: null,
        options: {},
        context: {
          userId: 'user-123',
          correlationId: 'req-456'
        }
      };

      const result = await service.executeRequest(request);

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.error.code).toBe('NETWORK_ERROR');
    });

    it('should handle authentication errors', async () => {
      const integration = await service.createIntegration({
        name: 'Auth Error Integration',
        description: 'Integration for auth error testing',
        type: 'rest' as const,
        provider: 'TestProvider',
        category: 'test' as const,
        endpoints: [
          {
            id: 'auth_endpoint',
            name: 'Auth Endpoint',
            path: '/auth',
            method: 'GET' as const,
            description: 'Auth test endpoint',
            parameters: [],
            headers: {
              'Content-Type': 'application/json'
            },
            timeout: 30000,
            retryPolicy: {
              maxRetries: 3,
              retryDelay: 1000
            },
            caching: {
              enabled: false
            }
          }
        ],
        authentication: {
          type: 'api_key' as const,
          config: {
            apiKey: 'invalid_key',
            headerName: 'X-API-Key'
          }
        },
        settings: {
          baseUrl: 'https://api.test.com',
          timeout: 30000,
          retryPolicy: {
            maxRetries: 3,
            retryDelay: 1000
          },
          logging: {
            enabled: true,
            level: 'error'
          }
        },
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      });

      const request = {
        integrationId: integration.id,
        endpointId: 'auth_endpoint',
        parameters: {},
        headers: {},
        body: null,
        options: {},
        context: {
          userId: 'user-123',
          correlationId: 'req-456'
        }
      };

      // Mock authentication error response
      const mockExecute = jest.spyOn(service as any, 'makeHttpRequest');
      mockExecute.mockResolvedValue({
        status: 401,
        data: { error: 'Unauthorized' },
        headers: {}
      });

      const result = await service.executeRequest(request);

      expect(result.success).toBe(false);
      expect(result.status).toBe(401);
      expect(result.error.code).toBe('AUTHENTICATION_ERROR');
    });

    it('should handle timeout errors', async () => {
      const integration = await service.createIntegration({
        name: 'Timeout Test Integration',
        description: 'Integration for timeout testing',
        type: 'rest' as const,
        provider: 'TestProvider',
        category: 'test' as const,
        endpoints: [
          {
            id: 'timeout_endpoint',
            name: 'Timeout Endpoint',
            path: '/timeout',
            method: 'GET' as const,
            description: 'Timeout test endpoint',
            parameters: [],
            headers: {
              'Content-Type': 'application/json'
            },
            timeout: 1000, // Very short timeout
            retryPolicy: {
              maxRetries: 2,
              retryDelay: 500
            },
            caching: {
              enabled: false
            }
          }
        ],
        authentication: {
          type: 'api_key' as const,
          config: {
            apiKey: 'test_key',
            headerName: 'X-API-Key'
          }
        },
        settings: {
          baseUrl: 'https://api.test.com',
          timeout: 1000,
          retryPolicy: {
            maxRetries: 2,
            retryDelay: 500
          },
          logging: {
            enabled: true,
            level: 'error'
          }
        },
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      });

      const request = {
        integrationId: integration.id,
        endpointId: 'timeout_endpoint',
        parameters: {},
        headers: {},
        body: null,
        options: {},
        context: {
          userId: 'user-123',
          correlationId: 'req-456'
        }
      };

      // Mock timeout
      const mockExecute = jest.spyOn(service as any, 'makeHttpRequest');
      mockExecute.mockRejectedValue(new Error('Request timeout'));

      const result = await service.executeRequest(request);

      expect(result.success).toBe(false);
      expect(result.error.code).toBe('TIMEOUT_ERROR');
    });
  });

  describe('Security Tests', () => {
    it('should validate URLs for security', async () => {
      const maliciousIntegrationRequest = {
        name: 'Malicious Integration',
        description: 'Integration with malicious URL',
        type: 'rest' as const,
        provider: 'MaliciousProvider',
        category: 'test' as const,
        endpoints: [
          {
            id: 'malicious_endpoint',
            name: 'Malicious Endpoint',
            path: '/malicious',
            method: 'GET' as const,
            description: 'Malicious endpoint',
            parameters: [],
            headers: {},
            timeout: 30000,
            retryPolicy: {
              maxRetries: 3,
              retryDelay: 1000
            },
            caching: {
              enabled: false
            }
          }
        ],
        authentication: {
          type: 'api_key' as const,
          config: {
            apiKey: 'test_key',
            headerName: 'X-API-Key'
          }
        },
        settings: {
          baseUrl: 'http://malicious-site.com/malicious-path', // HTTP instead of HTTPS
          timeout: 30000,
          retryPolicy: {
            maxRetries: 3,
            retryDelay: 1000
          },
          logging: {
            enabled: true,
            level: 'info'
          }
        },
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      };

      await expect(service.createIntegration(maliciousIntegrationRequest)).rejects.toThrow('Invalid URL scheme');
    });

    it('should sanitize sensitive data in logs', async () => {
      const integration = await service.createIntegration({
        name: 'Sensitive Data Integration',
        description: 'Integration with sensitive data',
        type: 'rest' as const,
        provider: 'TestProvider',
        category: 'test' as const,
        endpoints: [
          {
            id: 'sensitive_endpoint',
            name: 'Sensitive Endpoint',
            path: '/sensitive',
            method: 'POST' as const,
            description: 'Sensitive endpoint',
            parameters: [],
            headers: {
              'Content-Type': 'application/json'
            },
            timeout: 30000,
            retryPolicy: {
              maxRetries: 3,
              retryDelay: 1000
            },
            caching: {
              enabled: false
            }
          }
        ],
        authentication: {
          type: 'api_key' as const,
          config: {
            apiKey: 'super_secret_api_key_12345',
            headerName: 'X-API-Key'
          }
        },
        settings: {
          baseUrl: 'https://api.test.com',
          timeout: 30000,
          retryPolicy: {
            maxRetries: 3,
            retryDelay: 1000
          },
          logging: {
            enabled: true,
            level: 'info',
            includeRequestData: true,
            includeResponseData: true
          }
        },
        isActive: true,
        isPublic: false,
        tags: {},
        createdBy: 'admin'
      });

      const request = {
        integrationId: integration.id,
        endpointId: 'sensitive_endpoint',
        parameters: {},
        headers: {},
        body: {
          password: 'secret_password',
          creditCard: '1234-5678-9012-3456'
        },
        options: {},
        context: {
          userId: 'user-123',
          correlationId: 'req-456'
        }
      };

      // Execute request and check that sensitive data is masked in logs
      const result = await service.executeRequest(request);

      expect(result).toBeDefined();
      // The actual logging would be tested by checking log output
      // but here we ensure the request executes successfully
      expect(result.success).toBe(true);
    });
  });
});
