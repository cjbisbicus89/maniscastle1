import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EventBusService } from '../events/event-bus.service';

@Module({
  imports: [ConfigModule],
  providers: [EventBusService],
  exports: [EventBusService],
})
export class SharedModule {}
