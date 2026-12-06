import { Module } from "@nestjs/common";
import { HttpModule } from "@nestjs/axios";
import { ConfigModule } from "@nestjs/config";
import { AuthModule } from "./modules/auth/auth.module";
import { UsersModule } from "./modules/users/users.module";
import { HealthModule } from "./modules/health/health.module";
import { ResourceModule } from "./modules/resource/resource.module";
import { ProductionModule } from "./modules/production/production.module";
import { InventoryModule } from "./modules/inventory/inventory.module";
import { VentasModule } from "./modules/ventas/ventas.module";
import { PurchasesModule } from "./modules/purchases/purchases.module";
import { EmailModule } from "./modules/email/email.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env.local',
    }),
    HttpModule,
    AuthModule,
    UsersModule,
    HealthModule,
    ResourceModule,
    ProductionModule,
    InventoryModule,
    VentasModule,
    PurchasesModule,
    EmailModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}