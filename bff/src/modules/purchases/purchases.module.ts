import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PurchasesController } from './purchases.controller';
import { PurchasesService } from './purchases.service';
import { ErpNextClientService } from '../users/erpnext/erpnext-client.service';

@Module({
  imports: [ConfigModule],
  controllers: [PurchasesController],
  providers: [PurchasesService, ErpNextClientService],
  exports: [PurchasesService],
})
export class PurchasesModule {}
