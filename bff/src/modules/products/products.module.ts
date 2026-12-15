import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProductsService } from './products.service';
import { ProductsController } from './products.controller';
import { Product } from './entities/product.entity';
import { EventEmitterModule } from '@nestjs/event-emitter';
// import { ProductsTestsModule } from './tests/products.tests.module'; 

@Module({
  imports: [
    TypeOrmModule.forFeature([Product]),
    EventEmitterModule.forRoot()
  ],
  controllers: [ProductsController],
  providers: [ProductsService],
  exports: [ProductsService],
})
export class ProductsModule {}
