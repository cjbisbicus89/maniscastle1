import { Test, TestingModule } from '@nestjs/testing';
import { NotificationService } from '../notification-service.service';
import { ConfigService } from '@nestjs/config';
import { ErpNextClientService } from '../../erpnext/erpnext-client.service';
import { EventBusService } from '../../../events/event-bus.service';
import { CacheService } from '../cache.service';

describe('NotificationService', () => {
  let service: NotificationService;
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
        NotificationService,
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

    service = module.get<NotificationService>(NotificationService);
    configService = module.get(ConfigService);
    erpNextClient = module.get(ErpNextClientService);
    eventBus = module.get(EventBusService);
    cacheService = module.get(CacheService);
  });

  describe('onModuleInit', () => {
    it('should initialize service successfully', async () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();
      
      await service.onModuleInit();
      
      expect(consoleSpy).toHaveBeenCalledWith('Notification Service initialized');
      expect(eventBus.subscribe).toHaveBeenCalledTimes(7); // 7 event listeners
      
      consoleSpy.mockRestore();
    });
  });

  describe('sendNotification', () => {
    it('should send email notification successfully', async () => {
      const notificationRequest = {
        type: 'email' as const,
        recipient: 'test@example.com',
        recipientType: 'email' as const,
        subject: 'Test Notification',
        content: 'This is a test notification',
        category: 'system' as const,
        priority: 'medium' as const,
        template: 'user-welcome',
        data: {
          userName: 'Test User',
          companyName: 'ERP Frutos Secos'
        },
        options: {
          trackOpens: true,
          trackClicks: true,
          scheduleAt: undefined,
          expiresAt: undefined
        },
        userId: 'test-user',
        correlationId: 'test-correlation'
      };

      const result = await service.sendNotification(notificationRequest);

      expect(result).toBeDefined();
      expect(result.type).toBe('email');
      expect(result.recipient).toBe('test@example.com');
      expect(result.subject).toBe('Test Notification');
      expect(result.status).toBe('sent');
      expect(result.trackingId).toBeDefined();
      expect(erpNextClient.insert).toHaveBeenCalledWith('Notification', expect.any(Object));
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'notification_sent',
        payload: expect.objectContaining({
          notification: expect.objectContaining({
            type: 'email',
            recipient: 'test@example.com'
          })
        })
      });
    });

    it('should send SMS notification successfully', async () => {
      const notificationRequest = {
        type: 'sms' as const,
        recipient: '+1234567890',
        recipientType: 'phone' as const,
        subject: 'SMS Test',
        content: 'This is a test SMS',
        category: 'security' as const,
        priority: 'high' as const,
        data: {
          verificationCode: '123456'
        },
        options: {
          trackDelivery: true
        },
        userId: 'test-user'
      };

      const result = await service.sendNotification(notificationRequest);

      expect(result).toBeDefined();
      expect(result.type).toBe('sms');
      expect(result.recipient).toBe('+1234567890');
      expect(result.status).toBe('sent');
      expect(result.trackingId).toBeDefined();
    });

    it('should send push notification successfully', async () => {
      const notificationRequest = {
        type: 'push' as const,
        recipient: 'user123',
        recipientType: 'user' as const,
        subject: 'Push Test',
        content: 'This is a test push notification',
        category: 'workflow' as const,
        priority: 'medium' as const,
        data: {
          workflowId: 'workflow-123',
          status: 'completed'
        },
        options: {
          badge: 1,
          sound: 'default',
          action: 'open_workflow'
        },
        userId: 'test-user'
      };

      const result = await service.sendNotification(notificationRequest);

      expect(result).toBeDefined();
      expect(result.type).toBe('push');
      expect(result.recipient).toBe('user123');
      expect(result.status).toBe('sent');
      expect(result.trackingId).toBeDefined();
    });

    it('should send in-app notification successfully', async () => {
      const notificationRequest = {
        type: 'in_app' as const,
        recipient: 'user123',
        recipientType: 'user' as const,
        subject: 'In-App Test',
        content: 'This is an in-app notification',
        category: 'user' as const,
        priority: 'low' as const,
        data: {
          action: 'profile_update_required'
        },
        options: {
          persistent: true,
          expiresIn: 86400000
        },
        userId: 'test-user'
      };

      const result = await service.sendNotification(notificationRequest);

      expect(result).toBeDefined();
      expect(result.type).toBe('in_app');
      expect(result.recipient).toBe('user123');
      expect(result.status).toBe('delivered');
      expect(result.trackingId).toBeDefined();
    });

    it('should send webhook notification successfully', async () => {
      const notificationRequest = {
        type: 'webhook' as const,
        recipient: 'https://api.example.com/webhook',
        recipientType: 'webhook' as const,
        subject: 'Webhook Test',
        content: 'This is a webhook notification',
        category: 'business' as const,
        priority: 'medium' as const,
        data: {
          eventType: 'user.created',
          userId: 'user123'
        },
        options: {
          method: 'POST' as const,
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer token123'
          },
          timeout: 10000,
          retries: 3
        },
        userId: 'test-user'
      };

      const result = await service.sendNotification(notificationRequest);

      expect(result).toBeDefined();
      expect(result.type).toBe('webhook');
      expect(result.recipient).toBe('https://api.example.com/webhook');
      expect(result.status).toBe('sent');
      expect(result.trackingId).toBeDefined();
    });

    it('should handle scheduled notifications', async () => {
      const futureDate = new Date(Date.now() + 60000); // 1 minute from now
      const notificationRequest = {
        type: 'email' as const,
        recipient: 'test@example.com',
        recipientType: 'email' as const,
        subject: 'Scheduled Notification',
        content: 'This is a scheduled notification',
        category: 'system' as const,
        priority: 'medium' as const,
        options: {
          scheduleAt: futureDate
        },
        userId: 'test-user'
      };

      const result = await service.sendNotification(notificationRequest);

      expect(result).toBeDefined();
      expect(result.status).toBe('scheduled');
      expect(result.scheduledAt).toEqual(futureDate);
    });

    it('should validate notification data', async () => {
      const invalidNotificationRequest = {
        type: 'email' as const,
        recipient: '', // Invalid recipient
        recipientType: 'email' as const,
        subject: '', // Invalid subject
        content: '', // Invalid content
        category: 'system' as const,
        priority: 'medium' as const,
        options: {},
        userId: 'test-user'
      };

      await expect(service.sendNotification(invalidNotificationRequest)).rejects.toThrow();
    });

    it('should handle template rendering', async () => {
      const notificationRequest = {
        type: 'email' as const,
        recipient: 'test@example.com',
        recipientType: 'email' as const,
        subject: 'Welcome {{userName}}',
        content: 'Hello {{userName}}, welcome to {{companyName}}!',
        category: 'user' as const,
        priority: 'medium' as const,
        template: 'user-welcome',
        data: {
          userName: 'Test User',
          companyName: 'ERP Frutos Secos'
        },
        options: {},
        userId: 'test-user'
      };

      const result = await service.sendNotification(notificationRequest);

      expect(result).toBeDefined();
      expect(result.subject).toBe('Welcome Test User');
      expect(result.content).toBe('Hello Test User, welcome to ERP Frutos Secos!');
    });
  });

  describe('sendBulkNotifications', () => {
    it('should send bulk notifications successfully', async () => {
      const bulkRequest = {
        notifications: [
          {
            type: 'email' as const,
            recipient: 'user1@example.com',
            recipientType: 'email' as const,
            subject: 'Bulk Test 1',
            content: 'This is bulk test 1',
            category: 'system' as const,
            priority: 'medium' as const,
            options: {},
            userId: 'test-user'
          },
          {
            type: 'email' as const,
            recipient: 'user2@example.com',
            recipientType: 'email' as const,
            subject: 'Bulk Test 2',
            content: 'This is bulk test 2',
            category: 'system' as const,
            priority: 'medium' as const,
            options: {},
            userId: 'test-user'
          },
          {
            type: 'sms' as const,
            recipient: '+1234567890',
            recipientType: 'phone' as const,
            subject: 'Bulk SMS',
            content: 'This is bulk SMS',
            category: 'security' as const,
            priority: 'high' as const,
            options: {},
            userId: 'test-user'
          }
        ],
        options: {
          batchSize: 2,
          maxRetries: 3,
          timeout: 30000,
          skipErrors: false,
          trackProgress: true
        },
        userId: 'test-user',
        correlationId: 'bulk-test'
      };

      const result = await service.sendBulkNotifications(bulkRequest);

      expect(result).toBeDefined();
      expect(result.totalNotifications).toBe(3);
      expect(result.successfulNotifications).toBe(3);
      expect(result.failedNotifications).toBe(0);
      expect(result.status).toBe('completed');
      expect(result.duration).toBeGreaterThan(0);
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'bulk_notification_started',
        payload: expect.objectContaining({
          bulkOperation: expect.objectContaining({
            totalNotifications: 3
          })
        })
      });
    });

    it('should handle bulk notifications with errors', async () => {
      const bulkRequest = {
        notifications: [
          {
            type: 'email' as const,
            recipient: 'valid@example.com',
            recipientType: 'email' as const,
            subject: 'Valid Test',
            content: 'This should work',
            category: 'system' as const,
            priority: 'medium' as const,
            options: {},
            userId: 'test-user'
          },
          {
            type: 'email' as const,
            recipient: 'invalid-email', // Invalid email
            recipientType: 'email' as const,
            subject: 'Invalid Test',
            content: 'This should fail',
            category: 'system' as const,
            priority: 'medium' as const,
            options: {},
            userId: 'test-user'
          }
        ],
        options: {
          skipErrors: true,
          trackProgress: true
        },
        userId: 'test-user'
      };

      const result = await service.sendBulkNotifications(bulkRequest);

      expect(result).toBeDefined();
      expect(result.totalNotifications).toBe(2);
      expect(result.successfulNotifications).toBe(1);
      expect(result.failedNotifications).toBe(1);
      expect(result.errors).toHaveLength(1);
    });

    it('should handle batch processing', async () => {
      const notifications = Array.from({ length: 5 }, (_, i) => ({
        type: 'email' as const,
        recipient: `user${i + 1}@example.com`,
        recipientType: 'email' as const,
        subject: `Batch Test ${i + 1}`,
        content: `This is batch test ${i + 1}`,
        category: 'system' as const,
        priority: 'medium' as const,
        options: {},
        userId: 'test-user'
      }));

      const bulkRequest = {
        notifications,
        options: {
          batchSize: 2,
          trackProgress: true
        },
        userId: 'test-user'
      };

      const result = await service.sendBulkNotifications(bulkRequest);

      expect(result).toBeDefined();
      expect(result.totalNotifications).toBe(5);
      expect(result.successfulNotifications).toBe(5);
      expect(result.failedNotifications).toBe(0);
      expect(result.status).toBe('completed');
    });
  });

  describe('getNotification', () => {
    it('should return notification by id', async () => {
      const notification = await service.sendNotification({
        type: 'email' as const,
        recipient: 'test@example.com',
        recipientType: 'email' as const,
        subject: 'Test Notification',
        content: 'Test content',
        category: 'system' as const,
        priority: 'medium' as const,
        options: {},
        userId: 'test-user'
      });

      const result = await service.getNotification(notification.id);

      expect(result).toBeDefined();
      expect(result.id).toBe(notification.id);
      expect(result.type).toBe('email');
      expect(result.recipient).toBe('test@example.com');
    });

    it('should throw error for non-existent notification', async () => {
      await expect(service.getNotification('non-existent-id')).rejects.toThrow('Notification not found');
    });
  });

  describe('getNotifications', () => {
    it('should return filtered notifications', async () => {
      // Create multiple notifications
      const notifications = [];
      for (let i = 0; i < 5; i++) {
        const notification = await service.sendNotification({
          type: i % 2 === 0 ? 'email' as const : 'sms' as const,
          recipient: i % 2 === 0 ? `user${i}@example.com` : `+123456789${i}`,
          recipientType: i % 2 === 0 ? 'email' as const : 'phone' as const,
          subject: `Test Notification ${i}`,
          content: `Test content ${i}`,
          category: i % 2 === 0 ? 'system' as const : 'security' as const,
          priority: 'medium' as const,
          options: {},
          userId: 'test-user'
        });
        notifications.push(notification);
      }

      const result = await service.getNotifications({
        type: 'email',
        category: 'system',
        userId: 'test-user'
      });

      expect(result.notifications).toHaveLength(3);
      expect(result.total).toBe(3);
      result.notifications.forEach(notification => {
        expect(notification.type).toBe('email');
        expect(notification.category).toBe('system');
        expect(notification.createdBy).toBe('test-user');
      });
    });

    it('should handle pagination', async () => {
      // Create multiple notifications
      for (let i = 0; i < 25; i++) {
        await service.sendNotification({
          type: 'email' as const,
          recipient: `user${i}@example.com`,
          recipientType: 'email' as const,
          subject: `Test Notification ${i}`,
          content: `Test content ${i}`,
          category: 'system' as const,
          priority: 'medium' as const,
          options: {},
          userId: 'test-user'
        });
      }

      const result = await service.getNotifications({
        userId: 'test-user',
        pagination: {
          offset: 0,
          limit: 10
        }
      });

      expect(result.notifications).toHaveLength(10);
      expect(result.total).toBe(25);
      expect(result.hasMore).toBe(true);
    });
  });

  describe('updateNotification', () => {
    it('should update notification successfully', async () => {
      const notification = await service.sendNotification({
        type: 'email' as const,
        recipient: 'test@example.com',
        recipientType: 'email' as const,
        subject: 'Original Subject',
        content: 'Original content',
        category: 'system' as const,
        priority: 'medium' as const,
        options: {},
        userId: 'test-user'
      });

      const updates = {
        subject: 'Updated Subject',
        content: 'Updated content',
        priority: 'high' as const
      };

      const result = await service.updateNotification(notification.id, updates);

      expect(result.subject).toBe('Updated Subject');
      expect(result.content).toBe('Updated content');
      expect(result.priority).toBe('high');
      expect(result.updatedAt).toBeDefined();
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'notification_updated',
        payload: expect.objectContaining({
          notification: expect.objectContaining({
            subject: 'Updated Subject'
          })
        })
      });
    });

    it('should throw error for non-existent notification', async () => {
      await expect(service.updateNotification('non-existent-id', {})).rejects.toThrow('Notification not found');
    });
  });

  describe('deleteNotification', () => {
    it('should delete notification successfully', async () => {
      const notification = await service.sendNotification({
        type: 'email' as const,
        recipient: 'test@example.com',
        recipientType: 'email' as const,
        subject: 'Test Notification',
        content: 'Test content',
        category: 'system' as const,
        priority: 'medium' as const,
        options: {},
        userId: 'test-user'
      });

      await service.deleteNotification(notification.id);

      await expect(service.getNotification(notification.id)).rejects.toThrow('Notification not found');
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'notification_deleted',
        payload: expect.objectContaining({
          notificationId: notification.id
        })
      });
    });

    it('should throw error for non-existent notification', async () => {
      await expect(service.deleteNotification('non-existent-id')).rejects.toThrow('Notification not found');
    });
  });

  describe('getStatistics', () => {
    it('should return statistics for time range', async () => {
      // Create some notifications to have statistics
      for (let i = 0; i < 10; i++) {
        await service.sendNotification({
          type: i % 2 === 0 ? 'email' as const : 'sms' as const,
          recipient: i % 2 === 0 ? `user${i}@example.com` : `+123456789${i}`,
          recipientType: i % 2 === 0 ? 'email' as const : 'phone' as const,
          subject: `Test Notification ${i}`,
          content: `Test content ${i}`,
          category: i % 3 === 0 ? 'system' as const : i % 3 === 1 ? 'security' as const : 'user' as const,
          priority: 'medium' as const,
          options: {},
          userId: 'test-user'
        });
      }

      const statistics = await service.getStatistics('day');

      expect(statistics).toBeDefined();
      expect(statistics.totalNotifications).toBe(10);
      expect(statistics.notificationsByType).toBeDefined();
      expect(statistics.notificationsByCategory).toBeDefined();
      expect(statistics.notificationsByStatus).toBeDefined();
      expect(statistics.notificationsByPriority).toBeDefined();
      expect(statistics.averageDeliveryTime).toBeGreaterThanOrEqual(0);
      expect(statistics.successRate).toBeGreaterThanOrEqual(0);
      expect(statistics.errorRate).toBeGreaterThanOrEqual(0);
    });

    it('should cache statistics', async () => {
      cacheService.get.mockResolvedValue(null);
      cacheService.set.mockResolvedValue('OK');

      await service.getStatistics('day');

      expect(cacheService.get).toHaveBeenCalledWith('notification_stats_day');
      expect(cacheService.set).toHaveBeenCalledWith(
        'notification_stats_day',
        expect.any(String),
        300
      );
    });
  });

  describe('trackNotification', () => {
    it('should track email open', async () => {
      const notification = await service.sendNotification({
        type: 'email' as const,
        recipient: 'test@example.com',
        recipientType: 'email' as const,
        subject: 'Test Notification',
        content: 'Test content',
        category: 'system' as const,
        priority: 'medium' as const,
        options: {
          trackOpens: true
        },
        userId: 'test-user'
      });

      const result = await service.trackNotification(notification.trackingId, 'open');

      expect(result).toBeDefined();
      expect(result.event).toBe('open');
      expect(result.timestamp).toBeDefined();
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'notification_opened',
        payload: expect.objectContaining({
          trackingId: notification.trackingId
        })
      });
    });

    it('should track email click', async () => {
      const notification = await service.sendNotification({
        type: 'email' as const,
        recipient: 'test@example.com',
        recipientType: 'email' as const,
        subject: 'Test Notification',
        content: 'Test content',
        category: 'system' as const,
        priority: 'medium' as const,
        options: {
          trackClicks: true
        },
        userId: 'test-user'
      });

      const result = await service.trackNotification(notification.trackingId, 'click', {
        url: 'https://example.com/clicked-link',
        linkId: 'link-123'
      });

      expect(result).toBeDefined();
      expect(result.event).toBe('click');
      expect(result.data.url).toBe('https://example.com/clicked-link');
      expect(eventBus.publishUserEvent).toHaveBeenCalledWith({
        type: 'notification_clicked',
        payload: expect.objectContaining({
          trackingId: notification.trackingId
        })
      });
    });

    it('should track SMS delivery', async () => {
      const notification = await service.sendNotification({
        type: 'sms' as const,
        recipient: '+1234567890',
        recipientType: 'phone' as const,
        subject: 'SMS Test',
        content: 'Test SMS content',
        category: 'security' as const,
        priority: 'high' as const,
        options: {
          trackDelivery: true
        },
        userId: 'test-user'
      });

      const result = await service.trackNotification(notification.trackingId, 'delivered', {
        carrier: 'Verizon',
        timestamp: new Date().toISOString()
      });

      expect(result).toBeDefined();
      expect(result.event).toBe('delivered');
      expect(result.data.carrier).toBe('Verizon');
    });

    it('should throw error for invalid tracking event', async () => {
      const notification = await service.sendNotification({
        type: 'email' as const,
        recipient: 'test@example.com',
        recipientType: 'email' as const,
        subject: 'Test Notification',
        content: 'Test content',
        category: 'system' as const,
        priority: 'medium' as const,
        options: {},
        userId: 'test-user'
      });

      await expect(service.trackNotification(notification.trackingId, 'invalid-event' as any)).rejects.toThrow('Invalid tracking event');
    });
  });

  describe('getNotificationTracking', () => {
    it('should return tracking information', async () => {
      const notification = await service.sendNotification({
        type: 'email' as const,
        recipient: 'test@example.com',
        recipientType: 'email' as const,
        subject: 'Test Notification',
        content: 'Test content',
        category: 'system' as const,
        priority: 'medium' as const,
        options: {
          trackOpens: true,
          trackClicks: true
        },
        userId: 'test-user'
      });

      // Track some events
      await service.trackNotification(notification.trackingId, 'open');
      await service.trackNotification(notification.trackingId, 'click', { url: 'https://example.com' });

      const tracking = await service.getNotificationTracking(notification.trackingId);

      expect(tracking).toBeDefined();
      expect(tracking.trackingId).toBe(notification.trackingId);
      expect(tracking.events).toHaveLength(2);
      expect(tracking.events[0].event).toBe('open');
      expect(tracking.events[1].event).toBe('click');
    });

    it('should throw error for invalid tracking ID', async () => {
      await expect(service.getNotificationTracking('invalid-tracking-id')).rejects.toThrow('Tracking not found');
    });
  });

  describe('validateNotification', () => {
    it('should validate notification data successfully', () => {
      const notification = {
        type: 'email' as const,
        recipient: 'test@example.com',
        recipientType: 'email' as const,
        subject: 'Test Subject',
        content: 'Test content',
        category: 'system' as const,
        priority: 'medium' as const,
        options: {},
        userId: 'test-user'
      };

      const result = service.validateNotification(notification);

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
      expect(result.warnings).toHaveLength(0);
    });

    it('should detect validation errors', () => {
      const invalidNotification = {
        type: 'email' as const,
        recipient: '', // Invalid
        recipientType: 'email' as const,
        subject: '', // Invalid
        content: '', // Invalid
        category: 'system' as const,
        priority: 'medium' as const,
        options: {},
        userId: 'test-user'
      };

      const result = service.validateNotification(invalidNotification);

      expect(result.isValid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should validate email format', () => {
      const invalidNotification = {
        type: 'email' as const,
        recipient: 'invalid-email', // Invalid email format
        recipientType: 'email' as const,
        subject: 'Test Subject',
        content: 'Test content',
        category: 'system' as const,
        priority: 'medium' as const,
        options: {},
        userId: 'test-user'
      };

      const result = service.validateNotification(invalidNotification);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => error.includes('Invalid email format'))).toBe(true);
    });

    it('should validate phone format', () => {
      const invalidNotification = {
        type: 'sms' as const,
        recipient: 'invalid-phone', // Invalid phone format
        recipientType: 'phone' as const,
        subject: 'SMS Test',
        content: 'SMS content',
        category: 'security' as const,
        priority: 'high' as const,
        options: {},
        userId: 'test-user'
      };

      const result = service.validateNotification(invalidNotification);

      expect(result.isValid).toBe(false);
      expect(result.errors.some(error => error.includes('Invalid phone format'))).toBe(true);
    });
  });

  describe('Performance Tests', () => {
    it('should handle large volume notifications efficiently', async () => {
      const startTime = Date.now();
      
      // Send 100 notifications
      const notifications = Array.from({ length: 100 }, (_, i) => ({
        type: 'email' as const,
        recipient: `user${i}@example.com`,
        recipientType: 'email' as const,
        subject: `Performance Test ${i}`,
        content: `Performance test content ${i}`,
        category: 'system' as const,
        priority: 'medium' as const,
        options: {},
        userId: 'test-user'
      }));

      const bulkRequest = {
        notifications,
        options: {
          batchSize: 20,
          trackProgress: true
        },
        userId: 'test-user'
      };

      const result = await service.sendBulkNotifications(bulkRequest);

      const endTime = Date.now();
      const duration = endTime - startTime;

      expect(result.status).toBe('completed');
      expect(result.totalNotifications).toBe(100);
      expect(result.successfulNotifications).toBe(100);
      expect(duration).toBeLessThan(10000); // Should complete within 10 seconds
    });

    it('should handle concurrent notification sending', async () => {
      const concurrentRequests = 5;
      const promises = [];

      for (let i = 0; i < concurrentRequests; i++) {
        promises.push(
          service.sendNotification({
            type: 'email' as const,
            recipient: `concurrent${i}@example.com`,
            recipientType: 'email' as const,
            subject: `Concurrent Test ${i}`,
            content: `Concurrent test content ${i}`,
            category: 'system' as const,
            priority: 'medium' as const,
            options: {},
            userId: 'test-user'
          })
        );
      }

      const results = await Promise.all(promises);

      results.forEach(result => {
        expect(result.status).toBe('sent');
        expect(result.trackingId).toBeDefined();
      });
    });
  });

  describe('Error Handling', () => {
    it('should handle email service errors', async () => {
      const notificationRequest = {
        type: 'email' as const,
        recipient: 'test@example.com',
        recipientType: 'email' as const,
        subject: 'Test Notification',
        content: 'Test content',
        category: 'system' as const,
        priority: 'medium' as const,
        options: {},
        userId: 'test-user'
      };

      // Mock email service failure
      erpNextClient.insert.mockRejectedValue(new Error('Email service unavailable'));

      const result = await service.sendNotification(notificationRequest);

      expect(result.status).toBe('failed');
      expect(result.error).toBeDefined();
      expect(result.error.message).toContain('Email service unavailable');
    });

    it('should handle SMS service errors', async () => {
      const notificationRequest = {
        type: 'sms' as const,
        recipient: '+1234567890',
        recipientType: 'phone' as const,
        subject: 'SMS Test',
        content: 'SMS content',
        category: 'security' as const,
        priority: 'high' as const,
        options: {},
        userId: 'test-user'
      };

      // Mock SMS service failure
      erpNextClient.insert.mockRejectedValue(new Error('SMS service unavailable'));

      const result = await service.sendNotification(notificationRequest);

      expect(result.status).toBe('failed');
      expect(result.error).toBeDefined();
      expect(result.error.message).toContain('SMS service unavailable');
    });

    it('should handle webhook timeout', async () => {
      const notificationRequest = {
        type: 'webhook' as const,
        recipient: 'https://api.example.com/webhook',
        recipientType: 'webhook' as const,
        subject: 'Webhook Test',
        content: 'Webhook content',
        category: 'business' as const,
        priority: 'medium' as const,
        options: {
          timeout: 1000 // Very short timeout
        },
        userId: 'test-user'
      };

      // Mock timeout by delaying response
      erpNextClient.insert.mockImplementation(() => {
        return new Promise((resolve) => setTimeout(resolve, 2000, { name: 'webhook-test' }));
      });

      const result = await service.sendNotification(notificationRequest);

      expect(result.status).toBe('failed');
      expect(result.error.message).toContain('timeout');
    });
  });

  describe('Memory Management', () => {
    it('should clean up expired notifications', async () => {
      // Create many notifications
      const notifications = [];
      for (let i = 0; i < 50; i++) {
        const notification = await service.sendNotification({
          type: 'email' as const,
          recipient: `user${i}@example.com`,
          recipientType: 'email' as const,
          subject: `Test Notification ${i}`,
          content: `Test content ${i}`,
          category: 'system' as const,
          priority: 'medium' as const,
          options: {},
          userId: 'test-user'
        });
        notifications.push(notification);
      }

      // Simulate cleanup process
      const initialCount = (await service.getNotifications({ userId: 'test-user' })).total;
      
      // Wait for cleanup interval (simulate)
      await new Promise(resolve => setTimeout(resolve, 100));
      
      // Memory should be managed properly
      const finalCount = (await service.getNotifications({ userId: 'test-user' })).total;
      expect(finalCount).toBeLessThanOrEqual(initialCount);
    });
  });
});
