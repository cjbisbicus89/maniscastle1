import { Module } from '@nestjs/common';
import { ResourceController } from './resource.controller';
import { ResourceService } from './resource.service';
import { UsersModule } from '../users/users.module';
import { EmailModule } from '../email/email.module';

/**
 * ResourceModule - Módulo para manejo genérico de recursos ERPNext
 * 
 * Provee endpoints CRUD para:
 * - Purchase Order
 * - Purchase Receipt
 * - Quality Inspection
 * - Batch
 * - Stock Entry
 */
@Module({
  imports: [UsersModule, EmailModule],
  controllers: [ResourceController],
  providers: [ResourceService],
  exports: [ResourceService],
})
export class ResourceModule {}
