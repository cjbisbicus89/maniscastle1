import { Injectable, NestMiddleware, HttpStatus, CanActivate, ExecutionContext, HttpException } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { ConfigService } from '@nestjs/config';
import { CacheService } from '../services/cache.service';

/**
 * Rate Limiting Guard - Protección contra ataques de fuerza bruta
 * 
 * Implementación de rate limiting configurable por endpoint y usuario
 * con almacenamiento en cache Redis (via ERPNext) para persistencia distribuida.
 */
export interface RateLimitConfig {
  windowMs: number;        // Ventana de tiempo en milisegundos
  maxRequests: number;     // Máximo de solicitudes permitidas
  skipSuccessfulRequests?: boolean;  // No contar solicitudes exitosas
  skipFailedRequests?: boolean;      // No contar solicitudes fallidas
  keyGenerator?: (req: Request) => string;  // Generador de clave personalizado
}

export interface RateLimitInfo {
  totalHits: number;
  remainingHits: number;
  resetTime: Date;
}

@Injectable()
export class RateLimitingGuard implements NestMiddleware, CanActivate {
  private readonly defaultConfig: RateLimitConfig = {
    windowMs: 15 * 60 * 1000, // 15 minutos
    maxRequests: 100,          // 100 solicitudes por ventana
    skipSuccessfulRequests: false,
    skipFailedRequests: true
  };

  constructor(
    private readonly configService: ConfigService,
    private readonly cacheService: CacheService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const response = context.switchToHttp().getResponse();
    
    try {
      const config = this.getConfigForEndpoint(request.path);
      const key = this.generateKey(request, config);
      
      // Incrementar contador
      const result = await this.incrementCounter(key, config);
      
      // Establecer headers de rate limiting
      this.setRateLimitHeaders(response, result, config);

      // Verificar si excede el límite
      if (result.totalHits > config.maxRequests) {
        throw new HttpException(
          `Rate limit exceeded. Try again in ${Math.ceil((result.resetTime.getTime() - Date.now()) / 1000)} seconds.`,
          HttpStatus.TOO_MANY_REQUESTS
        );
      }

      return true;
    } catch (error) {
      // En caso de error con el cache, permitir la solicitud (fail-open)
      console.error('Rate limiting error:', error);
      return true;
    }
  }

  private readonly endpointConfigs: Map<string, RateLimitConfig> = new Map([
    // Endpoints sensibles con límites más estrictos
    ['/api/v1/auth/login', {
      windowMs: 15 * 60 * 1000,  // 15 minutos
      maxRequests: 5,             // 5 intentos de login
      skipSuccessfulRequests: false,
      skipFailedRequests: false
    }],
    ['/api/v1/auth/reset-password', {
      windowMs: 60 * 60 * 1000,  // 1 hora
      maxRequests: 3,             // 3 reseteos de contraseña
      skipSuccessfulRequests: false,
      skipFailedRequests: false
    }],
    ['/api/v1/users', {
      windowMs: 60 * 1000,        // 1 minuto
      maxRequests: 30,            // 30 operaciones de usuario
      skipSuccessfulRequests: false,
      skipFailedRequests: true
    }],
    ['/api/v1/users/:id/reset-password', {
      windowMs: 60 * 60 * 1000,  // 1 hora
      maxRequests: 5,             // 5 reseteos por usuario
      skipSuccessfulRequests: false,
      skipFailedRequests: false
    }]
  ]);

  async use(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const config = this.getConfigForEndpoint(req.path);
      const key = this.generateKey(req, config);
      
      // Incrementar contador
      const result = await this.incrementCounter(key, config);
      
      // Establecer headers de rate limiting
      this.setRateLimitHeaders(res, result, config);

      // Verificar si excede el límite
      if (result.totalHits > config.maxRequests) {
        res.status(HttpStatus.TOO_MANY_REQUESTS).json({
          success: false,
          error: 'Too Many Requests',
          message: `Rate limit exceeded. Try again in ${Math.ceil((result.resetTime.getTime() - Date.now()) / 1000)} seconds.`,
          retryAfter: Math.ceil((result.resetTime.getTime() - Date.now()) / 1000)
        });
        return;
      }

      next();
    } catch (error) {
      // En caso de error con el cache, permitir la solicitud (fail-open)
      console.error('Rate limiting error:', error);
      next();
    }
  }

  /**
   * Obtener configuración para un endpoint específico
   */
  private getConfigForEndpoint(path: string): RateLimitConfig {
    // Buscar configuración exacta
    for (const [endpoint, config] of this.endpointConfigs) {
      if (this.pathMatches(path, endpoint)) {
        return config;
      }
    }

    // Retornar configuración por defecto
    return this.defaultConfig;
  }

  /**
   * Verificar si el path coincide con el endpoint (soporta parámetros)
   */
  private pathMatches(actualPath: string, pattern: string): boolean {
    // Simple matching - podría mejorarse con regex para parámetros
    if (pattern.includes(':')) {
      const patternParts = pattern.split('/');
      const actualParts = actualPath.split('/');
      
      if (patternParts.length !== actualParts.length) {
        return false;
      }

      return patternParts.every((part, index) => {
        return part.startsWith(':') || part === actualParts[index];
      });
    }

    return pattern === actualPath;
  }

  /**
   * Generar clave única para el rate limiting
   */
  private generateKey(req: Request, config: RateLimitConfig): string {
    if (config.keyGenerator) {
      return config.keyGenerator(req);
    }

    // Clave por defecto: IP + User-Agent + Endpoint
    const ip = req.ip || req.connection.remoteAddress || 'unknown';
    const userAgent = req.get('User-Agent') || 'unknown';
    const endpoint = req.path;
    
    const keyData = `${ip}:${userAgent}:${endpoint}`;
    const hash = require('crypto').createHash('md5').update(keyData).digest('hex');
    
    return `rate_limit:${hash}`;
  }

  /**
   * Incrementar contador en cache
   */
  private async incrementCounter(
    key: string, 
    config: RateLimitConfig
  ): Promise<RateLimitInfo> {
    const now = Date.now();
    const windowStart = now - (now % config.windowMs);
    const windowKey = `${key}:${windowStart}`;

    try {
      // Obtener valor actual
      const current = await this.cacheService.get(windowKey);
      const totalHits = current ? parseInt(current) + 1 : 1;

      // Establecer nuevo valor con expiración
      await this.cacheService.set(windowKey, totalHits.toString(), config.windowMs / 1000);

      return {
        totalHits,
        remainingHits: Math.max(0, config.maxRequests - totalHits),
        resetTime: new Date(windowStart + config.windowMs)
      };
    } catch (error) {
      console.error('Error incrementing rate limit counter:', error);
      // Retornar valores por defecto en caso de error
      return {
        totalHits: 1,
        remainingHits: config.maxRequests - 1,
        resetTime: new Date(Date.now() + config.windowMs)
      };
    }
  }

  /**
   * Establecer headers de rate limiting en la respuesta
   */
  private setRateLimitHeaders(
    res: Response, 
    result: RateLimitInfo, 
    config: RateLimitConfig
  ): void {
    res.set({
      'X-RateLimit-Limit': config.maxRequests.toString(),
      'X-RateLimit-Remaining': result.remainingHits.toString(),
      'X-RateLimit-Reset': Math.ceil(result.resetTime.getTime() / 1000).toString(),
      'X-RateLimit-Total': result.totalHits.toString()
    });
  }

  /**
   * Limpiar contadores antiguos (maintenance)
   */
  async cleanup(): Promise<void> {
    // Esta función podría llamarse periódicamente para limpiar claves expiradas
    // Como usamos TTL en Redis, las claves se eliminan automáticamente
    console.log('Rate limiting cleanup completed (handled by Redis TTL)');
  }

  /**
   * Obtener estadísticas de rate limiting
   */
  async getStats(): Promise<{
    totalEndpoints: number;
    configuredEndpoints: string[];
    defaultConfig: RateLimitConfig;
  }> {
    return {
      totalEndpoints: this.endpointConfigs.size,
      configuredEndpoints: Array.from(this.endpointConfigs.keys()),
      defaultConfig: this.defaultConfig
    };
  }
}

/**
 * Decorator para aplicar rate limiting a un endpoint específico
 */
export function RateLimit(config: Partial<RateLimitConfig>) {
  return function (target: any, propertyKey: string, descriptor: PropertyDescriptor) {
    const originalMethod = descriptor.value;
    
    descriptor.value = async function (...args: any[]) {
      // Aquí podría implementarse la lógica de rate limiting a nivel de método
      // Por ahora, el middleware maneja la mayoría de los casos
      return originalMethod.apply(this, args);
    };
    
    return descriptor;
  };
}

/**
 * Configuración predefinida para diferentes tipos de endpoints
 */
export const RateLimitPresets = {
  // Para endpoints de autenticación (muy restrictivo)
  AUTH: {
    windowMs: 15 * 60 * 1000,  // 15 minutos
    maxRequests: 5,             // 5 solicitudes
    skipSuccessfulRequests: false,
    skipFailedRequests: false
  },

  // Para endpoints de creación/edición (moderado)
  WRITE: {
    windowMs: 60 * 1000,        // 1 minuto
    maxRequests: 30,            // 30 solicitudes
    skipSuccessfulRequests: false,
    skipFailedRequests: true
  },

  // Para endpoints de lectura (permisivo)
  READ: {
    windowMs: 60 * 1000,        // 1 minuto
    maxRequests: 100,           // 100 solicitudes
    skipSuccessfulRequests: true,
    skipFailedRequests: true
  },

  // Para endpoints críticos (muy restrictivo)
  CRITICAL: {
    windowMs: 60 * 60 * 1000,  // 1 hora
    maxRequests: 10,            // 10 solicitudes
    skipSuccessfulRequests: false,
    skipFailedRequests: false
  }
};
