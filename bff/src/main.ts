import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { ValidationPipe } from "@nestjs/common";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  
  app.enableCors({
    origin: ["http://localhost:3001"],
    credentials: true,
    allowedHeaders: ["Content-Type", "Authorization", "X-Active-Role-Id"],
  });
  
  // Configuración de Swagger
  const config = new DocumentBuilder()
    .setTitle('ERP Frutos Secos - BFF API')
    .setDescription('Backend for Frontend - ERP Frutos Secos API Documentation')
    .setVersion('1.0')
    .addTag('auth')
    .addTag('users')
    .addTag('roles')
    .addTag('permissions')
    .addTag('audit')
    .addTag('menu')
    .addTag('rbac-menu')
    .addTag('health')
    .addServer('http://localhost:3000')
    .build();
  
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);
  
  app.useGlobalPipes(new ValidationPipe({ transform: true }));
  
  await app.listen(3000, "0.0.0.0");
  console.log("API Documentation: http://localhost:3000/api/docs");
  console.log("BFF Server running on http://localhost:3000");
}

bootstrap();
