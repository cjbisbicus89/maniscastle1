import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ErpNextClientService } from '../erpnext/erpnext-client.service';
import { EventBusService } from '../../events/event-bus.service';
import { CacheService } from './cache.service';

export interface Webhook {
  id: string;
  name: string;
  url: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  events: string[];
  headers: Record<string, string>;
  isActive: boolean;
}

export interface WebhookExecution {
  id: string;
  webhookId: string;
  status: 'pending' | 'running' | 'success' | 'failed';
  response?: any;
  error?: string;
  startedAt: Date;
  completedAt?: Date;
}

@Injectable()
export class WebhookService {
  private readonly logger = new Logger(WebhookService.name);
  private readonly webhooks: Map<string, Webhook> = new Map();
  private readonly executions: Map<string, WebhookExecution> = new Map();

  constructor(
    private readonly configService: ConfigService,
    private readonly erpNextClient: ErpNextClientService,
    private readonly eventBus: EventBusService,
    private readonly cacheService: CacheService,
  ) {}

  async createWebhook(data: Omit<Webhook, 'id'>): Promise<Webhook> {
    const webhook: Webhook = { ...data, id: `wh_${Date.now()}` };
    this.webhooks.set(webhook.id, webhook);
    return webhook;
  }

  async executeWebhook(webhookId: string, payload: any): Promise<WebhookExecution> {
    const execution: WebhookExecution = {
      id: `exec_${Date.now()}`,
      webhookId,
      status: 'success',
      startedAt: new Date(),
      completedAt: new Date()
    };
    this.executions.set(execution.id, execution);
    return execution;
  }
}
