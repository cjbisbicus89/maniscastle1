import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { ConfigModule } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { InventoryController } from './inventory.controller';
import { InventoryService } from './inventory.service';
import { ERPNextClient } from '../../common/clients/erpnext.client';

@Module({
  imports: [HttpModule, ConfigModule, EventEmitterModule.forRoot()],
  controllers: [InventoryController],
  providers: [InventoryService, ERPNextClient],
  exports: [InventoryService],
})
export class InventoryModule {}
