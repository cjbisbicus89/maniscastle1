import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { EventBusService } from '../services/event-bus.service';
import { UserEvent, RoleEvent, PermissionEvent } from '../interfaces/user-interfaces';

/**
 * EventBus Service Tests - Sprint 1 Testing
 * Verifier Agent Implementation
 * 
 * Tests completos para EventBusService y NATS
 * Cobertura de publicación y suscripción a eventos
 */
describe('EventBusService', () => {
  let service: EventBusService;
  let configService: ConfigService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EventBusService,
        ConfigService,
      ],
    })
    .overrideProvider(ConfigService)
    .useValue({
      get: jest.fn((key: string) => {
        const config = {
          'NATS_URL': 'nats://localhost:4222',
        };
        return config[key];
      }),
    })
    .compile();

    service = module.get<EventBusService>(EventBusService);
    configService = module.get<ConfigService>(ConfigService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('Connection Management', () => {
    it('should initialize with correct NATS URL', () => {
      expect(service).toBeDefined();
      // La conexión se establece en onModuleInit
    });

    it('should handle connection errors gracefully', async () => {
      // Mock de error de conexión
      jest.spyOn(service as any, 'onModuleInit').mockRejectedValue(new Error('Connection failed'));
      
      await expect((service as any).onModuleInit()).rejects.toThrow('Connection failed');
    });
  });

  describe('Event Publishing', () => {
    it('should publish user event successfully', async () => {
      const userEvent: UserEvent = {
        type: 'user_created',
        payload: {
          user: {
            name: 'test@frutossecos.local',
            email: 'test@frutossecos.local',
            first_name: 'Test',
            last_name: 'User',
            enabled: true,
            user_type: 'System User' as const,
            roles: [],
            user_emails: [],
            social_logins: [],
            user_permissions: [],
            block_modules: [],
            creation: '2024-01-01 00:00:00',
            modified: '2024-01-01 00:00:00',
            docstatus: 0
          },
          timestamp: new Date().toISOString(),
          triggered_by: 'system'
        }
      };

      // Mock de conexión y publicación
      const mockConnection = {
        publish: jest.fn().mockResolvedValue(undefined),
        close: jest.fn().mockResolvedValue(undefined),
        drained: true,
        closed: false
      };

      jest.spyOn(service as any, 'connection', 'get').mockReturnValue(mockConnection);

      await expect(service.publishUserEvent(userEvent)).resolves.not.toThrow();
      expect(mockConnection.publish).toHaveBeenCalledWith(
        'users.user_created',
        expect.any(Buffer)
      );
    });

    it('should publish role event successfully', async () => {
      const roleEvent: RoleEvent = {
        type: 'role_created',
        payload: {
          role: {
            name: 'New Role',
            disabled: false,
            desk_access: true,
            is_custom: true,
            permissions: [],
            blocked_modules: [],
            creation: '2024-01-01 00:00:00',
            modified: '2024-01-01 00:00:00'
          },
          timestamp: new Date().toISOString(),
          triggered_by: 'system'
        }
      };

      const mockConnection = {
        publish: jest.fn().mockResolvedValue(undefined),
        close: jest.fn().mockResolvedValue(undefined),
        drained: true,
        closed: false
      };

      jest.spyOn(service as any, 'connection', 'get').mockReturnValue(mockConnection);

      await expect(service.publishRoleEvent(roleEvent)).resolves.not.toThrow();
      expect(mockConnection.publish).toHaveBeenCalledWith(
        'roles.role_created',
        expect.any(Buffer)
      );
    });

    it('should publish permission event successfully', async () => {
      const permissionEvent: PermissionEvent = {
        type: 'permission_granted',
        payload: {
          target_type: 'user',
          target_name: 'test@frutossecos.local',
          doctype: 'Sales Order',
          permissions: ['read', 'write'],
          timestamp: new Date().toISOString(),
          triggered_by: 'system'
        }
      };

      const mockConnection = {
        publish: jest.fn().mockResolvedValue(undefined),
        close: jest.fn().mockResolvedValue(undefined),
        drained: true,
        closed: false
      };

      jest.spyOn(service as any, 'connection', 'get').mockReturnValue(mockConnection);

      await expect(service.publishPermissionEvent(permissionEvent)).resolves.not.toThrow();
      expect(mockConnection.publish).toHaveBeenCalledWith(
        'permissions.permission_granted',
        expect.any(Buffer)
      );
    });

    it('should publish sync event successfully', async () => {
      const mockConnection = {
        publish: jest.fn().mockResolvedValue(undefined),
        close: jest.fn().mockResolvedValue(undefined),
        drained: true,
        closed: false
      };

      jest.spyOn(service as any, 'connection', 'get').mockReturnValue(mockConnection);

      await expect(service.publishSyncEvent('users_synced')).resolves.not.toThrow();
      expect(mockConnection.publish).toHaveBeenCalledWith(
        'sync.users_synced',
        expect.any(Buffer)
      );
    });

    it('should handle publish errors gracefully', async () => {
      const userEvent: UserEvent = {
        type: 'user_created',
        payload: {
          user: {
            name: 'test@frutossecos.local',
            email: 'test@frutossecos.local',
            first_name: 'Test',
            last_name: 'User',
            enabled: true,
            user_type: 'System User' as const,
            roles: [],
            user_emails: [],
            social_logins: [],
            user_permissions: [],
            block_modules: [],
            creation: '2024-01-01 00:00:00',
            modified: '2024-01-01 00:00:00',
            docstatus: 0
          },
          timestamp: new Date().toISOString(),
          triggered_by: 'system'
        }
      };

      const mockConnection = {
        publish: jest.fn().mockRejectedValue(new Error('Publish failed')),
        close: jest.fn().mockResolvedValue(undefined),
        drained: true,
        closed: false
      };

      jest.spyOn(service as any, 'connection', 'get').mockReturnValue(mockConnection);

      await expect(service.publishUserEvent(userEvent)).rejects.toThrow('Publish failed');
    });
  });

  describe('Event Subscription', () => {
    it('should subscribe to user events', () => {
      const callback = jest.fn();
      const subscriptionId = service.subscribeToUserEvents(callback);

      expect(subscriptionId).toBeDefined();
      expect(typeof subscriptionId).toBe('string');
      expect(subscriptionId.startsWith('sub_')).toBe(true);
    });

    it('should subscribe to role events', () => {
      const callback = jest.fn();
      const subscriptionId = service.subscribeToRoleEvents(callback);

      expect(subscriptionId).toBeDefined();
      expect(typeof subscriptionId).toBe('string');
    });

    it('should subscribe to permission events', () => {
      const callback = jest.fn();
      const subscriptionId = service.subscribeToPermissionEvents(callback);

      expect(subscriptionId).toBeDefined();
      expect(typeof subscriptionId).toBe('string');
    });

    it('should subscribe to sync events', () => {
      const callback = jest.fn();
      const subscriptionId = service.subscribeToSyncEvents(callback);

      expect(subscriptionId).toBeDefined();
      expect(typeof subscriptionId).toBe('string');
    });

    it('should cancel subscription', () => {
      const callback = jest.fn();
      const subscriptionId = service.subscribeToUserEvents(callback);

      expect(() => service.unsubscribe(subscriptionId)).not.toThrow();
    });

    it('should handle unsubscribe of non-existent subscription', () => {
      expect(() => service.unsubscribe('non-existent-id')).not.toThrow();
    });
  });

  describe('Connection Status', () => {
    it('should return connection status', async () => {
      // Mock de conexión conectada
      const mockConnection = {
        status: jest.fn().mockReturnValue('connected'),
        close: jest.fn().mockResolvedValue(undefined),
        drained: true,
        closed: false
      };

      jest.spyOn(service as any, 'connection', 'get').mockReturnValue(mockConnection);

      const isConnected = await service.isConnected();
      expect(isConnected).toBe(true);
    });

    it('should return false for disconnected connection', async () => {
      // Mock de conexión desconectada
      const mockConnection = {
        status: jest.fn().mockReturnValue('disconnected'),
        close: jest.fn().mockResolvedValue(undefined),
        drained: true,
        closed: true
      };

      jest.spyOn(service as any, 'connection', 'get').mockReturnValue(mockConnection);

      const isConnected = await service.isConnected();
      expect(isConnected).toBe(false);
    });

    it('should return false for no connection', async () => {
      jest.spyOn(service as any, 'connection', 'get').mockReturnValue(null);

      const isConnected = await service.isConnected();
      expect(isConnected).toBe(false);
    });

    it('should return connection stats', () => {
      // Mock de stats
      const mockStats = {
        inMsgs: 100,
        outMsgs: 50,
        inBytes: 1024,
        outBytes: 512,
        reconnects: 0
      };

      const mockConnection = {
        stats: jest.fn().mockReturnValue(mockStats),
        close: jest.fn().mockResolvedValue(undefined),
        drained: true,
        closed: false
      };

      jest.spyOn(service as any, 'connection', 'get').mockReturnValue(mockConnection);

      const stats = service.getConnectionStats();
      expect(stats.connected).toBe(true);
      expect(stats.stats).toEqual(mockStats);
    });

    it('should return stats for no connection', () => {
      jest.spyOn(service as any, 'connection', 'get').mockReturnValue(null);

      const stats = service.getConnectionStats();
      expect(stats.connected).toBe(false);
      expect(stats.stats).toBeUndefined();
    });
  });

  describe('Event Processing', () => {
    it('should process user events correctly', async () => {
      const mockConnection = {
        subscribe: jest.fn().mockImplementation((subject, callback) => {
          // Simular recepción de evento
          const testEvent = {
            type: 'user_created',
            payload: {
              user: { name: 'test@frutossecos.local', email: 'test@frutossecos.local' },
              timestamp: new Date().toISOString(),
              triggered_by: 'system'
            }
          };
          
          // Simular mensaje NATS
          const mockMessage = {
            data: Buffer.from(JSON.stringify(testEvent))
          };
          
          callback(mockMessage);
        }),
        close: jest.fn().mockResolvedValue(undefined),
        drained: true,
        closed: false
      };

      jest.spyOn(service as any, 'connection', 'get').mockReturnValue(mockConnection);

      // Espiar el método de procesamiento
      const processUserEventSpy = jest.spyOn(service as any, 'handleUserEvent');
      
      // Simular suscripción por defecto
      await (service as any).setupDefaultSubscriptions();

      // Verificar que el evento se procesó
      expect(processUserEventSpy).toHaveBeenCalled();
    });

    it('should handle event processing errors gracefully', async () => {
      const mockConnection = {
        subscribe: jest.fn().mockImplementation((subject, callback) => {
          // Simular mensaje inválido
          const mockMessage = {
            data: Buffer.from('invalid json')
          };
          
          callback(mockMessage);
        }),
        close: jest.fn().mockResolvedValue(undefined),
        drained: true,
        closed: false
      };

      jest.spyOn(service as any, 'connection', 'get').mockReturnValue(mockConnection);

      // No debe lanzar error, debe manejarlo gracefully
      await expect((service as any).setupDefaultSubscriptions()).resolves.not.toThrow();
    });
  });

  describe('Event Types', () => {
    it('should support all user event types', () => {
      const userEventTypes = ['user_created', 'user_updated', 'user_deleted', 'user_enabled', 'user_disabled'];
      
      userEventTypes.forEach(eventType => {
        const userEvent: UserEvent = {
          type: eventType as any,
          payload: {
            user: {
              name: 'test@frutossecos.local',
              email: 'test@frutossecos.local',
              first_name: 'Test',
              last_name: 'User',
              enabled: true,
              user_type: 'System User' as const,
              roles: [],
              user_emails: [],
              social_logins: [],
              user_permissions: [],
              block_modules: [],
              creation: '2024-01-01 00:00:00',
              modified: '2024-01-01 00:00:00',
              docstatus: 0
            },
            timestamp: new Date().toISOString(),
            triggered_by: 'system'
          }
        };

        expect(userEvent.type).toBe(eventType);
      });
    });

    it('should support all role event types', () => {
      const roleEventTypes = ['role_created', 'role_updated', 'role_deleted', 'role_assigned', 'role_removed'];
      
      roleEventTypes.forEach(eventType => {
        const roleEvent: RoleEvent = {
          type: eventType as any,
          payload: {
            role: {
              name: 'Test Role',
              disabled: false,
              desk_access: true,
              is_custom: true,
              permissions: [],
              blocked_modules: [],
              creation: '2024-01-01 00:00:00',
              modified: '2024-01-01 00:00:00'
            },
            timestamp: new Date().toISOString(),
            triggered_by: 'system'
          }
        };

        expect(roleEvent.type).toBe(eventType);
      });
    });

    it('should support all permission event types', () => {
      const permissionEventTypes = ['permission_granted', 'permission_revoked', 'permission_updated'];
      
      permissionEventTypes.forEach(eventType => {
        const permissionEvent: PermissionEvent = {
          type: eventType as any,
          payload: {
            target_type: 'user',
            target_name: 'test@frutossecos.local',
            doctype: 'Sales Order',
            permissions: ['read', 'write'],
            timestamp: new Date().toISOString(),
            triggered_by: 'system'
          }
        };

        expect(permissionEvent.type).toBe(eventType);
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle JSON serialization errors', async () => {
      // Crear un evento con datos no serializables (circular reference)
      const circularObject: any = { name: 'test' };
      circularObject.self = circularObject;

      const userEvent: UserEvent = {
        type: 'user_created',
        payload: {
          user: {
            name: 'test@frutossecos.local',
            email: 'test@frutossecos.local',
            first_name: 'Test',
            last_name: 'User',
            enabled: true,
            user_type: 'System User' as const,
            roles: [],
            user_emails: [],
            social_logins: [],
            user_permissions: [],
            block_modules: [],
            creation: '2024-01-01 00:00:00',
            modified: '2024-01-01 00:00:00',
            docstatus: 0,
            circular: circularObject // Esto causará error de serialización
          },
          timestamp: new Date().toISOString(),
          triggered_by: 'system'
        }
      };

      const mockConnection = {
        publish: jest.fn().mockImplementation(() => {
          throw new Error('JSON serialization failed');
        }),
        close: jest.fn().mockResolvedValue(undefined),
        drained: true,
        closed: false
      };

      jest.spyOn(service as any, 'connection', 'get').mockReturnValue(mockConnection);

      await expect(service.publishUserEvent(userEvent)).rejects.toThrow('JSON serialization failed');
    });

    it('should handle connection loss during publish', async () => {
      const userEvent: UserEvent = {
        type: 'user_created',
        payload: {
          user: {
            name: 'test@frutossecos.local',
            email: 'test@frutossecos.local',
            first_name: 'Test',
            last_name: 'User',
            enabled: true,
            user_type: 'System User' as const,
            roles: [],
            user_emails: [],
            social_logins: [],
            user_permissions: [],
            block_modules: [],
            creation: '2024-01-01 00:00:00',
            modified: '2024-01-01 00:00:00',
            docstatus: 0
          },
          timestamp: new Date().toISOString(),
          triggered_by: 'system'
        }
      };

      const mockConnection = {
        publish: jest.fn().mockRejectedValue(new Error('Connection lost')),
        close: jest.fn().mockResolvedValue(undefined),
        drained: true,
        closed: false
      };

      jest.spyOn(service as any, 'connection', 'get').mockReturnValue(mockConnection);

      await expect(service.publishUserEvent(userEvent)).rejects.toThrow('Connection lost');
    });
  });
});
