import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ErpNextClientService } from '../erpnext/erpnext-client.service';
import { EventBusService } from '../../events/event-bus.service';
import { CacheService } from './cache.service';
import { HttpClientService, RequestResponse, AuthConfig } from './http-client.service';
import { Cron, CronExpression } from '@nestjs/schedule';
import { firstValueFrom } from 'rxjs';

export interface ExternalSystem {
  id: string;
  name: string;
  type: 'erp' | 'crm' | 'ecommerce' | 'payment' | 'shipping' | 'accounting' | 'hr' | 'custom';
  provider: string;
  baseUrl: string;
  config: Record<string, any>;
  auth: {
    type: 'api_key' | 'oauth2' | 'basic' | 'token' | 'custom';
    credentials: Record<string, any>;
  };
  isActive: boolean;
  settings: {
    timeout: number;
    retryAttempts: number;
    retryDelay: number;
    rateLimitPerMinute: number;
    syncEnabled: boolean;
    syncInterval: number;
    webhooksEnabled: boolean;
  };
  metadata: {
    createdBy: string;
    createdAt: Date;
    updatedBy?: string;
    updatedAt?: Date;
  };
}

export interface IntegrationConfig {
  id: string;
  name: string;
  description: string;
  sourceSystem: string;
  targetSystem: string;
  mapping: FieldMapping[];
  transformations: DataTransformation[];
  filters: SyncFilter[];
  schedule: {
    enabled: boolean;
    type: 'realtime' | 'interval' | 'daily' | 'weekly' | 'monthly' | 'manual';
    interval?: number;
    cronExpression?: string;
    timezone?: string;
  };
  isActive: boolean;
  metadata: {
    createdBy: string;
    createdAt: Date;
    updatedBy?: string;
    updatedAt?: Date;
  };
}

export interface FieldMapping {
  sourceField: string;
  targetField: string;
  transformation?: string;
  required: boolean;
  defaultValue?: any;
}

export interface DataTransformation {
  type: 'format' | 'calculate' | 'lookup' | 'validate' | 'custom';
  sourceField: string;
  targetField: string;
  config: Record<string, any>;
}

export interface SyncFilter {
  field: string;
  operator: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'in' | 'nin' | 'contains' | 'startsWith' | 'endsWith';
  value: any;
}

export interface SyncResult {
  id: string;
  configId: string;
  status: 'running' | 'completed' | 'failed' | 'cancelled';
  progress: number;
  totalItems: number;
  processedItems: number;
  errors: number;
  startTime: Date;
  endTime?: Date;
  logs: string[];
  summary: {
    created: number;
    updated: number;
    skipped: number;
    failed: number;
  };
  metadata: {
    triggeredBy: string;
    systemInfo: Record<string, any>;
  };
}

@Injectable()
export class RealExternalIntegrationsService {
  private readonly logger = new Logger(RealExternalIntegrationsService.name);
  private readonly systems = new Map<string, ExternalSystem>();
  private readonly configs = new Map<string, IntegrationConfig>();
  private readonly syncResults = new Map<string, SyncResult>();
  private readonly rateLimiters = new Map<string, { count: number; resetTime: number }>();

  constructor(
    private readonly configService: ConfigService,
    private readonly erpNextClient: ErpNextClientService,
    private readonly eventBus: EventBusService,
    private readonly cacheService: CacheService,
    private readonly httpClient: HttpClientService,
  ) {
    this.initializeDefaultSystems();
  }

  /**
   * Initialize default external systems
   */
  private async initializeDefaultSystems(): Promise<void> {
    const defaultSystems: ExternalSystem[] = [
      {
        id: 'stripe-payments',
        name: 'Stripe Payment Gateway',
        type: 'payment',
        provider: 'stripe',
        baseUrl: 'https://api.stripe.com/v1',
        config: {
          webhookSecret: this.configService.get<string>('STRIPE_WEBHOOK_SECRET'),
          currency: 'USD',
        },
        auth: {
          type: 'api_key',
          credentials: {
            header: 'Authorization',
            apiKey: `Bearer ${this.configService.get<string>('STRIPE_SECRET_KEY')}`,
          },
        },
        isActive: true,
        settings: {
          timeout: 30000,
          retryAttempts: 3,
          retryDelay: 1000,
          rateLimitPerMinute: 100,
          syncEnabled: true,
          syncInterval: 300, // 5 minutes
          webhooksEnabled: true,
        },
        metadata: {
          createdBy: 'system',
          createdAt: new Date(),
        },
      },
      {
        id: 'sendgrid-email',
        name: 'SendGrid Email Service',
        type: 'crm',
        provider: 'sendgrid',
        baseUrl: 'https://api.sendgrid.com/v3',
        config: {
          defaultFrom: this.configService.get<string>('SENDGRID_FROM_EMAIL'),
          templates: {
            welcome: 'd-1234567890abcdef1234567890abcdef',
            reset_password: 'd-abcdef1234567890abcdef1234567890',
          },
        },
        auth: {
          type: 'api_key',
          credentials: {
            header: 'Authorization',
            apiKey: `Bearer ${this.configService.get<string>('SENDGRID_API_KEY')}`,
          },
        },
        isActive: true,
        settings: {
          timeout: 15000,
          retryAttempts: 2,
          retryDelay: 500,
          rateLimitPerMinute: 100,
          syncEnabled: true,
          syncInterval: 600, // 10 minutes
          webhooksEnabled: true,
        },
        metadata: {
          createdBy: 'system',
          createdAt: new Date(),
        },
      },
      {
        id: 'shopify-ecommerce',
        name: 'Shopify E-commerce',
        type: 'ecommerce',
        provider: 'shopify',
        baseUrl: `https://${this.configService.get<string>('SHOPIFY_STORE')}.myshopify.com/admin/api/2023-01`,
        config: {
          store: this.configService.get<string>('SHOPIFY_STORE'),
          currency: 'USD',
        },
        auth: {
          type: 'custom',
          credentials: {
            headers: {
              'X-Shopify-Access-Token': this.configService.get<string>('SHOPIFY_ACCESS_TOKEN'),
              'Content-Type': 'application/json',
            },
          },
        },
        isActive: false, // Disabled by default
        settings: {
          timeout: 20000,
          retryAttempts: 3,
          retryDelay: 1000,
          rateLimitPerMinute: 40, // Shopify API limit
          syncEnabled: true,
          syncInterval: 900, // 15 minutes
          webhooksEnabled: true,
        },
        metadata: {
          createdBy: 'system',
          createdAt: new Date(),
        },
      },
    ];

    for (const system of defaultSystems) {
      this.systems.set(system.id, system);
    }

    this.logger.log(`Initialized ${defaultSystems.length} default external systems`);
  }

  /**
   * Get all external systems
   */
  async getSystems(): Promise<ExternalSystem[]> {
    return Array.from(this.systems.values());
  }

  /**
   * Get external system by ID
   */
  async getSystem(id: string): Promise<ExternalSystem | null> {
    return this.systems.get(id) || null;
  }

  /**
   * Create or update external system
   */
  async upsertSystem(system: Omit<ExternalSystem, 'metadata'> & { metadata?: Partial<ExternalSystem['metadata']> }): Promise<ExternalSystem> {
    const existingSystem = this.systems.get(system.id);
    const now = new Date();

    const fullSystem: ExternalSystem = {
      ...system,
      metadata: {
        createdBy: existingSystem?.metadata.createdBy || system.metadata?.createdBy || 'unknown',
        createdAt: existingSystem?.metadata.createdAt || system.metadata?.createdAt || now,
        updatedBy: system.metadata?.updatedBy || 'system',
        updatedAt: now,
      },
    };

    this.systems.set(system.id, fullSystem);
    
    await this.cacheService.set(`external_system:${system.id}`, fullSystem, 3600);

    this.logger.log(`External system ${system.id} ${existingSystem ? 'updated' : 'created'}`);

    // Publish event
    await this.eventBus.publishUserEvent({
      type: existingSystem ? 'system_updated' : 'system_created',
      payload: {
        systemId: system.id,
        systemName: system.name,
        updatedBy: fullSystem.metadata.updatedBy,
        triggered_by: 'system'
      }
    });

    return fullSystem;
  }

  /**
   * Delete external system
   */
  async deleteSystem(id: string): Promise<boolean> {
    const system = this.systems.get(id);
    if (!system) {
      return false;
    }

    this.systems.delete(id);
    await this.cacheService.delete(`external_system:${id}`);

    this.logger.log(`External system ${id} deleted`);

    // Publish event
    await this.eventBus.publishUserEvent({
      type: 'system_deleted',
      payload: {
        systemId: id,
        systemName: system.name,
        triggered_by: 'system'
      }
    });

    return true;
  }

  /**
   * Test connection to external system
   */
  async testConnection(systemId: string): Promise<{ success: boolean; message: string; latency?: number }> {
    const system = this.systems.get(systemId);
    if (!system) {
      return { success: false, message: `System not found: ${systemId}` };
    }

    const startTime = Date.now();
    
    try {
      // Check rate limit
      if (!this.checkRateLimit(systemId, system.settings.rateLimitPerMinute)) {
        return { success: false, message: 'Rate limit exceeded' };
      }

      const healthEndpoint = this.getHealthEndpoint(system);
      const authConfig: AuthConfig = {
        type: system.auth.type as any,
        credentials: system.auth.credentials,
      };

      const response = await this.httpClient.get(
        healthEndpoint,
        { timeout: 10000, retries: 1 },
        authConfig,
      );

      const latency = Date.now() - startTime;

      if (response.success) {
        return { success: true, message: 'Connection successful', latency };
      } else {
        return { success: false, message: response.error?.message || 'Connection failed' };
      }
    } catch (error) {
      return { success: false, message: `Connection failed: ${(error as Error).message}` };
    }
  }

  /**
   * Sync data with external system
   */
  async syncData(configId: string, triggeredBy: string = 'system'): Promise<SyncResult> {
    const config = this.configs.get(configId);
    if (!config) {
      throw new Error(`Integration config not found: ${configId}`);
    }

    const system = this.systems.get(config.targetSystem);
    if (!system) {
      throw new Error(`Target system not found: ${config.targetSystem}`);
    }

    if (!system.isActive) {
      throw new Error(`Target system is not active: ${config.targetSystem}`);
    }

    const syncId = `sync_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const startTime = new Date();

    const syncResult: SyncResult = {
      id: syncId,
      configId,
      status: 'running',
      progress: 0,
      totalItems: 0,
      processedItems: 0,
      errors: 0,
      startTime,
      logs: [`Sync started at ${startTime.toISOString()}`],
      summary: {
        created: 0,
        updated: 0,
        skipped: 0,
        failed: 0,
      },
      metadata: {
        triggeredBy,
        systemInfo: {
          sourceSystem: config.sourceSystem,
          targetSystem: config.targetSystem,
          systemType: system.type,
        },
      },
    };

    this.syncResults.set(syncId, syncResult);

    try {
      // Get source data from ERPNext
      const sourceData = await this.getSourceData(config);
      syncResult.totalItems = sourceData.length;
      syncResult.logs.push(`Retrieved ${sourceData.length} items from source`);

      // Process each item
      for (let i = 0; i < sourceData.length; i++) {
        const item = sourceData[i];
        
        try {
          // Apply transformations
          const transformedItem = await this.transformItem(item, config);
          
          // Send to external system
          await this.sendToExternalSystem(transformedItem, system, config);
          
          syncResult.processedItems++;
          syncResult.summary.created++;
          
          if (i % 10 === 0) {
            syncResult.progress = Math.round((i / sourceData.length) * 100);
            this.syncResults.set(syncId, { ...syncResult });
          }
        } catch (error) {
          syncResult.errors++;
          syncResult.summary.failed++;
          syncResult.logs.push(`Failed to process item ${i}: ${(error as Error).message}`);
        }
      }

      syncResult.status = 'completed';
      syncResult.progress = 100;
      syncResult.endTime = new Date();
      syncResult.logs.push(`Sync completed at ${syncResult.endTime.toISOString()}`);

      this.logger.log(`Sync ${syncId} completed: ${syncResult.processedItems}/${syncResult.totalItems} items processed`);

    } catch (error) {
      syncResult.status = 'failed';
      syncResult.endTime = new Date();
      syncResult.logs.push(`Sync failed: ${(error as Error).message}`);
      
      this.logger.error(`Sync ${syncId} failed:`, error);
    }

    this.syncResults.set(syncId, syncResult);
    await this.cacheService.set(`sync_result:${syncId}`, syncResult, 86400); // 24 hours

    // Publish completion event
    await this.eventBus.publishUserEvent({
      type: 'sync_completed',
      payload: {
        syncId,
        configId,
        status: syncResult.status,
        summary: syncResult.summary,
        triggered_by: triggeredBy
      }
    });

    return syncResult;
  }

  /**
   * Get sync result
   */
  async getSyncResult(syncId: string): Promise<SyncResult | null> {
    // Try cache first
    const cached = await this.cacheService.get(`sync_result:${syncId}`);
    if (cached) {
      return cached;
    }

    // Fallback to memory
    return this.syncResults.get(syncId) || null;
  }

  /**
   * Get sync history
   */
  async getSyncHistory(configId?: string, limit: number = 50): Promise<SyncResult[]> {
    const allResults = Array.from(this.syncResults.values());
    
    let filtered = configId 
      ? allResults.filter(result => result.configId === configId)
      : allResults;

    // Sort by start time descending
    filtered.sort((a, b) => b.startTime.getTime() - a.startTime.getTime());

    return filtered.slice(0, limit);
  }

  /**
   * Cancel running sync
   */
  async cancelSync(syncId: string): Promise<boolean> {
    const syncResult = this.syncResults.get(syncId);
    if (!syncResult || syncResult.status !== 'running') {
      return false;
    }

    syncResult.status = 'cancelled';
    syncResult.endTime = new Date();
    syncResult.logs.push(`Sync cancelled at ${syncResult.endTime.toISOString()}`);

    this.syncResults.set(syncId, syncResult);

    this.logger.log(`Sync ${syncId} cancelled`);

    return true;
  }

  /**
   * Get health endpoint for system
   */
  private getHealthEndpoint(system: ExternalSystem): string {
    const healthEndpoints: Record<string, string> = {
      stripe: '/account',
      sendgrid: '/user/account',
      shopify: '/shop.json',
    };

    const endpoint = healthEndpoints[system.provider] || '/health';
    return `${system.baseUrl}${endpoint}`;
  }

  /**
   * Check rate limit
   */
  private checkRateLimit(systemId: string, limitPerMinute: number): boolean {
    const now = Date.now();
    const limiter = this.rateLimiters.get(systemId);

    if (!limiter || now >= limiter.resetTime) {
      // Reset or create limiter
      this.rateLimiters.set(systemId, {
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
   * Get source data from ERPNext
   */
  private async getSourceData(config: IntegrationConfig): Promise<any[]> {
    // Implementation depends on source system type
    // For now, simulate getting users from ERPNext
    try {
      const response = await this.erpNextClient.get('User', {
        fields: ['name', 'email', 'first_name', 'last_name', 'enabled'],
        filters: config.filters.map(filter => ({
          [filter.field]: [filter.operator, filter.value],
        })),
      });
      
      return response.data || [];
    } catch (error) {
      this.logger.error('Failed to get source data from ERPNext:', error);
      throw error;
    }
  }

  /**
   * Transform item according to mapping and transformations
   */
  private async transformItem(item: any, config: IntegrationConfig): Promise<any> {
    let transformed = { ...item };

    // Apply field mappings
    for (const mapping of config.mapping) {
      const sourceValue = this.getNestedValue(transformed, mapping.sourceField);
      
      if (sourceValue !== undefined && sourceValue !== null) {
        this.setNestedValue(transformed, mapping.targetField, sourceValue);
      } else if (mapping.defaultValue !== undefined) {
        this.setNestedValue(transformed, mapping.targetField, mapping.defaultValue);
      } else if (mapping.required) {
        throw new Error(`Required field ${mapping.sourceField} is missing`);
      }
    }

    // Apply transformations
    for (const transformation of config.transformations) {
      transformed = await this.applyTransformation(transformed, transformation);
    }

    return transformed;
  }

  /**
   * Apply data transformation
   */
  private async applyTransformation(item: any, transformation: DataTransformation): Promise<any> {
    const sourceValue = this.getNestedValue(item, transformation.sourceField);
    let transformedValue = sourceValue;

    switch (transformation.type) {
      case 'format':
        transformedValue = this.formatValue(sourceValue, transformation.config);
        break;
      case 'calculate':
        transformedValue = this.calculateValue(sourceValue, transformation.config);
        break;
      case 'lookup':
        transformedValue = await this.lookupValue(sourceValue, transformation.config);
        break;
      case 'validate':
        transformedValue = this.validateValue(sourceValue, transformation.config);
        break;
      case 'custom':
        transformedValue = await this.customTransformation(sourceValue, transformation.config);
        break;
    }

    const result = { ...item };
    this.setNestedValue(result, transformation.targetField, transformedValue);
    return result;
  }

  /**
   * Send data to external system
   */
  private async sendToExternalSystem(data: any, system: ExternalSystem, config: IntegrationConfig): Promise<void> {
    const authConfig: AuthConfig = {
      type: system.auth.type as any,
      credentials: system.auth.credentials,
    };

    // Determine endpoint and method based on system type
    const { endpoint, method } = this.getSystemEndpoint(system, data);

    const response = await this.httpClient.post(
      `${system.baseUrl}${endpoint}`,
      data,
      {
        timeout: system.settings.timeout,
        retries: system.settings.retryAttempts,
        retryDelay: system.settings.retryDelay,
      },
      authConfig,
    );

    if (!response.success) {
      throw new Error(`Failed to send data to ${system.name}: ${response.error?.message}`);
    }
  }

  /**
   * Get system endpoint and method
   */
  private getSystemEndpoint(system: ExternalSystem, data: any): { endpoint: string; method: string } {
    switch (system.provider) {
      case 'stripe':
        return { endpoint: '/customers', method: 'POST' };
      case 'sendgrid':
        return { endpoint: '/marketing/contacts', method: 'PUT' };
      case 'shopify':
        return { endpoint: '/customers.json', method: 'POST' };
      default:
        return { endpoint: '/api/data', method: 'POST' };
    }
  }

  /**
   * Helper methods for data manipulation
   */
  private getNestedValue(obj: any, path: string): any {
    return path.split('.').reduce((current, key) => current?.[key], obj);
  }

  private setNestedValue(obj: any, path: string, value: any): void {
    const keys = path.split('.');
    const lastKey = keys.pop();
    const target = keys.reduce((current, key) => {
      if (!current[key]) current[key] = {};
      return current[key];
    }, obj);
    target[lastKey] = value;
  }

  private formatValue(value: any, config: Record<string, any>): any {
    // Simple formatting examples
    switch (config.format) {
      case 'uppercase':
        return String(value).toUpperCase();
      case 'lowercase':
        return String(value).toLowerCase();
      case 'date':
        return new Date(value).toISOString();
      case 'currency':
        return parseFloat(value).toFixed(2);
      default:
        return value;
    }
  }

  private calculateValue(value: any, config: Record<string, any>): any {
    // Simple calculations
    switch (config.operation) {
      case 'add':
        return value + config.operand;
      case 'multiply':
        return value * config.operand;
      case 'percentage':
        return (value * config.operand) / 100;
      default:
        return value;
    }
  }

  private async lookupValue(value: any, config: Record<string, any>): Promise<any> {
    // Simple lookup - in real implementation, this could query a database or API
    const lookupTable = config.table || {};
    return lookupTable[value] || value;
  }

  private validateValue(value: any, config: Record<string, any>): any {
    // Simple validation
    switch (config.type) {
      case 'email':
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(value)) {
          throw new Error(`Invalid email format: ${value}`);
        }
        return value;
      case 'phone':
        const phoneRegex = /^\+?[\d\s\-\(\)]+$/;
        if (!phoneRegex.test(value)) {
          throw new Error(`Invalid phone format: ${value}`);
        }
        return value;
      default:
        return value;
    }
  }

  private async customTransformation(value: any, config: Record<string, any>): Promise<any> {
    // Custom transformation logic
    // In real implementation, this could call a custom function or service
    return value;
  }

  /**
   * Scheduled sync for active integrations
   */
  @Cron(CronExpression.EVERY_5_MINUTES)
  async handleScheduledSyncs(): Promise<void> {
    const activeConfigs = Array.from(this.configs.values())
      .filter(config => config.isActive && config.schedule.enabled);

    for (const config of activeConfigs) {
      if (config.schedule.type === 'interval') {
        // Check if it's time to sync based on interval
        const lastSync = await this.getLastSyncTime(config.id);
        const now = new Date();
        const nextSync = new Date(lastSync.getTime() + (config.schedule.interval! * 1000));

        if (now >= nextSync) {
          try {
            await this.syncData(config.id, 'scheduler');
          } catch (error) {
            this.logger.error(`Scheduled sync failed for config ${config.id}:`, error);
          }
        }
      }
    }
  }

  /**
   * Get last sync time for config
   */
  private async getLastSyncTime(configId: string): Promise<Date> {
    const history = await this.getSyncHistory(configId, 1);
    return history.length > 0 ? history[0].startTime : new Date(0);
  }

  /**
   * Cleanup old sync results
   */
  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async cleanupOldSyncResults(): Promise<void> {
    const cutoffTime = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000); // 7 days ago
    
    for (const [syncId, result] of this.syncResults.entries()) {
      if (result.startTime < cutoffTime) {
        this.syncResults.delete(syncId);
        await this.cacheService.delete(`sync_result:${syncId}`);
      }
    }

    this.logger.log('Cleaned up old sync results');
  }
}
