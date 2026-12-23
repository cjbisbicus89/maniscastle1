import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EmailService } from './email.service';
import { EmailController } from './email.controller';
import { EmailConfigEntity } from './entities/email-config.entity';
import { EmailLogEntity } from './entities/email-log.entity';
import { InventoryModule } from '../inventory/inventory.module';

@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([EmailConfigEntity, EmailLogEntity]),
    InventoryModule,
  ],
  controllers: [EmailController],
  providers: [EmailService],
  exports: [EmailService],
})
export class EmailModule {}
