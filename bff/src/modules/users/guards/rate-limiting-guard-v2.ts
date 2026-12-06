import { Injectable, CanActivate, ExecutionContext, HttpException, HttpStatus } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { CacheService } from '../services/cache.service';

/**
 * Rate Limiting Guard v2 - Simplificado para @UseGuards
 * 
 * Implementación compatible con CanActivate para usar directamente en @UseGuards
 */
export interface RateLimitConfig {
  windowMs: number;        // Ventana de tiempo en milisegundos
  maxRequests: number;     // Máximo de solicitudes permitidas
  keyGenerator?: (req: any) => string;  // Generador de clave personalizado
}

export interface RateLimitInfo {
  totalHits: number;
  remainingHits: number;
  resetTime: Date;
}

@Injectable()
export class RateLimitingGuardV2 implements CanActivate {
  public readonly defaultConfig: RateLimitConfig = {
    windowMs: 15 * 60 * 1000, // 15 minutos
    maxRequests: 100,          // 100 solicitudes por ventana
  };

  public customConfig?: RateLimitConfig;

  constructor(
    public readonly configService: ConfigService,
    public readonly cacheService: CacheService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const response = context.switchToHttp().getResponse();
    
    try {
      const config = this.customConfig || this.defaultConfig;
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

  /**
   * Generar clave única para el rate limiting
   */
  public generateKey(req: any, config: RateLimitConfig): string {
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
  public async incrementCounter(key: string, config: RateLimitConfig): Promise<RateLimitInfo> {
    const now = Date.now();
    const windowStart = now - (now % config.windowMs);
    const windowKey = `${key}:${windowStart}`;

    // Obtener contador actual
    const current = await this.cacheService.get(windowKey) || 0;
    const totalHits = current + 1;

    // Guardar nuevo contador con TTL
    await this.cacheService.set(windowKey, totalHits, Math.ceil(config.windowMs / 1000));

    return {
      totalHits,
      remainingHits: Math.max(0, config.maxRequests - totalHits),
      resetTime: new Date(windowStart + config.windowMs)
    };
  }

  /**
   * Establecer headers de rate limiting en respuesta
   */
  public setRateLimitHeaders(res: any, result: RateLimitInfo, config: RateLimitConfig): void {
    res.setHeader('X-RateLimit-Limit', config.maxRequests);
    res.setHeader('X-RateLimit-Remaining', Math.max(0, result.remainingHits));
    res.setHeader('X-RateLimit-Reset', Math.ceil(result.resetTime.getTime() / 1000));
  }
}

// Factory function para crear guards con configuración personalizada
export function createRateLimitGuard(config: RateLimitConfig) {
  return class extends RateLimitingGuardV2 {
    constructor(
      public configService: ConfigService,
      public cacheService: CacheService,
    ) {
      super(configService, cacheService);
      this.customConfig = config;
    }
    
    // Make private methods public for the exported class
    public generateKey = RateLimitingGuardV2.prototype.generateKey;
    public incrementCounter = RateLimitingGuardV2.prototype.incrementCounter;
    public setRateLimitHeaders = RateLimitingGuardV2.prototype.setRateLimitHeaders;
  };
}
