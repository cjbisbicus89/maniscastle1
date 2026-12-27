import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { ConfigModule } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InventoryController } from './inventory.controller';
import { InventoryService } from './inventory.service';
import { DeliveryRoutesController } from './delivery-routes.controller';
import { DeliveryRoutesService } from './delivery-routes.service';
import { DeliveryRouteEntity } from './entities/delivery-route.entity';
import { DispatchAssignmentEntity } from './entities/dispatch-assignment.entity';
import { ERPNextClient } from '../../common/clients/erpnext.client';

@Module({
  imports: [
    HttpModule,
    ConfigModule,
    EventEmitterModule.forRoot(),
    TypeOrmModule.forFeature([DeliveryRouteEntity, DispatchAssignmentEntity]),
  ],
  controllers: [InventoryController, DeliveryRoutesController],
  providers: [InventoryService, DeliveryRoutesService, ERPNextClient],
  exports: [InventoryService, DeliveryRoutesService],
})
export class InventoryModule {}
