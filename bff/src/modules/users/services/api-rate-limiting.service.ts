import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ErpNextClientService } from '../erpnext/erpnext-client.service';
import { EventBusService } from '../../events/event-bus.service';
import { CacheService } from './cache.service';

/**
 * API Rate Limiting Service - Sprint 4 Implementation
 * Backend Specialist Implementation
 * 
 * Servicio avanzado de rate limiting y throttling
 * Control de acceso con políticas flexibles y escalabilidad
 */

export interface RateLimitRule {
  id: string;
  name: string;
  description: string;
  type: 'global' | 'user' | 'ip' | 'endpoint' | 'role' | 'custom';
  scope: 'all' | 'api' | 'admin' | 'public' | 'internal';
  identifier?: string; // user ID, IP address, endpoint, etc.
  limits: RateLimit;
  window: RateLimitWindow;
  strategy: RateLimitStrategy;
  penalties: RateLimitPenalty;
  isActive: boolean;
  priority: number;
  metadata: {
    createdBy: string;
    createdAt: Date;
    updatedBy?: string;
    updatedAt?: Date;
    version: number;
    tags: Record<string, string>;
  };
}

export interface RateLimit {
  requests: number;
  duration: number; // en segundos
  burst?: number; // límite de ráfaga
  concurrent?: number; // límite concurrente
}

export interface RateLimitWindow {
  type: 'fixed' | 'sliding' | 'rolling';
  size: number; // en segundos
  subdivisions?: number; // subdivisiones para ventana deslizante
}

export interface RateLimitStrategy {
  algorithm: 'token_bucket' | 'sliding_window' | 'fixed_window' | 'leaky_bucket' | 'distributed';
  parameters: {
    // Token bucket
    refillRate?: number;
    bucketSize?: number;
    
    // Sliding window
    windowSize?: number;
    maxRequests?: number;
    
    // Fixed window
    windowDuration?: number;
    maxRequestsPerWindow?: number;
    
    // Leaky bucket
    leakRate?: number;
    bucketCapacity?: number;
    
    // Distributed
    redisKeyPrefix?: string;
    distributedLock?: boolean;
  };
}

export interface RateLimitPenalty {
  enabled: boolean;
  type: 'linear' | 'exponential' | 'fixed';
  baseDelay: number; // en segundos
  maxDelay: number; // en segundos
  multiplier?: number; // para penalización exponencial
  escalation?: {
    enabled: boolean;
    thresholds: Array<{
      violations: number;
      action: 'block' | 'throttle' | 'notify' | 'escalate';
      duration: number;
    }>;
  };
}

export interface RateLimitRequest {
  id: string;
  type: string;
  identifier: string;
  endpoint?: string;
  method?: string;
  userId?: string;
  userEmail?: string;
  userRole?: string;
  ipAddress?: string;
  userAgent?: string;
  sessionId?: string;
  timestamp: Date;
  metadata?: {
    source: string;
    version: string;
    correlationId?: string;
  };
}

export interface RateLimitResponse {
  id: string;
  requestId: string;
  allowed: boolean;
  remaining: number;
  resetTime: Date;
  retryAfter?: number;
  limit: number;
  window: number;
  violations: RateLimitViolation[];
  penalties: RateLimitPenaltyApplied[];
  metadata: {
    processingTime: number;
    rulesApplied: string[];
    cacheHit: boolean;
    timestamp: Date;
  };
}

export interface RateLimitViolation {
  id: string;
  ruleId: string;
  ruleName: string;
  identifier: string;
  timestamp: Date;
  type: 'limit_exceeded' | 'burst_exceeded' | 'concurrent_exceeded';
  severity?: 'low' | 'medium' | 'high' | 'critical';
  limit: number;
  actual: number;
  penalty: {
    type: string;
    duration: number;
    applied: boolean;
  };
}

export interface RateLimitPenaltyApplied {
  ruleId: string;
  type: string;
  duration: number;
  appliedAt: Date;
  expiresAt: Date;
  reason: string;
}

export interface RateLimitStatistics {
  totalRequests: number;
  allowedRequests: number;
  blockedRequests: number;
  throttledRequests: number;
  requestsByType: Record<string, number>;
  requestsByEndpoint: Record<string, number>;
  requestsByUser: Record<string, number>;
  requestsByIP: Record<string, number>;
  averageResponseTime: number;
  topViolators: Array<{
    identifier: string;
    violations: number;
    type: string;
  }>;
  topEndpoints: Array<{
    endpoint: string;
    requests: number;
    violations: number;
  }>;
  activeRules: number;
  cacheHitRate: number;
  distributedStats?: {
    redisKeys: number;
    lockAcquisitions: number;
    lockContentions: number;
  };
}

export interface RateLimitTemplate {
  id: string;
  name: string;
  description: string;
  category: 'api' | 'user' | 'security' | 'performance' | 'business';
  rules: RateLimitRule[];
  settings: {
    enabled: boolean;
    priority: number;
    applyTo: 'all' | 'specific';
    targets?: string[];
  };
  isActive: boolean;
  isPublic: boolean;
  usageCount: number;
  rating: number;
  createdBy: string;
  createdAt: Date;
  tags: string[];
}

@Injectable()
export class ApiRateLimitingService implements OnModuleInit {
  private readonly logger = new Logger(ApiRateLimitingService.name);
  private readonly rules: Map<string, RateLimitRule> = new Map();
  private readonly templates: Map<string, RateLimitTemplate> = new Map();
  private readonly counters: Map<string, RateLimitCounter> = new Map();
  private readonly violations: Map<string, RateLimitViolation[]> = new Map();
  private readonly maxCacheSize = 10000;
  private readonly cleanupInterval = 60000; // 1 minuto

  constructor(
    private readonly configService: ConfigService,
    private readonly erpNextClient: ErpNextClientService,
    private readonly eventBus: EventBusService,
    private readonly cacheService: CacheService,
  ) {}

  async onModuleInit() {
    this.logger.log('API Rate Limiting Service initialized');
    await this.initializeDefaultRules();
    await this.setupEventListeners();
    await this.startCleanupProcess();
  }

  /**
   * Inicializar reglas predeterminadas
   */
  private async initializeDefaultRules(): Promise<void> {
    const defaultRules: RateLimitRule[] = [
      {
        id: 'global-api-limit',
        name: 'Global API Rate Limit',
        description: 'Global rate limit for all API requests',
        type: 'global',
        scope: 'all',
        limits: {
          requests: 1000,
          duration: 3600, // 1 hora
          burst: 100,
          concurrent: 50
        },
        window: {
          type: 'sliding',
          size: 3600,
          subdivisions: 12
        },
        strategy: {
          algorithm: 'sliding_window',
          parameters: {
            windowSize: 3600,
            maxRequests: 1000
          }
        },
        penalties: {
          enabled: true,
          type: 'exponential',
          baseDelay: 60, // 1 minuto
          maxDelay: 3600, // 1 hora
          multiplier: 2,
          escalation: {
            enabled: true,
            thresholds: [
              { violations: 10, action: 'throttle', duration: 300 },
              { violations: 25, action: 'block', duration: 600 },
              { violations: 50, action: 'escalate', duration: 1800 }
            ]
          }
        },
        isActive: true,
        priority: 1,
        metadata: {
          createdBy: 'system',
          createdAt: new Date(),
          version: 1,
          tags: {
            category: 'global',
            type: 'api',
            scope: 'all'
          }
        }
      },
      {
        id: 'user-api-limit',
        name: 'User API Rate Limit',
        description: 'Per-user rate limit for API requests',
        type: 'user',
        scope: 'all',
        limits: {
          requests: 500,
          duration: 3600, // 1 hora
          burst: 50,
          concurrent: 10
        },
        window: {
          type: 'sliding',
          size: 3600,
          subdivisions: 12
        },
        strategy: {
          algorithm: 'token_bucket',
          parameters: {
            refillRate: 0.14, // 500 requests / 3600 segundos
            bucketSize: 50
          }
        },
        penalties: {
          enabled: true,
          type: 'linear',
          baseDelay: 30, // 30 segundos
          maxDelay: 900, // 15 minutos
          escalation: {
            enabled: true,
            thresholds: [
              { violations: 5, action: 'throttle', duration: 120 },
              { violations: 15, action: 'block', duration: 300 }
            ]
          }
        },
        isActive: true,
        priority: 2,
        metadata: {
          createdBy: 'system',
          createdAt: new Date(),
          version: 1,
          tags: {
            category: 'user',
            type: 'api',
            scope: 'all'
          }
        }
      },
      {
        id: 'admin-api-limit',
        name: 'Admin API Rate Limit',
        description: 'Stricter rate limit for admin endpoints',
        type: 'endpoint',
        scope: 'admin',
        limits: {
          requests: 200,
          duration: 3600, // 1 hora
          burst: 20,
          concurrent: 5
        },
        window: {
          type: 'fixed',
          size: 3600
        },
        strategy: {
          algorithm: 'fixed_window',
          parameters: {
            windowDuration: 3600,
            maxRequestsPerWindow: 200
          }
        },
        penalties: {
          enabled: true,
          type: 'exponential',
          baseDelay: 120, // 2 minutos
          maxDelay: 1800, // 30 minutos
          multiplier: 2,
          escalation: {
            enabled: true,
            thresholds: [
              { violations: 3, action: 'block', duration: 600 },
              { violations: 10, action: 'escalate', duration: 3600 }
            ]
          }
        },
        isActive: true,
        priority: 3,
        metadata: {
          createdBy: 'system',
          createdAt: new Date(),
          version: 1,
          tags: {
            category: 'security',
            type: 'admin',
            scope: 'admin'
          }
        }
      },
      {
        id: 'auth-endpoint-limit',
        name: 'Authentication Endpoint Limit',
        description: 'Rate limit for authentication endpoints',
        type: 'endpoint',
        scope: 'public',
        identifier: '/auth/*',
        limits: {
          requests: 20,
          duration: 900, // 15 minutos
          burst: 5,
          concurrent: 3
        },
        window: {
          type: 'sliding',
          size: 900,
          subdivisions: 6
        },
        strategy: {
          algorithm: 'leaky_bucket',
          parameters: {
            leakRate: 0.022, // 20 requests / 900 segundos
            bucketSize: 5
          }
        },
        penalties: {
          enabled: true,
          type: 'exponential',
          baseDelay: 300, // 5 minutos
          maxDelay: 1800, // 30 minutos
          multiplier: 3,
          escalation: {
            enabled: true,
            thresholds: [
              { violations: 5, action: 'block', duration: 900 },
              { violations: 15, action: 'escalate', duration: 3600 }
            ]
          }
        },
        isActive: true,
        priority: 4,
        metadata: {
          createdBy: 'system',
          createdAt: new Date(),
          version: 1,
          tags: {
            category: 'security',
            type: 'auth',
            scope: 'public'
          }
        }
      },
      {
        id: 'bulk-operations-limit',
        name: 'Bulk Operations Rate Limit',
        description: 'Rate limit for bulk operations',
        type: 'endpoint',
        scope: 'api',
        identifier: '/bulk/*',
        limits: {
          requests: 10,
          duration: 3600, // 1 hora
          burst: 2,
          concurrent: 1
        },
        window: {
          type: 'fixed',
          size: 3600
        },
        strategy: {
          algorithm: 'token_bucket',
          parameters: {
            refillRate: 0.003, // 10 requests / 3600 segundos
            bucketSize: 2
          }
        },
        penalties: {
          enabled: true,
          type: 'exponential',
          baseDelay: 600, // 10 minutos
          maxDelay: 3600, // 1 hora
          multiplier: 2,
          escalation: {
            enabled: true,
            thresholds: [
              { violations: 2, action: 'block', duration: 1800 },
              { violations: 5, action: 'escalate', duration: 7200 }
            ]
          }
        },
        isActive: true,
        priority: 5,
        metadata: {
          createdBy: 'system',
          createdAt: new Date(),
          version: 1,
          tags: {
            category: 'performance',
            type: 'bulk',
            scope: 'api'
          }
        }
      }
    ];

    defaultRules.forEach(rule => {
      this.rules.set(rule.id, rule);
    });

    this.logger.log(`Initialized ${defaultRules.length} default rate limit rules`);
  }

  /**
   * Configurar listeners de eventos
   */
  private async setupEventListeners(): Promise<void> {
    this.eventBus.subscribe('rate_limit_check', (event) => {
      this.checkRateLimit(event.payload);
    });

    this.eventBus.subscribe('rate_limit_violation', (event) => {
      this.handleViolation(event.payload);
    });

    this.eventBus.subscribe('rate_limit_rule_created', (event) => {
      this.createRule(event.payload.rule, event.payload.userId);
    });

    this.eventBus.subscribe('rate_limit_rule_updated', (event) => {
      this.updateRule(event.payload.ruleId, event.payload.updates, event.payload.userId);
    });

    this.eventBus.subscribe('rate_limit_rule_deleted', (event) => {
      this.deleteRule(event.payload.ruleId, event.payload.userId);
    });

    this.logger.log('Event listeners setup completed');
  }

  /**
   * Iniciar proceso de limpieza
   */
  private async startCleanupProcess(): Promise<void> {
    setInterval(() => {
      this.cleanupExpiredData();
    }, this.cleanupInterval);

    this.logger.log('Cleanup process started');
  }

  /**
   * Verificar rate limit
   */
  async checkRateLimit(request: RateLimitRequest): Promise<RateLimitResponse> {
    this.logger.debug(`Checking rate limit: ${request.type} - ${request.identifier}`);

    try {
      const startTime = Date.now();

      // Generar cache key
      const cacheKey = this.generateCacheKey(request);
      
      // Intentar obtener de caché
      const cached = await this.cacheService.get(cacheKey);
      if (cached) {
        const response = JSON.parse(cached as string) as any;
        response.metadata.cacheHit = true;
        return response;
      }

      // Obtener reglas aplicables
      const applicableRules = this.getApplicableRules(request);
      
      if (applicableRules.length === 0) {
        return this.createAllowedResponse(request, startTime, true);
      }

      // Verificar cada regla
      let allowed = true;
      let remaining = Infinity;
      let resetTime = new Date(Date.now() + 3600000);
      let limit = 0;
      let window = 0;
      const violations: RateLimitViolation[] = [];
      const penalties: RateLimitPenaltyApplied[] = [];
      const rulesApplied: string[] = [];

      for (const rule of applicableRules) {
        const ruleResult = await this.checkRule(request, rule);
        rulesApplied.push(rule.id);

        if (!ruleResult.allowed) {
          allowed = false;
          
          // Agregar violación
          violations.push({
            id: this.generateViolationId(),
            ruleId: rule.id,
            ruleName: rule.name,
            identifier: request.identifier,
            timestamp: new Date(),
            type: ruleResult.violationType as 'limit_exceeded' | 'burst_exceeded' | 'concurrent_exceeded',
            limit: ruleResult.limit,
            actual: ruleResult.actual,
            penalty: ruleResult.penalty
          });

          // Aplicar penalización
          if (ruleResult.penalty.applied) {
            penalties.push({
              ruleId: rule.id,
              type: ruleResult.penalty.type,
              duration: ruleResult.penalty.duration,
              appliedAt: new Date(),
              expiresAt: new Date(Date.now() + ruleResult.penalty.duration * 1000),
              reason: ruleResult.penalty.reason
            });
          }

          // Verificar si hay penalizaciones activas
          const activePenalty = await this.getActivePenalty(request.identifier, rule.id);
          if (activePenalty) {
            allowed = false;
            resetTime = activePenalty.expiresAt;
          }
        }

        // Actualizar valores más restrictivos
        if (ruleResult.remaining < remaining) {
          remaining = ruleResult.remaining;
          resetTime = ruleResult.resetTime;
          limit = ruleResult.limit;
          window = ruleResult.window;
        }
      }

      // Crear respuesta
      const response: RateLimitResponse = {
        id: this.generateResponseId(),
        requestId: request.id,
        allowed,
        remaining: Math.max(0, remaining),
        resetTime,
        retryAfter: allowed ? undefined : Math.ceil((resetTime.getTime() - Date.now()) / 1000),
        limit,
        window,
        violations,
        penalties,
        metadata: {
          processingTime: Date.now() - startTime,
          rulesApplied,
          cacheHit: false,
          timestamp: new Date()
        }
      };

      // Cachear respuesta
      await this.cacheService.set(cacheKey, JSON.stringify(response), 60); // 1 minuto

      // Publicar evento si hay violaciones
      if (violations.length > 0) {
        this.logger.warn(`Rate limit violations for ${request.identifier}`, { violations });
      }

      this.logger.debug(`Rate limit check completed: ${request.identifier} - ${allowed ? 'allowed' : 'blocked'}`);
      return response;
    } catch (error) {
      this.logger.error(`Failed to check rate limit: ${(error as Error).message}`, error);
      throw error;
    }
  }

  /**
   * Crear regla de rate limit
   */
  async createRule(rule: Omit<RateLimitRule, 'id' | 'metadata'>, userId: string): Promise<RateLimitRule> {
    this.logger.log(`Creating rate limit rule: ${rule.name}`);

    try {
      // Validar regla
      await this.validateRule(rule);

      // Crear regla
      const newRule: RateLimitRule = {
        id: this.generateRuleId(),
        ...rule,
        metadata: {
          createdBy: userId,
          createdAt: new Date(),
          version: 1,
          tags: {
            category: rule.type,
            scope: rule.scope,
            algorithm: rule.strategy.algorithm
          }
        }
      };

      // Guardar regla
      this.rules.set(newRule.id, newRule);

      // Guardar en ERPNext
      await this.erpNextClient.insert('Rate Limit Rule', {
        name: newRule.id,
        rule_name: newRule.name,
        description: newRule.description,
        type: newRule.type,
        scope: newRule.scope,
        identifier: newRule.identifier,
        limits: JSON.stringify(newRule.limits),
        window: JSON.stringify(newRule.window),
        strategy: JSON.stringify(newRule.strategy),
        penalties: JSON.stringify(newRule.penalties),
        is_active: newRule.isActive ? 1 : 0,
        priority: newRule.priority,
        created_by: userId,
        creation: newRule.metadata.createdAt.toISOString()
      });

      // Publicar evento
      this.logger.log(`Rate limit rule event: rule_created - ${newRule.id} by ${userId}`);

      this.logger.log(`Rate limit rule created successfully: ${newRule.id}`);
      return newRule;
    } catch (error) {
      this.logger.error(`Failed to create rate limit rule: ${(error as Error).message}`, error);
      throw error;
    }
  }

  /**
   * Actualizar regla de rate limit
   */
  async updateRule(ruleId: string, updates: Partial<RateLimitRule>, userId: string): Promise<RateLimitRule> {
    try {
      const rule = this.rules.get(ruleId);
      
      if (!rule) {
        throw new Error(`Rate limit rule not found: ${ruleId}`);
      }

      // Actualizar regla
      const updatedRule: RateLimitRule = {
        ...rule,
        ...updates,
        metadata: {
          ...rule.metadata,
          updatedBy: userId,
          updatedAt: new Date(),
          version: rule.metadata.version + 1
        }
      };

      // Guardar regla actualizada
      this.rules.set(ruleId, updatedRule);

      // Actualizar en ERPNext
      await this.erpNextClient.update('Rate Limit Rule', ruleId, {
        rule_name: updatedRule.name,
        description: updatedRule.description,
        limits: JSON.stringify(updatedRule.limits),
        window: JSON.stringify(updatedRule.window),
        strategy: JSON.stringify(updatedRule.strategy),
        penalties: JSON.stringify(updatedRule.penalties),
        is_active: updatedRule.isActive ? 1 : 0,
        priority: updatedRule.priority,
        modified_by: userId,
        modified: updatedRule.metadata.updatedAt.toISOString()
      });

      // Publicar evento
      this.logger.log(`Rate limit rule event: rule_updated - ${ruleId} by ${userId}`);

      this.logger.log(`Rate limit rule updated successfully: ${ruleId}`);
      return updatedRule;
    } catch (error) {
      this.logger.error(`Failed to update rate limit rule ${ruleId}: ${(error as Error).message}`, error);
      throw error;
    }
  }

  /**
   * Eliminar regla de rate limit
   */
  async deleteRule(ruleId: string, userId: string): Promise<void> {
    try {
      const rule = this.rules.get(ruleId);
      
      if (!rule) {
        throw new Error(`Rate limit rule not found: ${ruleId}`);
      }

      // Eliminar regla
      this.rules.delete(ruleId);

      // Eliminar de ERPNext
      await this.erpNextClient.delete('Rate Limit Rule', ruleId);

      // Publicar evento
      this.logger.log(`Rate limit rule event: rule_deleted - ${ruleId} by ${userId}`);

      this.logger.log(`Rate limit rule deleted successfully: ${ruleId}`);
    } catch (error) {
      this.logger.error(`Failed to delete rate limit rule ${ruleId}: ${(error as Error).message}`, error);
      throw error;
    }
  }

  /**
   * Obtener reglas de rate limit
   */
  async getRules(filter?: {
    type?: string;
    scope?: string;
    isActive?: boolean;
    priority?: number;
  }): Promise<RateLimitRule[]> {
    try {
      let rules = Array.from(this.rules.values());

      if (filter) {
        if (filter.type) {
          rules = rules.filter(r => r.type === filter.type);
        }
        if (filter.scope) {
          rules = rules.filter(r => r.scope === filter.scope);
        }
        if (filter.isActive !== undefined) {
          rules = rules.filter(r => r.isActive === filter.isActive);
        }
        if (filter.priority !== undefined) {
          rules = rules.filter(r => r.priority === filter.priority);
        }
      }

      return rules.sort((a, b) => a.priority - b.priority);
    } catch (error) {
      this.logger.error(`Failed to get rate limit rules: ${(error as Error).message}`, error);
      throw error;
    }
  }

  /**
   * Obtener estadísticas de rate limiting
   */
  async getStatistics(timeRange: 'day' | 'week' | 'month' | 'quarter' | 'year' | 'hour' = 'day'): Promise<RateLimitStatistics> {
    try {
      const cacheKey = `rate_limit_stats_${timeRange}`;
      
      // Intentar obtener de caché
      const cached = await this.cacheService.get(cacheKey);
      if (cached) {
        return JSON.parse(cached as string) as any;
      }

      const startDate = this.getStartDate(timeRange);
      
      // Simular estadísticas - en producción esto obtendría datos reales
      const statistics: RateLimitStatistics = {
        totalRequests: 15000,
        allowedRequests: 14250,
        blockedRequests: 500,
        throttledRequests: 250,
        requestsByType: {
          'global': 15000,
          'user': 8000,
          'ip': 5000,
          'endpoint': 2000
        },
        requestsByEndpoint: {
          '/api/users': 5000,
          '/api/auth/login': 3000,
          '/api/roles': 2000,
          '/api/bulk/*': 1000
        },
        requestsByUser: {
          'admin@frutossecos.local': 2000,
          'user1@frutossecos.local': 1500,
          'user2@frutossecos.local': 1200
        },
        requestsByIP: {
          '192.168.1.100': 1000,
          '192.168.1.101': 800,
          '192.168.1.102': 600
        },
        averageResponseTime: 5,
        topViolators: [
          {
            identifier: '192.168.1.100',
            violations: 15,
            type: 'ip'
          },
          {
            identifier: 'user1@frutossecos.local',
            violations: 10,
            type: 'user'
          }
        ],
        topEndpoints: [
          {
            endpoint: '/api/auth/login',
            requests: 3000,
            violations: 50
          },
          {
            endpoint: '/api/bulk/*',
            requests: 1000,
            violations: 25
          }
        ],
        activeRules: this.rules.size,
        cacheHitRate: 85
      };

      // Cachear por 5 minutos
      await this.cacheService.set(cacheKey, JSON.stringify(statistics), 300);

      return statistics;
    } catch (error) {
      this.logger.error(`Failed to get rate limit statistics: ${(error as Error).message}`, error);
      throw error;
    }
  }

  /**
   * Métodos privados
   */
  private async validateRule(rule: any): Promise<void> {
    if (!rule.name) {
      throw new Error('Rule name is required');
    }

    if (!rule.type) {
      throw new Error('Rule type is required');
    }

    if (!rule.scope) {
      throw new Error('Rule scope is required');
    }

    if (!rule.limits) {
      throw new Error('Rule limits are required');
    }

    if (!rule.strategy) {
      throw new Error('Rule strategy is required');
    }

    // Validar tipo de regla
    const validTypes = ['global', 'user', 'ip', 'endpoint', 'role', 'custom'];
    if (!validTypes.includes(rule.type)) {
      throw new Error(`Invalid rule type: ${rule.type}`);
    }

    // Validar scope
    const validScopes = ['all', 'api', 'admin', 'public', 'internal'];
    if (!validScopes.includes(rule.scope)) {
      throw new Error(`Invalid scope: ${rule.scope}`);
    }

    // Validar algoritmo
    const validAlgorithms = ['token_bucket', 'sliding_window', 'fixed_window', 'leaky_bucket', 'distributed'];
    if (!validAlgorithms.includes(rule.strategy.algorithm)) {
      throw new Error(`Invalid algorithm: ${rule.strategy.algorithm}`);
    }
  }

  private getApplicableRules(request: RateLimitRequest): RateLimitRule[] {
    let rules = Array.from(this.rules.values()).filter(rule => rule.isActive);

    // Filtrar por tipo y scope
    rules = rules.filter(rule => {
      // Global rules siempre aplican
      if (rule.type === 'global') {
        return true;
      }

      // Endpoint rules
      if (rule.type === 'endpoint' && request.endpoint) {
        if (rule.identifier) {
          // Verificar si el endpoint coincide
          return this.matchesPattern(request.endpoint, rule.identifier);
        }
        return true;
      }

      // User rules
      if (rule.type === 'user' && request.userId) {
        return true;
      }

      // IP rules
      if (rule.type === 'ip' && request.ipAddress) {
        return true;
      }

      return false;
    });

    // Filtrar por scope
    rules = rules.filter(rule => {
      if (rule.scope === 'all') {
        return true;
      }

      if (rule.scope === 'api' && request.endpoint?.startsWith('/api/')) {
        return true;
      }

      if (rule.scope === 'admin' && request.endpoint?.startsWith('/api/admin/')) {
        return true;
      }

      if (rule.scope === 'public' && !request.endpoint?.startsWith('/api/admin/')) {
        return true;
      }

      return false;
    });

    // Ordenar por prioridad
    rules.sort((a, b) => a.priority - b.priority);

    return rules;
  }

  private matchesPattern(value: string, pattern: string): boolean {
    // Implementación simple de pattern matching
    if (pattern.includes('*')) {
      const regex = new RegExp(pattern.replace(/\*/g, '.*'));
      return regex.test(value);
    }
    return value === pattern;
  }

  private async checkRule(request: RateLimitRequest, rule: RateLimitRule): Promise<{
    allowed: boolean;
    remaining: number;
    resetTime: Date;
    limit: number;
    window: number;
    violationType: string;
    actual: number;
    penalty: {
      type: string;
      duration: number;
      applied: boolean;
      reason: string;
    };
  }> {
    const identifier = this.getIdentifierForRule(request, rule);
    const counterKey = `${rule.id}:${identifier}`;

    // Obtener o crear contador
    let counter = this.counters.get(counterKey);
    if (!counter) {
      counter = this.createCounter(rule);
      this.counters.set(counterKey, counter);
    }

    // Verificar según el algoritmo
    const result = await this.checkWithAlgorithm(request, rule, counter);

    // Actualizar contador
    this.counters.set(counterKey, counter);

    return result;
  }

  private createCounter(rule: RateLimitRule): RateLimitCounter {
    const now = Date.now();
    
    switch (rule.strategy.algorithm) {
      case 'token_bucket':
        return {
          tokens: rule.strategy.parameters.bucketSize || rule.limits.burst || rule.limits.requests,
          lastRefill: now,
          requests: 0,
          windowStart: now,
          windowEnd: now + (rule.window.size * 1000)
        };

      case 'sliding_window':
        return {
          requests: [],
          windowStart: now,
          windowEnd: now + (rule.window.size * 1000)
        };

      case 'fixed_window':
        return {
          requests: 0,
          windowStart: now,
          windowEnd: now + (rule.window.size * 1000)
        };

      case 'leaky_bucket':
        return {
          tokens: rule.strategy.parameters.bucketSize || rule.limits.burst || rule.limits.requests,
          lastLeak: now,
          requests: 0
        };

      default:
        return {
          requests: 0,
          windowStart: now,
          windowEnd: now + (rule.window.size * 1000)
        };
    }
  }

  private getIdentifierForRule(request: RateLimitRequest, rule: RateLimitRule): string {
    switch (rule.type) {
      case 'global':
        return 'global';
      case 'user':
        return request.userId || 'anonymous';
      case 'ip':
        return request.ipAddress || 'unknown';
      case 'endpoint':
        return request.endpoint || 'unknown';
      case 'role':
        return request.userRole || 'unknown';
      default:
        return request.identifier || 'unknown';
    }
  }

  private async checkWithAlgorithm(request: RateLimitRequest, rule: RateLimitRule, counter: RateLimitCounter): Promise<{
    allowed: boolean;
    remaining: number;
    resetTime: Date;
    limit: number;
    window: number;
    violationType: string;
    actual: number;
    penalty: {
      type: string;
      duration: number;
      applied: boolean;
      reason: string;
    };
  }> {
    const now = Date.now();

    switch (rule.strategy.algorithm) {
      case 'token_bucket':
        return this.checkTokenBucket(request, rule, counter, now);

      case 'sliding_window':
        return this.checkSlidingWindow(request, rule, counter, now);

      case 'fixed_window':
        return this.checkFixedWindow(request, rule, counter, now);

      case 'leaky_bucket':
        return this.checkLeakyBucket(request, rule, counter, now);

      default:
        return this.checkFixedWindow(request, rule, counter, now);
    }
  }

  private checkTokenBucket(request: RateLimitRequest, rule: RateLimitRule, counter: RateLimitCounter, now: number): any {
    // Refill tokens
    const refillRate = rule.strategy.parameters.refillRate || (rule.limits.requests / rule.limits.duration);
    const timePassed = (now - counter.lastRefill) / 1000;
    const tokensToAdd = Math.floor(timePassed * refillRate);
    
    counter.tokens = Math.min(
      (counter.tokens || 0) + tokensToAdd,
      rule.strategy.parameters.bucketSize || rule.limits.burst || rule.limits.requests
    );
    counter.lastRefill = now;

    // Check if request can be processed
    const allowed = counter.tokens >= 1;
    const actual = counter.tokens;

    if (allowed) {
      counter.tokens--;
    }

    return {
      allowed,
      remaining: Math.max(0, counter.tokens),
      resetTime: new Date(now + (1 / refillRate) * 1000),
      limit: rule.limits.requests,
      window: rule.limits.duration,
      violationType: 'limit_exceeded',
      actual,
      penalty: {
        type: 'exponential',
        duration: rule.penalties.baseDelay,
        applied: !allowed,
        reason: allowed ? '' : 'Token bucket exhausted'
      }
    };
  }

  private checkSlidingWindow(request: RateLimitRequest, rule: RateLimitRule, counter: RateLimitCounter, now: number): any {
    // Remove old requests from sliding window
    const windowSize = rule.window.size * 1000;
    const requestList = (counter.requests as number[] || []).filter((timestamp: number) => now - timestamp < windowSize);
    counter.requests = requestList;
    counter.windowStart = now - windowSize;
    counter.windowEnd = now;

    // Check if request can be processed
    const currentRequests = requestList.length;
    const allowed = currentRequests < rule.limits.requests;
    const actual = currentRequests;

    if (allowed) {
      requestList.push(now);
      counter.requests = requestList;
    }

    return {
      allowed,
      remaining: Math.max(0, rule.limits.requests - currentRequests),
      resetTime: new Date(now + windowSize),
      limit: rule.limits.requests,
      window: rule.limits.duration,
      violationType: 'limit_exceeded',
      actual,
      penalty: {
        type: 'exponential',
        duration: rule.penalties.baseDelay,
        applied: !allowed,
        reason: allowed ? '' : 'Sliding window limit exceeded'
      }
    };
  }

  private checkFixedWindow(request: RateLimitRequest, rule: RateLimitRule, counter: RateLimitCounter, now: number): any {
    // Check if window has expired
    if (now >= counter.windowEnd) {
      counter.requests = 0;
      counter.windowStart = now;
      counter.windowEnd = now + (rule.window.size * 1000);
    }

    // Check if request can be processed
    const reqCount = typeof counter.requests === 'number' ? counter.requests : 0;
    const allowed = reqCount < rule.limits.requests;
    const actual = reqCount;

    if (allowed) {
      counter.requests = reqCount + 1;
    }

    return {
      allowed,
      remaining: Math.max(0, rule.limits.requests - reqCount),
      resetTime: counter.windowEnd ? new Date(counter.windowEnd) : new Date(),
      limit: rule.limits.requests,
      window: rule.limits.duration,
      violationType: 'limit_exceeded',
      actual,
      penalty: {
        type: 'exponential',
        duration: rule.penalties.baseDelay,
        applied: !allowed,
        reason: allowed ? '' : 'Fixed window limit exceeded'
      }
    };
  }

  private checkLeakyBucket(request: RateLimitRequest, rule: RateLimitRule, counter: RateLimitCounter, now: number): any {
    // Leak tokens
    const leakRate = rule.strategy.parameters.leakRate || (rule.limits.requests / rule.limits.duration);
    const timePassed = (now - counter.lastLeak) / 1000;
    const tokensToLeak = Math.floor(timePassed * leakRate);
    
    counter.tokens = Math.min(
      (counter.tokens || 0) + tokensToLeak,
      rule.strategy.parameters.bucketSize || rule.limits.burst || rule.limits.requests
    );
    counter.lastLeak = now;

    // Check if request can be processed
    const allowed = counter.tokens >= 1;
    const actual = counter.tokens;

    if (allowed) {
      counter.tokens--;
    }

    return {
      allowed,
      remaining: Math.max(0, counter.tokens),
      resetTime: new Date(now + (1 / leakRate) * 1000),
      limit: rule.limits.requests,
      window: rule.limits.duration,
      violationType: 'limit_exceeded',
      actual,
      penalty: {
        type: 'exponential',
        duration: rule.penalties.baseDelay,
        applied: !allowed,
        reason: allowed ? '' : 'Leaky bucket exhausted'
      }
    };
  }

  private createAllowedResponse(request: RateLimitRequest, startTime: number, cacheHit: boolean): RateLimitResponse {
    return {
      id: this.generateResponseId(),
      requestId: request.id,
      allowed: true,
      remaining: Number.MAX_SAFE_INTEGER,
      resetTime: new Date(Date.now() + 3600000),
      limit: Number.MAX_SAFE_INTEGER,
      window: 3600,
      violations: [],
      penalties: [],
      metadata: {
        processingTime: Date.now() - startTime,
        rulesApplied: [],
        cacheHit,
        timestamp: new Date()
      }
    };
  }

  private async handleViolation(payload: { request: RateLimitRequest; response: RateLimitResponse; violations: RateLimitViolation[] }): Promise<void> {
    try {
      // Registrar violaciones
      for (const violation of payload.violations) {
        const key = `${violation.ruleId}:${violation.identifier}`;
        const existing = this.violations.get(key) || [];
        existing.push(violation);
        this.violations.set(key, existing);
      }

      // Publicar evento de seguridad si es crítico
      const criticalViolations = payload.violations.filter(v => v.severity === 'critical');
      if (criticalViolations.length > 0) {
        this.logger.warn(`SECURITY ALERT: Critical rate limit violations detected`, { violations: criticalViolations, request: payload.request });
      }

      this.logger.warn(`Rate limit violations: ${payload.violations.length} for ${payload.request.identifier}`);
    } catch (error) {
      this.logger.error(`Failed to handle rate limit violation: ${(error as Error).message}`, error);
    }
  }

  private async getActivePenalty(identifier: string, ruleId: string): Promise<{ expiresAt: Date } | null> {
    // Implementación simplificada - en producción esto verificaría penalizaciones activas
    return null;
  }

  private generateCacheKey(request: RateLimitRequest): string {
    const keyData = {
      type: request.type,
      identifier: request.identifier,
      endpoint: request.endpoint,
      userId: request.userId,
      ipAddress: request.ipAddress
    };
    return `rate_limit_${this.hashObject(keyData)}`;
  }

  private hashObject(obj: any): string {
    // Implementación simplificada de hash
    return JSON.stringify(obj).split('').reduce((a, b) => {
      a = ((a << 5) - a) + b.charCodeAt(0);
      return a & a;
    }, 0).toString(36);
  }

  private generateRuleId(): string {
    return `rule_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateResponseId(): string {
    return `resp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private generateViolationId(): string {
    return `viol_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private async cleanupExpiredData(): Promise<void> {
    try {
      const now = Date.now();
      let cleanedCount = 0;

      // Limpiar contenedores expirados
      for (const [key, counter] of this.counters.entries()) {
        if (counter.windowEnd && now >= counter.windowEnd) {
          this.counters.delete(key);
          cleanedCount++;
        }
      }

      // Limpiar violaciones antiguas (más de 24 horas)
      const dayAgo = now - (24 * 60 * 60 * 1000);
      for (const [key, violations] of this.violations.entries()) {
        const recentViolations = violations.filter(v => v.timestamp.getTime() > dayAgo);
        if (recentViolations.length === 0) {
          this.violations.delete(key);
          cleanedCount++;
        } else if (recentViolations.length !== violations.length) {
          this.violations.set(key, recentViolations);
        }
      }

      if (cleanedCount > 0) {
        this.logger.debug(`Cleaned up ${cleanedCount} expired rate limit entries`);
      }
    } catch (error) {
      this.logger.error(`Failed to cleanup expired rate limit data: ${(error as Error).message}`, error);
    }
  }

  private getStartDate(timeRange: 'day' | 'week' | 'month' | 'quarter' | 'year' | 'hour'): Date {
    const now = new Date();
    switch (timeRange) {
      case 'hour':
        return new Date(now.getTime() - 60 * 60 * 1000);
      case 'day':
        return new Date(now.getTime() - 24 * 60 * 60 * 1000);
      case 'week':
        return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      case 'month':
        return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      default:
        return new Date(now.getTime() - 24 * 60 * 60 * 1000);
    }
  }
}

interface RateLimitCounter {
  tokens?: number;
  lastRefill?: number;
  requests?: number | number[];
  windowStart?: number;
  windowEnd?: number;
  lastLeak?: number;
}
