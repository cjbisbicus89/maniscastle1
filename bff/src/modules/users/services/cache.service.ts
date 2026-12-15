import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ErpNextClientService } from '../erpnext/erpnext-client.service';

@Injectable()
export class CacheService {
  private readonly logger = new Logger(CacheService.name);
  private readonly defaultTTL: number;
  private readonly keyPrefix: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly erpNextClient: ErpNextClientService
  ) {
    this.defaultTTL = this.configService.get<number>('CACHE_TTL', 3600);
    this.keyPrefix = this.configService.get<string>('CACHE_KEY_PREFIX', 'erp:');
  }

  /**
   * Obtener valor del cache usando ERPNext
   */
  async get(key: string): Promise<any> {
    try {
      const cacheKey = `${this.keyPrefix}${key}`;
      
      // Usar ERPNext para obtener del cache
      const result = await this.erpNextClient.call('frappe.cache.get', { key: cacheKey });
      
      if (result.data) {
        this.logger.log(`Cache hit for key: ${key}`);
        return JSON.parse(result.data);
      }
      
      this.logger.log(`Cache miss for key: ${key}`);
      return null;
    } catch (error) {
      this.logger.error(`Error getting cache for key ${key}:`, error);
      return null;
    }
  }

  /**
   * Establecer valor en cache usando ERPNext
   */
  async set(key: string, value: any, ttl?: number): Promise<void> {
    try {
      const cacheKey = `${this.keyPrefix}${key}`;
      const serializedValue = JSON.stringify(value);
      const expiry = ttl || this.defaultTTL;
      
      // Usar ERPNext para establecer en cache
      await this.erpNextClient.call('frappe.cache.set', {
        key: cacheKey,
        value: serializedValue,
        expiry: expiry
      });
      
      this.logger.log(`Cache set for key: ${key}, TTL: ${expiry}s`);
    } catch (error) {
      this.logger.error(`Error setting cache for key ${key}:`, error);
    }
  }

  /**
   * Eliminar valor del cache usando ERPNext
   */
  async delete(key: string): Promise<void> {
    try {
      const cacheKey = `${this.keyPrefix}${key}`;
      
      // Usar ERPNext para eliminar del cache
      await this.erpNextClient.call('frappe.cache.delete', { key: cacheKey });
      
      this.logger.log(`Cache deleted for key: ${key}`);
    } catch (error) {
      this.logger.error(`Error deleting cache for key ${key}:`, error);
    }
  }

  /**
   * Limpiar todo el cache usando ERPNext
   */
  async clear(): Promise<void> {
    try {
      // Usar ERPNext para limpiar cache
      await this.erpNextClient.call('frappe.cache.clear');
      
      this.logger.log('Cache cleared');
    } catch (error) {
      this.logger.error('Error clearing cache:', error);
    }
  }

  /**
   * Verificar si existe una clave en cache
   */
  async exists(key: string): Promise<boolean> {
    try {
      const cacheKey = `${this.keyPrefix}${key}`;
      
      // Usar ERPNext para verificar existencia
      const result = await this.erpNextClient.call('frappe.cache.exists', { key: cacheKey });
      
      return result.data || false;
    } catch (error) {
      this.logger.error(`Error checking cache existence for key ${key}:`, error);
      return false;
    }
  }

  /**
   * Establecer valor con expiración usando ERPNext
   */
  async setWithExpiry(key: string, value: any, seconds: number): Promise<void> {
    await this.set(key, value, seconds);
  }

  /**
   * Incrementar valor numérico usando ERPNext
   */
  async increment(key: string, amount: number = 1): Promise<number> {
    try {
      const cacheKey = `${this.keyPrefix}${key}`;
      
      // Usar ERPNext para incrementar
      const result = await this.erpNextClient.call('frappe.cache.incr', {
        key: cacheKey,
        amount: amount
      });
      
      return result.data || 0;
    } catch (error) {
      this.logger.error(`Error incrementing cache for key ${key}:`, error);
      return 0;
    }
  }

  /**
   * Decrementar valor numérico usando ERPNext
   */
  async decrement(key: string, amount: number = 1): Promise<number> {
    try {
      const cacheKey = `${this.keyPrefix}${key}`;
      
      // Usar ERPNext para decrementar
      const result = await this.erpNextClient.call('frappe.cache.decr', {
        key: cacheKey,
        amount: amount
      });
      
      return result.data || 0;
    } catch (error) {
      this.logger.error(`Error decrementing cache for key ${key}:`, error);
      return 0;
    }
  }

  async getUser(email: string): Promise<any | null> {
    return this.get(`user:${email}`);
  }

  async setUser(email: string, user: any, ttl?: number): Promise<void> {
    await this.set(`user:${email}`, user, ttl || this.defaultTTL);
  }

  async getRole(name: string): Promise<any | null> {
    return this.get(`role:${name}`);
  }

  async setRole(name: string, role: any, ttl?: number): Promise<void> {
    await this.set(`role:${name}`, role, ttl || this.defaultTTL);
  }

  /**
   * Health check del cache usando ERPNext
   */
  async healthCheck(): Promise<{ status: 'healthy' | 'degraded' | 'unhealthy'; cache: boolean; latency?: number }> {
    try {
      const startTime = Date.now();
      
      // Usar ERPNext para verificar el cache
      await this.erpNextClient.call('frappe.cache.ping');
      
      const latency = Date.now() - startTime;
      
      return { 
        status: 'healthy', 
        cache: true, 
        latency 
      };
    } catch (error) {
      this.logger.error('Cache health check failed:', error);
      return { 
        status: 'degraded', 
        cache: false 
      };
    }
  }
}
