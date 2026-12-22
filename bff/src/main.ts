import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { ValidationPipe } from "@nestjs/common";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import * as zlib from "zlib";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Compresión Gzip nativa para respuestas JSON/texto (>1KB) — acelera cargas por internet y móvil
  app.use((req: any, res: any, next: any) => {
    const acceptEncoding = String(req.headers["accept-encoding"] || "");
    if (!acceptEncoding.includes("gzip")) {
      return next();
    }
    const originalSend = res.send.bind(res);
    res.send = (body: any) => {
      if (res.headersSent || res.getHeader("Content-Encoding")) {
        return originalSend(body);
      }
      const buffer = Buffer.isBuffer(body)
        ? body
        : typeof body === "string"
          ? Buffer.from(body)
          : null;
      if (!buffer || buffer.length < 1024) {
        return originalSend(body);
      }
      try {
        const compressed = zlib.gzipSync(buffer, { level: 6 });
        res.setHeader("Content-Encoding", "gzip");
        res.setHeader("Vary", "Accept-Encoding");
        res.setHeader("Content-Length", compressed.length);
        return originalSend(compressed);
      } catch {
        return originalSend(body);
      }
    };
    next();
  });

  const extraOrigins = (process.env.CORS_ORIGINS || "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
  const allowedStaticOrigins = new Set([
    "http://localhost:3001",
    "http://127.0.0.1:3001",
    ...extraOrigins,
  ]);
  const lanOriginRegex =
    /^https?:\/\/(192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+):3001$/;

  app.enableCors({
    origin: (origin, callback) => {
      if (!origin || allowedStaticOrigins.has(origin) || lanOriginRegex.test(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error(`Origen no permitido por CORS: ${origin}`), false);
    },
    credentials: true,
    maxAge: 86400, // Cachea preflight OPTIONS por 24h (elimina 50% de viajes de red)
    allowedHeaders: ["Content-Type", "Authorization", "X-Active-Role-Id"],
  });

  // Configuración de Swagger
  const config = new DocumentBuilder()
    .setTitle("ERP Frutos Secos - BFF API")
    .setDescription("Backend for Frontend - ERP Frutos Secos API Documentation")
    .setVersion("1.0")
    .addTag("auth")
    .addTag("users")
    .addTag("roles")
    .addTag("permissions")
    .addTag("audit")
    .addTag("notifications")
    .addTag("menu")
    .addTag("rbac-menu")
    .addTag("health")
    .addServer("http://localhost:3000")
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup("api/docs", app, document);

  app.useGlobalPipes(new ValidationPipe({ transform: true }));

  await app.listen(3000, "0.0.0.0");
  console.log("API Documentation: http://localhost:3000/api/docs");
  console.log("BFF Server running on http://localhost:3000");
}

bootstrap();
