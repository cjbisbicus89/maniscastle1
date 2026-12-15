import { Module } from '@nestjs/common';
import { ProductionController } from './controllers/production.controller';
import { ProductionService } from './services/production.service';
import { SharedModule } from '../shared/shared.module';
import { UsersModule } from '../users/users.module';

/**
 * ProductionModule - Módulo de producción
 * 
 * Maneja endpoints específicos del proceso de producción que no están cubiertos por el ResourceController genérico.
 * Los endpoints CRUD estándar para BOM, Work Order, Job Card, Workstation, etc. están manejados por el ResourceController.
 */
@Module({
  imports: [SharedModule, UsersModule],
  controllers: [ProductionController],
  providers: [ProductionService],
  exports: [ProductionService],
})
export class ProductionModule {}
