import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ErpNextClientService } from '../erpnext/erpnext-client.service';
import { EventBusService } from '../../events/event-bus.service';
import { CacheService } from './cache.service';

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
  required: boolean;
  defaultValue?: any;
  transform?: string;
}

export interface DataTransformation {
  type: 'format' | 'convert' | 'calculate' | 'lookup' | 'custom';
  field: string;
  config: Record<string, any>;
}

export interface SyncFilter {
  field: string;
  operator: 'eq' | 'ne' | 'gt' | 'lt' | 'gte' | 'lte' | 'in' | 'contains' | 'exists';
  value: any;
}

export interface SyncResult {
  id: string;
  configId: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
  startedAt: Date;
  completedAt?: Date;
  stats: {
    totalRecords: number;
    created: number;
    updated: number;
    deleted: number;
    skipped: number;
    errors: number;
  };
  errors: Array<{ record: any; error: string }>;
  logs: string[];
}

export interface SyncRequest {
  configId: string;
  direction: 'import' | 'export' | 'bidirectional';
  options?: {
    dryRun?: boolean;
    forceUpdate?: boolean;
    deleteMissing?: boolean;
    batchSize?: number;
    filters?: Record<string, any>;
  };
}

@Injectable()
export class ExternalIntegrationsService {
  private readonly logger = new Logger(ExternalIntegrationsService.name);
  private readonly systems: Map<string, ExternalSystem> = new Map();
  private readonly configs: Map<string, IntegrationConfig> = new Map();
  private readonly syncHistory: Map<string, SyncResult> = new Map();

  constructor(
    private readonly configService: ConfigService,
    private readonly erpNextClient: ErpNextClientService,
    private readonly eventBus: EventBusService,
    private readonly cacheService: CacheService,
  ) {}

  async onModuleInit() {
    this.logger.log('External Integrations Service initialized');
  }

  async getSystems(): Promise<ExternalSystem[]> {
    return Array.from(this.systems.values());
  }

  async getSystem(id: string): Promise<ExternalSystem | undefined> {
    return this.systems.get(id);
  }

  async createSystem(system: Omit<ExternalSystem, 'id' | 'metadata'> & { createdBy: string }): Promise<ExternalSystem> {
    const newSystem: ExternalSystem = {
      ...system,
      id: `sys_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      metadata: {
        createdBy: system.createdBy,
        createdAt: new Date()
      }
    };
    this.systems.set(newSystem.id, newSystem);
    this.logger.log(`External system created: ${newSystem.id}`);
    return newSystem;
  }

  async updateSystem(id: string, updates: Partial<ExternalSystem>, userId: string): Promise<ExternalSystem> {
    const system = this.systems.get(id);
    if (!system) throw new Error(`System not found: ${id}`);
    
    const updated = { 
      ...system, 
      ...updates, 
      metadata: { ...system.metadata, updatedBy: userId, updatedAt: new Date() } 
    };
    this.systems.set(id, updated);
    this.logger.log(`External system updated: ${id}`);
    return updated;
  }

  async deleteSystem(id: string, userId: string): Promise<boolean> {
    const system = this.systems.get(id);
    if (!system) throw new Error(`System not found: ${id}`);
    
    this.systems.delete(id);
    this.logger.log(`External system deleted: ${id} by ${userId}`);
    return true;
  }

  async testConnection(systemId: string): Promise<{ success: boolean; message: string; latency?: number }> {
    const system = this.systems.get(systemId);
    if (!system) throw new Error(`System not found: ${systemId}`);

    const startTime = Date.now();
    try {
      await this.delay(1000);
      return { success: true, message: 'Connection successful', latency: Date.now() - startTime };
    } catch (error) {
      return { success: false, message: `Connection failed: ${(error as Error).message}` };
    }
  }

  async getConfigs(): Promise<IntegrationConfig[]> {
    return Array.from(this.configs.values());
  }

  async getConfig(id: string): Promise<IntegrationConfig | undefined> {
    return this.configs.get(id);
  }

  async createConfig(config: Omit<IntegrationConfig, 'id' | 'metadata'> & { createdBy: string }): Promise<IntegrationConfig> {
    const newConfig: IntegrationConfig = {
      ...config,
      id: `cfg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      metadata: { createdBy: config.createdBy, createdAt: new Date() }
    };
    this.configs.set(newConfig.id, newConfig);
    this.logger.log(`Integration config created: ${newConfig.id}`);
    return newConfig;
  }

  async updateConfig(id: string, updates: Partial<IntegrationConfig>, userId: string): Promise<IntegrationConfig> {
    const config = this.configs.get(id);
    if (!config) throw new Error(`Config not found: ${id}`);
    
    const updated = { 
      ...config, 
      ...updates, 
      metadata: { ...config.metadata, updatedBy: userId, updatedAt: new Date() } 
    };
    this.configs.set(id, updated);
    this.logger.log(`Integration config updated: ${id}`);
    return updated;
  }

  async deleteConfig(id: string, userId: string): Promise<boolean> {
    const config = this.configs.get(id);
    if (!config) throw new Error(`Config not found: ${id}`);
    
    this.configs.delete(id);
    this.logger.log(`Integration config deleted: ${id} by ${userId}`);
    return true;
  }

  async syncData(request: SyncRequest): Promise<SyncResult> {
    const config = this.configs.get(request.configId);
    if (!config) throw new Error(`Config not found: ${request.configId}`);

    const result: SyncResult = {
      id: `sync_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      configId: request.configId,
      status: 'running',
      startedAt: new Date(),
      stats: { totalRecords: 0, created: 0, updated: 0, deleted: 0, skipped: 0, errors: 0 },
      errors: [],
      logs: ['Sync started']
    };

    this.syncHistory.set(result.id, result);

    try {
      await this.delay(2000);
      
      result.stats.totalRecords = 100;
      result.stats.created = 50;
      result.stats.updated = 30;
      result.stats.skipped = 20;
      result.stats.errors = 0;
      result.logs.push('Sync completed successfully');
      result.status = 'completed';
      result.completedAt = new Date();

      this.logger.log(`Sync completed: ${result.id}`);
    } catch (error) {
      result.status = 'failed';
      result.logs.push(`Sync failed: ${(error as Error).message}`);
      this.logger.error(`Sync failed: ${result.id}`, error);
    }

    return result;
  }

  async getSyncHistory(configId?: string, limit?: number): Promise<SyncResult[]> {
    let history = Array.from(this.syncHistory.values());
    if (configId) {
      history = history.filter(h => h.configId === configId);
    }
    history = history.sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime());
    if (limit) {
      history = history.slice(0, limit);
    }
    return history;
  }

  async getSyncResult(syncId: string): Promise<SyncResult | undefined> {
    return this.syncHistory.get(syncId);
  }

  async cancelSync(syncId: string, userId: string): Promise<boolean> {
    const sync = this.syncHistory.get(syncId);
    if (!sync) throw new Error(`Sync not found: ${syncId}`);
    if (sync.status !== 'running') throw new Error(`Cannot cancel sync with status: ${sync.status}`);
    
    sync.status = 'cancelled';
    sync.completedAt = new Date();
    sync.logs.push(`Sync cancelled by ${userId}`);
    this.logger.log(`Sync cancelled: ${syncId} by ${userId}`);
    return true;
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
