import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { ConfigModule } from '@nestjs/config';
import { VentasController } from './controllers/ventas.controller';
import { VentasService } from './services/ventas.service';
import { ERPNextClient } from '../../common/clients/erpnext.client';

@Module({
  imports: [HttpModule, ConfigModule],
  controllers: [VentasController],
  providers: [VentasService, ERPNextClient],
  exports: [VentasService],
})
export class VentasModule {}
