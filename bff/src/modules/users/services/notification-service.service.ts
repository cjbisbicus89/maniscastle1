import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ErpNextClientService } from '../erpnext/erpnext-client.service';
import { EventBusService } from '../../events/event-bus.service';
import { CacheService } from './cache.service';

export interface Notification {
  id: string;
  type: 'email' | 'sms' | 'push' | 'in_app' | 'webhook';
  category: 'system' | 'user' | 'role' | 'permission' | 'workflow' | 'security' | 'business' | 'custom';
  priority: 'low' | 'medium' | 'high' | 'urgent' | 'critical';
  status: 'pending' | 'sent' | 'delivered' | 'failed' | 'cancelled';
  recipient: string;
  recipientType: 'user' | 'role' | 'email' | 'phone' | 'webhook';
  subject: string;
  content: string;
  template?: string;
  data?: Record<string, any>;
  metadata: {
    requestId: string;
    correlationId: string;
    source: string;
    version: string;
    tags: Record<string, string>;
    customData?: Record<string, any>;
  };
  createdAt: Date;
  scheduledAt?: Date;
  sentAt?: Date;
  deliveredAt?: Date;
  readAt?: Date;
  retryCount: number;
  maxRetries: number;
  nextRetryAt?: Date;
  expiresAt?: Date;
  attachments?: NotificationAttachment[];
  tracking?: NotificationTracking;
}

export interface NotificationAttachment {
  id: string;
  name: string;
  type: 'file' | 'image' | 'document';
  url: string;
  size: number;
  mimeType: string;
  metadata?: Record<string, any>;
}

export interface NotificationTracking {
  id: string;
  notificationId: string;
  events: NotificationEvent[];
  status: string;
  lastUpdated: Date;
}

export interface NotificationEvent {
  id: string;
  type: 'created' | 'sent' | 'delivered' | 'read' | 'failed' | 'cancelled' | 'bounced' | 'complained';
  timestamp: Date;
  data?: Record<string, any>;
  error?: string;
}

export interface NotificationTemplate {
  id: string;
  name: string;
  description: string;
  type: 'email' | 'sms' | 'push' | 'in_app';
  category: string;
  subject: string;
  content: string;
  variables: NotificationVariable[];
  attachments?: NotificationAttachment[];
  settings: NotificationTemplateSettings;
  isActive: boolean;
  createdBy: string;
  createdAt: Date;
  updatedBy?: string;
  updatedAt?: Date;
  usageCount: number;
  metadata: {
    tags: Record<string, string>;
    version: number;
  };
}

export interface NotificationVariable {
  id: string;
  name: string;
  type: 'string' | 'number' | 'boolean' | 'date' | 'object' | 'array';
  description?: string;
  defaultValue?: any;
  required: boolean;
  validation?: {
    min?: number;
    max?: number;
    pattern?: string;
    enum?: any[];
  };
}

export interface NotificationTemplateSettings {
  priority: 'low' | 'medium' | 'high' | 'urgent' | 'critical';
  retryPolicy: {
    maxRetries: number;
    retryDelay: number;
    backoffMultiplier: number;
    maxRetryDelay: number;
  };
  expiration: {
    enabled: boolean;
    duration: number;
    unit: 'minutes' | 'hours' | 'days';
  };
  tracking: {
    enabled: boolean;
    requireReadReceipt: boolean;
    requireDeliveryReceipt: boolean;
  };
  throttling: {
    enabled: boolean;
    maxPerMinute: number;
    maxPerHour: number;
    maxPerDay: number;
  };
}

export interface NotificationChannel {
  id: string;
  name: string;
  type: 'email' | 'sms' | 'push' | 'webhook';
  provider: string;
  config: Record<string, any>;
  isActive: boolean;
  settings: {
    rateLimit: {
      enabled: boolean;
      maxPerSecond: number;
      maxPerMinute: number;
      maxPerHour: number;
    };
    authentication: {
      apiKey?: string;
      username?: string;
      password?: string;
      token?: string;
      user?: string;
      pass?: string;
      serverKey?: string;
    };
    retryPolicy: {
      maxRetries: number;
      retryDelay: number;
      backoffMultiplier: number;
      maxRetryDelay?: number;
    };
  };
  metadata: {
    createdBy: string;
    createdAt: Date;
    updatedBy?: string;
    updatedAt?: Date;
  };
}

export interface NotificationQueue {
  id: string;
  name: string;
  description: string;
  type: 'immediate' | 'scheduled' | 'batch';
  priority: 'low' | 'medium' | 'high' | 'urgent' | 'critical';
  maxRetries: number;
  retryDelay: number;
  processingOrder: 'fifo' | 'priority' | 'scheduled';
  isActive: boolean;
  processors: number;
  batchSize: number;
  metadata: {
    createdBy: string;
    createdAt: Date;
    updatedBy?: string;
    updatedAt?: Date;
  };
}

export interface NotificationStatistics {
  totalNotifications: number;
  notificationsByType: Record<string, number>;
  notificationsByCategory: Record<string, number>;
  notificationsByStatus: Record<string, number>;
  notificationsByPriority: Record<string, number>;
  averageDeliveryTime: number;
  successRate: number;
  failureRate: number;
  topTemplates: Array<{
    templateId: string;
    templateName: string;
    count: number;
    successRate: number;
  }>;
  topChannels: Array<{
    channelId: string;
    channelName: string;
    count: number;
    successRate: number;
  }>;
  recentNotifications: Notification[];
  queueSizes: Record<string, number>;
  processingRates: Record<string, number>;
}

export interface SendNotificationRequest {
  type: 'email' | 'sms' | 'push' | 'in_app' | 'webhook';
  category?: string;
  priority?: 'low' | 'medium' | 'high' | 'urgent' | 'critical';
  recipient: string;
  recipientType: 'user' | 'role' | 'email' | 'phone' | 'webhook';
  subject: string;
  content: string;
  template?: string;
  data?: Record<string, any>;
  scheduledAt?: Date;
  expiresAt?: Date;
  attachments?: NotificationAttachment[];
  metadata?: Record<string, any>;
}

@Injectable()
export class NotificationService implements OnModuleInit {
  private readonly logger = new Logger(NotificationService.name);
  private readonly notifications: Map<string, Notification> = new Map();
  private readonly templates: Map<string, NotificationTemplate> = new Map();
  private readonly channels: Map<string, NotificationChannel> = new Map();
  private readonly queues: Map<string, NotificationQueue> = new Map();
  private readonly activeNotifications: Map<string, Notification> = new Map();
  private readonly maxConcurrentNotifications = 50;

  constructor(
    private readonly configService: ConfigService,
    private readonly erpNextClient: ErpNextClientService,
    private readonly eventBus: EventBusService,
    private readonly cacheService: CacheService,
  ) {}

  async onModuleInit() {
    this.logger.log('Notification Service initialized');
    await this.initializeDefaultTemplates();
    await this.initializeDefaultChannels();
    await this.initializeDefaultQueues();
    this.logger.log('Notification Service ready');
  }

  private async initializeDefaultTemplates(): Promise<void> {
    const defaultTemplates: NotificationTemplate[] = [
      {
        id: 'user-welcome',
        name: 'User Welcome Email',
        description: 'Welcome email sent to new users',
        type: 'email',
        category: 'user',
        subject: 'Welcome to ERP Frutos Secos',
        content: 'Welcome {{user_name}}! Your account has been created.',
        variables: [
          { id: 'user_name', name: 'User Name', type: 'string', required: true },
          { id: 'user_email', name: 'User Email', type: 'string', required: true }
        ],
        settings: {
          priority: 'high',
          retryPolicy: { maxRetries: 3, retryDelay: 5000, backoffMultiplier: 2, maxRetryDelay: 30000 },
          expiration: { enabled: true, duration: 24, unit: 'hours' },
          tracking: { enabled: true, requireReadReceipt: false, requireDeliveryReceipt: true },
          throttling: { enabled: false, maxPerMinute: 20, maxPerHour: 200, maxPerDay: 2000 }
        },
        isActive: true,
        createdBy: 'system',
        createdAt: new Date(),
        usageCount: 0,
        metadata: { tags: { category: 'user', type: 'welcome' }, version: 1 }
      }
    ];
    defaultTemplates.forEach(template => this.templates.set(template.id, template));
    this.logger.log(`Initialized ${defaultTemplates.length} default templates`);
  }

  private async initializeDefaultChannels(): Promise<void> {
    const defaultChannels: NotificationChannel[] = [
      {
        id: 'email-smtp',
        name: 'Email SMTP',
        type: 'email',
        provider: 'smtp',
        config: { host: 'localhost', port: 587 },
        isActive: true,
        settings: {
          rateLimit: { enabled: true, maxPerSecond: 10, maxPerMinute: 100, maxPerHour: 1000 },
          authentication: { user: '', pass: '' },
          retryPolicy: { maxRetries: 3, retryDelay: 5000, backoffMultiplier: 2, maxRetryDelay: 30000 }
        },
        metadata: { createdBy: 'system', createdAt: new Date() }
      }
    ];
    defaultChannels.forEach(channel => this.channels.set(channel.id, channel));
    this.logger.log(`Initialized ${defaultChannels.length} default channels`);
  }

  private async initializeDefaultQueues(): Promise<void> {
    const defaultQueues: NotificationQueue[] = [
      {
        id: 'immediate',
        name: 'Immediate Queue',
        description: 'High priority notifications',
        type: 'immediate',
        priority: 'critical',
        maxRetries: 3,
        retryDelay: 5000,
        processingOrder: 'priority',
        isActive: true,
        processors: 5,
        batchSize: 1,
        metadata: { createdBy: 'system', createdAt: new Date() }
      }
    ];
    defaultQueues.forEach(queue => this.queues.set(queue.id, queue));
    this.logger.log(`Initialized ${defaultQueues.length} default queues`);
  }

  async sendNotification(request: SendNotificationRequest): Promise<Notification> {
    this.logger.log(`Sending ${request.type} notification to ${request.recipient}`);

    const notificationId = this.generateNotificationId();
    const notification: Notification = {
      id: notificationId,
      type: request.type,
      category: (request.category as Notification['category']) || 'system',
      priority: request.priority || 'medium',
      status: 'pending',
      recipient: request.recipient,
      recipientType: request.recipientType,
      subject: request.subject,
      content: request.content,
      template: request.template,
      data: request.data,
      metadata: {
        requestId: this.generateRequestId(),
        correlationId: this.generateCorrelationId(),
        source: 'notification-service',
        version: '1.0.0',
        tags: request.metadata || {},
        customData: {}
      },
      createdAt: new Date(),
      scheduledAt: request.scheduledAt,
      expiresAt: request.expiresAt,
      retryCount: 0,
      maxRetries: 3,
      attachments: request.attachments,
      tracking: {
        id: this.generateTrackingId(),
        notificationId: notificationId,
        events: [{
          id: this.generateEventId(),
          type: 'created',
          timestamp: new Date(),
          data: { source: 'api' }
        }],
        status: 'pending',
        lastUpdated: new Date()
      }
    };

    this.notifications.set(notificationId, notification);
    this.activeNotifications.set(notificationId, notification);

    if (!request.scheduledAt || request.scheduledAt <= new Date()) {
      await this.processNotification(notificationId);
    }

    return notification;
  }

  private async processNotification(notificationId: string): Promise<void> {
    const notification = this.notifications.get(notificationId);
    if (!notification) return;

    try {
      const channel = this.getChannelByType(notification.type);
      if (!channel) {
        throw new Error(`No channel found for type: ${notification.type}`);
      }

      let result: { success: boolean; messageId?: string; error?: string; retryable?: boolean };
      
      switch (notification.type) {
        case 'email':
          result = await this.sendEmailNotification(notification, channel);
          break;
        case 'webhook':
          result = await this.sendWebhookNotification(notification, channel);
          break;
        default:
          result = await this.sendSimulatedNotification(notification, channel);
      }

      if (result.success) {
        notification.status = 'sent';
        notification.sentAt = new Date();
        notification.tracking!.events.push({
          id: this.generateEventId(),
          type: 'sent',
          timestamp: new Date(),
          data: { channel: channel.name, messageId: result.messageId }
        });
      } else {
        notification.status = 'failed';
        notification.tracking!.events.push({
          id: this.generateEventId(),
          type: 'failed',
          timestamp: new Date(),
          data: { error: result.error }
        });
        if (result.retryable && notification.retryCount < notification.maxRetries) {
          notification.status = 'pending';
          notification.nextRetryAt = new Date(Date.now() + 5000);
        }
      }

      this.activeNotifications.delete(notificationId);
    } catch (error) {
      this.logger.error(`Error processing notification ${notificationId}:`, error);
      notification.status = 'failed';
      this.activeNotifications.delete(notificationId);
    }
  }

  private getChannelByType(type: string): NotificationChannel | undefined {
    for (const channel of this.channels.values()) {
      if (channel.type === type && channel.isActive) {
        return channel;
      }
    }
    return undefined;
  }

  private async sendEmailNotification(notification: Notification, channel: NotificationChannel): Promise<{
    success: boolean; messageId?: string; error?: string; retryable?: boolean;
  }> {
    try {
      await this.delay(2000);
      return { success: true, messageId: `email_${notification.id}_${Date.now()}`, retryable: false };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error', retryable: true };
    }
  }

  private async sendWebhookNotification(notification: Notification, channel: NotificationChannel): Promise<{
    success: boolean; messageId?: string; error?: string; retryable?: boolean;
  }> {
    try {
      await this.delay(1000);
      return { success: true, messageId: `webhook_${notification.id}_${Date.now()}`, retryable: false };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error', retryable: true };
    }
  }

  private async sendSimulatedNotification(notification: Notification, channel: NotificationChannel): Promise<{
    success: boolean; messageId?: string; error?: string; retryable?: boolean;
  }> {
    try {
      await this.delay(500);
      return { success: true, messageId: `${notification.type}_${notification.id}_${Date.now()}`, retryable: false };
    } catch (error) {
      return { success: false, error: error instanceof Error ? error.message : 'Unknown error', retryable: true };
    }
  }

  async cancelNotification(notificationId: string, userId: string): Promise<boolean> {
    const notification = this.notifications.get(notificationId);
    if (!notification) throw new Error(`Notification not found: ${notificationId}`);
    if (notification.status !== 'pending') throw new Error(`Cannot cancel notification with status: ${notification.status}`);

    notification.status = 'cancelled';
    notification.tracking!.events.push({
      id: this.generateEventId(),
      type: 'cancelled',
      timestamp: new Date(),
      data: { cancelledBy: userId }
    });

    this.activeNotifications.delete(notificationId);
    this.logger.log(`Notification cancelled: ${notificationId} by ${userId}`);
    return true;
  }

  async getNotifications(filters?: {
    status?: string; type?: string; recipient?: string; limit?: number; offset?: number;
  }): Promise<{ notifications: Notification[]; total: number }> {
    let notifications = Array.from(this.notifications.values());
    if (filters?.status) notifications = notifications.filter(n => n.status === filters.status);
    if (filters?.type) notifications = notifications.filter(n => n.type === filters.type);
    if (filters?.recipient) notifications = notifications.filter(n => n.recipient === filters.recipient);

    const total = notifications.length;
    notifications = notifications.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    if (filters?.offset !== undefined && filters?.limit !== undefined) {
      notifications = notifications.slice(filters.offset, filters.offset + filters.limit);
    }
    return { notifications, total };
  }

  async getStatistics(timeRange: 'day' | 'week' | 'month' | 'quarter' | 'year' = 'month'): Promise<NotificationStatistics> {
    const startDate = this.getStartDate(timeRange);
    const notifications = Array.from(this.notifications.values()).filter(n => n.createdAt >= startDate);

    const stats: NotificationStatistics = {
      totalNotifications: notifications.length,
      notificationsByType: {},
      notificationsByCategory: {},
      notificationsByStatus: {},
      notificationsByPriority: {},
      averageDeliveryTime: 0,
      successRate: 0,
      failureRate: 0,
      topTemplates: [],
      topChannels: [],
      recentNotifications: notifications.slice(0, 10),
      queueSizes: {},
      processingRates: {}
    };

    notifications.forEach(n => {
      stats.notificationsByType[n.type] = (stats.notificationsByType[n.type] || 0) + 1;
      stats.notificationsByCategory[n.category] = (stats.notificationsByCategory[n.category] || 0) + 1;
      stats.notificationsByStatus[n.status] = (stats.notificationsByStatus[n.status] || 0) + 1;
      stats.notificationsByPriority[n.priority] = (stats.notificationsByPriority[n.priority] || 0) + 1;
    });

    const successful = notifications.filter(n => n.status === 'sent').length;
    stats.successRate = notifications.length > 0 ? (successful / notifications.length) * 100 : 0;
    stats.failureRate = notifications.length > 0 ? ((notifications.length - successful) / notifications.length) * 100 : 0;

    return stats;
  }

  async getTemplates(): Promise<NotificationTemplate[]> {
    return Array.from(this.templates.values());
  }

  async getChannels(): Promise<NotificationChannel[]> {
    return Array.from(this.channels.values());
  }

  async getQueues(): Promise<NotificationQueue[]> {
    return Array.from(this.queues.values());
  }

  private getStartDate(timeRange: 'day' | 'week' | 'month' | 'quarter' | 'year'): Date {
    const now = new Date();
    const times = { day: 1, week: 7, month: 30, quarter: 90, year: 365 };
    return new Date(now.getTime() - times[timeRange] * 24 * 60 * 60 * 1000);
  }

  private generateNotificationId(): string { return `notif_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`; }
  private generateTrackingId(): string { return `track_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`; }
  private generateEventId(): string { return `event_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`; }
  private generateRequestId(): string { return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`; }
  private generateCorrelationId(): string { return `corr_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`; }
  private delay(ms: number): Promise<void> { return new Promise(resolve => setTimeout(resolve, ms)); }
}
