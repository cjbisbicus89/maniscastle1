import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { HttpClientService, RequestResponse, AuthConfig } from './http-client.service';
import { EventBusService } from '../../events/event-bus.service';
import { CacheService } from './cache.service';
import { CryptoService } from './crypto.service';
import { Cron, CronExpression } from '@nestjs/schedule';

export interface Webhook {
  id: string;
  name: string;
  description: string;
  url: string;
  events: string[];
  isActive: boolean;
  config: {
    timeout: number;
    retryAttempts: number;
    retryDelay: number;
    rateLimitPerMinute: number;
    secret?: string;
    signatureHeader?: string;
    customHeaders?: Record<string, string>;
    payloadTemplate?: string;
  };
  auth?: {
    type: 'api_key' | 'oauth2' | 'basic' | 'bearer' | 'custom';
    credentials: Record<string, any>;
  };
  metadata: {
    createdBy: string;
    createdAt: Date;
    updatedBy?: string;
    updatedAt?: Date;
  };
}

export interface WebhookEvent {
  id: string;
  webhookId: string;
  eventType: string;
  payload: any;
  attempts: number;
  status: 'pending' | 'delivered' | 'failed' | 'cancelled';
  response?: {
    statusCode: number;
    statusText: string;
    headers: Record<string, string>;
    body: string;
  };
  error?: {
    message: string;
    code?: string;
    details?: any;
  };
  scheduledAt: Date;
  deliveredAt?: Date;
  nextRetryAt?: Date;
  metadata: {
    duration: number;
    ip?: string;
    userAgent?: string;
  };
}

export interface WebhookStats {
  webhookId: string;
  totalEvents: number;
  successfulEvents: number;
  failedEvents: number;
  pendingEvents: number;
  averageResponseTime: number;
  lastDeliveryAt?: Date;
  successRate: number;
}

@Injectable()
export class WebhookService {
  private readonly logger = new Logger(WebhookService.name);
  private readonly webhooks = new Map<string, Webhook>();
  private readonly webhookEvents = new Map<string, WebhookEvent>();
  private readonly rateLimiters = new Map<string, { count: number; resetTime: number }>();

  constructor(
    private readonly configService: ConfigService,
    private readonly httpClient: HttpClientService,
    private readonly eventBus: EventBusService,
    private readonly cacheService: CacheService,
    private readonly cryptoService: CryptoService,
  ) {
    this.initializeDefaultWebhooks();
  }

  /**
   * Initialize default webhooks
   */
  private async initializeDefaultWebhooks(): Promise<void> {
    const defaultWebhooks: Webhook[] = [
      {
        id: 'user-events-webhook',
        name: 'User Events Webhook',
        description: 'Sends user-related events to external system',
        url: this.configService.get<string>('USER_EVENTS_WEBHOOK_URL', 'https://api.example.com/webhooks/users'),
        events: ['user_created', 'user_updated', 'user_deleted', 'user_login', 'user_logout'],
        isActive: true,
        config: {
          timeout: 15000,
          retryAttempts: 3,
          retryDelay: 2000,
          rateLimitPerMinute: 60,
          secret: this.configService.get<string>('USER_EVENTS_WEBHOOK_SECRET'),
          signatureHeader: 'X-Signature',
          customHeaders: {
            'Content-Type': 'application/json',
            'User-Agent': 'ERP-Frutos-Secos-Webhook/1.0.0',
          },
        },
        metadata: {
          createdBy: 'system',
          createdAt: new Date(),
        },
      },
      {
        id: 'audit-events-webhook',
        name: 'Audit Events Webhook',
        description: 'Sends audit events to compliance system',
        url: this.configService.get<string>('AUDIT_EVENTS_WEBHOOK_URL', 'https://compliance.example.com/webhooks/audit'),
        events: ['user_created', 'user_deleted', 'role_assigned', 'permission_changed', 'login_failed'],
        isActive: true,
        config: {
          timeout: 10000,
          retryAttempts: 5,
          retryDelay: 5000,
          rateLimitPerMinute: 30,
          secret: this.configService.get<string>('AUDIT_EVENTS_WEBHOOK_SECRET'),
          signatureHeader: 'X-Audit-Signature',
          customHeaders: {
            'Content-Type': 'application/json',
            'X-Source': 'erp-frutos-secos',
          },
        },
        metadata: {
          createdBy: 'system',
          createdAt: new Date(),
        },
      },
    ];

    for (const webhook of defaultWebhooks) {
      this.webhooks.set(webhook.id, webhook);
    }

    this.logger.log(`Initialized ${defaultWebhooks.length} default webhooks`);
  }

  /**
   * Get all webhooks
   */
  async getWebhooks(): Promise<Webhook[]> {
    return Array.from(this.webhooks.values());
  }

  /**
   * Get webhook by ID
   */
  async getWebhook(id: string): Promise<Webhook | null> {
    return this.webhooks.get(id) || null;
  }

  /**
   * Create or update webhook
   */
  async upsertWebhook(webhook: Omit<Webhook, 'metadata'> & { metadata?: Partial<Webhook['metadata']> }): Promise<Webhook> {
    const existingWebhook = this.webhooks.get(webhook.id);
    const now = new Date();

    const fullWebhook: Webhook = {
      ...webhook,
      metadata: {
        createdBy: existingWebhook?.metadata.createdBy || webhook.metadata?.createdBy || 'unknown',
        createdAt: existingWebhook?.metadata.createdAt || webhook.metadata?.createdAt || now,
        updatedBy: webhook.metadata?.updatedBy || 'system',
        updatedAt: now,
      },
    };

    // Validate webhook URL
    if (!this.isValidUrl(fullWebhook.url)) {
      throw new Error(`Invalid webhook URL: ${fullWebhook.url}`);
    }

    this.webhooks.set(webhook.id, fullWebhook);
    await this.cacheService.set(`webhook:${webhook.id}`, fullWebhook, 3600);

    this.logger.log(`Webhook ${webhook.id} ${existingWebhook ? 'updated' : 'created'}`);

    return fullWebhook;
  }

  /**
   * Delete webhook
   */
  async deleteWebhook(id: string): Promise<boolean> {
    const webhook = this.webhooks.get(id);
    if (!webhook) {
      return false;
    }

    this.webhooks.delete(id);
    await this.cacheService.delete(`webhook:${id}`);

    this.logger.log(`Webhook ${id} deleted`);
    return true;
  }

  /**
   * Trigger webhook event
   */
  async triggerWebhook(eventType: string, payload: any, options?: { immediate?: boolean }): Promise<void> {
    const activeWebhooks = Array.from(this.webhooks.values())
      .filter(webhook => webhook.isActive && webhook.events.includes(eventType));

    for (const webhook of activeWebhooks) {
      // Check rate limit
      if (!this.checkRateLimit(webhook.id, webhook.config.rateLimitPerMinute)) {
        this.logger.warn(`Rate limit exceeded for webhook ${webhook.id}`);
        continue;
      }

      const eventId = `webhook_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const scheduledAt = options?.immediate ? new Date() : new Date();

      const webhookEvent: WebhookEvent = {
        id: eventId,
        webhookId: webhook.id,
        eventType,
        payload,
        attempts: 0,
        status: 'pending',
        scheduledAt,
        metadata: {
          duration: 0,
        },
      };

      this.webhookEvents.set(eventId, webhookEvent);
      await this.cacheService.set(`webhook_event:${eventId}`, webhookEvent, 86400);

      if (options?.immediate) {
        await this.processWebhookEvent(eventId);
      }
    }
  }

  /**
   * Process webhook event
   */
  async processWebhookEvent(eventId: string): Promise<void> {
    const event = this.webhookEvents.get(eventId);
    if (!event || event.status !== 'pending') {
      return;
    }

    const webhook = this.webhooks.get(event.webhookId);
    if (!webhook || !webhook.isActive) {
      event.status = 'cancelled';
      event.error = { message: 'Webhook not found or inactive' };
      this.webhookEvents.set(eventId, event);
      return;
    }

    const startTime = Date.now();
    event.attempts++;

    try {
      // Prepare payload
      const payload = this.preparePayload(event.payload, webhook);
      
      // Prepare headers
      const headers = {
        ...webhook.config.customHeaders,
        'X-Event-Type': event.eventType,
        'X-Event-ID': event.id,
        'X-Attempt-Count': event.attempts.toString(),
      };

      // Add signature if secret is configured
      if (webhook.config.secret) {
        const signature = this.generateSignature(payload, webhook.config.secret);
        headers[webhook.config.signatureHeader || 'X-Signature'] = signature;
      }

      // Prepare auth config
      const authConfig = webhook.auth ? {
        type: webhook.auth.type as any,
        credentials: webhook.auth.credentials,
      } : undefined;

      // Send webhook
      const response = await this.httpClient.post(
        webhook.url,
        payload,
        {
          timeout: webhook.config.timeout,
          retries: 0, // We handle retries manually
          headers,
        },
        authConfig,
      );

      // Update event with success
      event.status = 'delivered';
      event.deliveredAt = new Date();
      event.response = {
        statusCode: response.metadata?.status || 200,
        statusText: response.metadata?.statusText || 'OK',
        headers: response.metadata?.headers || {},
        body: JSON.stringify(response.data),
      };
      event.metadata.duration = Date.now() - startTime;

      this.logger.log(`Webhook event ${eventId} delivered successfully to ${webhook.url}`);

    } catch (error) {
      event.error = {
        message: (error as Error).message,
        code: 'DELIVERY_FAILED',
        details: error,
      };
      event.metadata.duration = Date.now() - startTime;

      // Check if we should retry
      if (event.attempts < webhook.config.retryAttempts) {
        event.status = 'pending';
        event.nextRetryAt = new Date(Date.now() + webhook.config.retryDelay);
        this.logger.warn(`Webhook event ${eventId} failed, scheduling retry ${event.attempts}/${webhook.config.retryAttempts}`);
      } else {
        event.status = 'failed';
        this.logger.error(`Webhook event ${eventId} failed after ${event.attempts} attempts:`, error);
      }
    }

    this.webhookEvents.set(eventId, event);
    await this.cacheService.set(`webhook_event:${eventId}`, event, 86400);

    // Publish webhook delivery event
    await this.eventBus.publishUserEvent({
      type: 'webhook_delivered',
      payload: {
        eventId,
        webhookId: webhook.id,
        eventType: event.eventType,
        status: event.status,
        attempts: event.attempts,
        triggered_by: 'system'
      },
    });
  }

  /**
   * Get webhook event
   */
  async getWebhookEvent(eventId: string): Promise<WebhookEvent | null> {
    const cached = await this.cacheService.get(`webhook_event:${eventId}`);
    if (cached) {
      return cached;
    }
    return this.webhookEvents.get(eventId) || null;
  }

  /**
   * Get webhook events
   */
  async getWebhookEvents(webhookId?: string, status?: string, limit: number = 50): Promise<WebhookEvent[]> {
    let events = Array.from(this.webhookEvents.values());

    if (webhookId) {
      events = events.filter(event => event.webhookId === webhookId);
    }

    if (status) {
      events = events.filter(event => event.status === status);
    }

    // Sort by scheduled date descending
    events.sort((a, b) => b.scheduledAt.getTime() - a.scheduledAt.getTime());

    return events.slice(0, limit);
  }

  /**
   * Get webhook statistics
   */
  async getWebhookStats(webhookId?: string): Promise<WebhookStats[]> {
    const webhooks = webhookId 
      ? [this.webhooks.get(webhookId)].filter(Boolean) as Webhook[]
      : Array.from(this.webhooks.values());

    const stats: WebhookStats[] = [];

    for (const webhook of webhooks) {
      const events = Array.from(this.webhookEvents.values())
        .filter(event => event.webhookId === webhook.id);

      const totalEvents = events.length;
      const successfulEvents = events.filter(e => e.status === 'delivered').length;
      const failedEvents = events.filter(e => e.status === 'failed').length;
      const pendingEvents = events.filter(e => e.status === 'pending').length;

      const deliveredEvents = events.filter(e => e.status === 'delivered');
      const averageResponseTime = deliveredEvents.length > 0
        ? deliveredEvents.reduce((sum, e) => sum + e.metadata.duration, 0) / deliveredEvents.length
        : 0;

      const lastDelivery = deliveredEvents.length > 0
        ? deliveredEvents.sort((a, b) => b.deliveredAt!.getTime() - a.deliveredAt!.getTime())[0]?.deliveredAt
        : undefined;

      const successRate = totalEvents > 0 ? (successfulEvents / totalEvents) * 100 : 0;

      stats.push({
        webhookId: webhook.id,
        totalEvents,
        successfulEvents,
        failedEvents,
        pendingEvents,
        averageResponseTime,
        lastDeliveryAt: lastDelivery,
        successRate,
      });
    }

    return stats;
  }

  /**
   * Retry failed webhook events
   */
  @Cron(CronExpression.EVERY_MINUTE)
  async retryFailedWebhooks(): Promise<void> {
    const now = new Date();
    const pendingEvents = Array.from(this.webhookEvents.values())
      .filter(event => 
        event.status === 'pending' && 
        event.nextRetryAt && 
        event.nextRetryAt <= now
      );

    for (const event of pendingEvents) {
      try {
        await this.processWebhookEvent(event.id);
      } catch (error) {
        this.logger.error(`Failed to retry webhook event ${event.id}:`, error);
      }
    }
  }

  /**
   * Cleanup old webhook events
   */
  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async cleanupOldWebhookEvents(): Promise<void> {
    const cutoffTime = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000); // 7 days ago

    for (const [eventId, event] of this.webhookEvents.entries()) {
      if (event.scheduledAt < cutoffTime) {
        this.webhookEvents.delete(eventId);
        await this.cacheService.delete(`webhook_event:${eventId}`);
      }
    }

    this.logger.log('Cleaned up old webhook events');
  }

  /**
   * Test webhook
   */
  async testWebhook(webhookId: string): Promise<RequestResponse> {
    const webhook = this.webhooks.get(webhookId);
    if (!webhook) {
      return {
        success: false,
        error: { message: `Webhook not found: ${webhookId}` },
      };
    }

    const testPayload = {
      test: true,
      timestamp: new Date().toISOString(),
      eventId: `test_${Date.now()}`,
    };

    try {
      const headers = {
        ...webhook.config.customHeaders,
        'X-Event-Type': 'test',
        'X-Test-Event': 'true',
      };

      if (webhook.config.secret) {
        const signature = this.generateSignature(testPayload, webhook.config.secret);
        headers[webhook.config.signatureHeader || 'X-Signature'] = signature;
      }

      const authConfig = webhook.auth ? {
        type: webhook.auth.type as any,
        credentials: webhook.auth.credentials,
      } : undefined;

      const response = await this.httpClient.post(
        webhook.url,
        testPayload,
        {
          timeout: 10000,
          retries: 1,
          headers,
        },
        authConfig,
      );

      return {
        success: true,
        data: {
          message: 'Webhook test successful',
          response: response.data,
        },
        metadata: response.metadata,
      };

    } catch (error) {
      return {
        success: false,
        error: {
          message: 'Webhook test failed',
          details: error,
        },
      };
    }
  }

  /**
   * Prepare payload for webhook
   */
  private preparePayload(payload: any, webhook: Webhook): any {
    if (webhook.config.payloadTemplate) {
      // Simple template replacement - in real implementation, use a proper template engine
      let template = webhook.config.payloadTemplate;
      
      // Replace common placeholders
      template = template.replace('{{event}}', JSON.stringify(payload));
      template = template.replace('{{timestamp}}', new Date().toISOString());
      template = template.replace('{{webhookId}}', webhook.id);
      
      try {
        return JSON.parse(template);
      } catch (error) {
        this.logger.warn(`Failed to parse webhook template, using original payload:`, error);
        return payload;
      }
    }

    return {
      event: payload,
      timestamp: new Date().toISOString(),
      webhookId: webhook.id,
    };
  }

  /**
   * Generate signature for webhook
   */
  private generateSignature(payload: any, secret: string): string {
    const payloadString = JSON.stringify(payload);
    return this.cryptoService.createHmac('sha256', secret, payloadString);
  }

  /**
   * Check rate limit
   */
  private checkRateLimit(webhookId: string, limitPerMinute: number): boolean {
    const now = Date.now();
    const limiter = this.rateLimiters.get(webhookId);

    if (!limiter || now >= limiter.resetTime) {
      // Reset or create limiter
      this.rateLimiters.set(webhookId, {
        count: 1,
        resetTime: now + 60000, // 1 minute from now
      });
      return true;
    }

    if (limiter.count >= limitPerMinute) {
      return false;
    }

    limiter.count++;
    return true;
  }

  /**
   * Validate URL
   */
  private isValidUrl(url: string): boolean {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }
}
