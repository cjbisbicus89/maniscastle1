import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { HealthService } from './health.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @ApiOperation({ summary: 'Check system health' })
  @ApiResponse({ status: 200, description: 'System is healthy' })
  async check() {
    return this.healthService.check();
  }

  @Get('database')
  @ApiOperation({ summary: 'Check database connection' })
  @ApiResponse({ status: 200, description: 'Database is connected' })
  async checkDatabase() {
    return this.healthService.checkDatabase();
  }

  @Get('nats')
  @ApiOperation({ summary: 'Check NATS connection' })
  @ApiResponse({ status: 200, description: 'NATS is connected' })
  async checkNats() {
    return this.healthService.checkNats();
  }

  @Get('erpnext')
  @ApiOperation({ summary: 'Check ERPNext connection' })
  @ApiResponse({ status: 200, description: 'ERPNext is accessible' })
  async checkErpNext() {
    return this.healthService.checkErpNext();
  }
}
