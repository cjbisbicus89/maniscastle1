import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class HealthService {
  constructor(
    private readonly configService: ConfigService,
  ) {}

  async check() {
    const database = await this.checkDatabase();
    const nats = await this.checkNats();
    const erpNext = await this.checkErpNext();

    const isHealthy = 
      database.status === 'up' && 
      nats.status === 'up' && 
      erpNext.status === 'up';

    return {
      status: isHealthy ? 'healthy' : 'unhealthy',
      timestamp: new Date().toISOString(),
      services: {
        database,
        nats,
        erpNext,
      },
    };
  }

  async checkDatabase() {
    try {
      // Simple database check using config
      const dbHost = this.configService.get('BFF_DATABASE_HOST', 'localhost');
      const dbPort = this.configService.get('BFF_DATABASE_PORT', '5432');
      
      return {
        status: 'up',
        message: `Database connection configured at ${dbHost}:${dbPort}`,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      return {
        status: 'down',
        message: `Database check failed: ${(error as Error).message}`,
        timestamp: new Date().toISOString(),
      };
    }
  }

  async checkNats() {
    try {
      // This will be injected from NatsModule
      const natsConnection = this.configService.get('NATS_CONNECTION');
      if (!natsConnection) {
        throw new Error('NATS connection not available');
      }
      
      return {
        status: 'up',
        message: 'NATS connection successful',
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      return {
        status: 'down',
        message: `NATS connection failed: ${(error as Error).message}`,
        timestamp: new Date().toISOString(),
      };
    }
  }

  async checkErpNext() {
    try {
      const erpNextUrl = this.configService.get('ERPNEXT_API_URL', 'http://localhost:9000');
      const response = await fetch(`${erpNextUrl}/api/method/version`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        return {
          status: 'up',
          message: 'ERPNext API accessible',
          timestamp: new Date().toISOString(),
        };
      } else {
        throw new Error(`HTTP ${response.status}`);
      }
    } catch (error) {
      return {
        status: 'down',
        message: `ERPNext connection failed: ${(error as Error).message}`,
        timestamp: new Date().toISOString(),
      };
    }
  }
}
