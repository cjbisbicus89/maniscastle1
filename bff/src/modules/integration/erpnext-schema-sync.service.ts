import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ErpNextClientService } from '../users/erpnext/erpnext-client.service';
import { EventBusService } from '../events/event-bus.service';
import { CacheService } from '../users/services/cache.service';

@Injectable()
export class ErpnextSchemaSyncService {
  private readonly logger = new Logger(ErpnextSchemaSyncService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly erpNextClient: ErpNextClientService,
    private readonly eventBus: EventBusService,
    private readonly cacheService: CacheService,
  ) {}

  async syncSchema(): Promise<boolean> {
    this.logger.log('Syncing ERPNext schema');
    return true;
  }
}
