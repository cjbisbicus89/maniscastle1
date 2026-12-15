import { Module } from '@nestjs/common';
import { CacheService } from '../users/services/cache.service';

@Module({
  providers: [CacheService],
  exports: [CacheService],
})
export class CommonModule {}
