import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { ValidationPipe } from "@nestjs/common";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import * as zlib from "zlib";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Ocultar cabecera de tecnología subyacente (Express)
  const expressApp = app.getHttpAdapter().getInstance();
  if (typeof expressApp?.disable === "function") {
    expressApp.disable("x-powered-by");
  }

  // Cabeceras HTTP de seguridad (protección XSS, clickjacking, MIME sniffing)
  app.use((_req: any, res: any, next: any) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("X-XSS-Protection", "1; mode=block");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(self), microphone=(), geolocation=()");
    next();
  });

  // Rate Limiting global por IP en memoria (anti fuerza bruta y anti abuso)
  const rateBuckets = new Map<string, { count: number; resetAt: number }>();
  const WINDOW_MS = 60_000;
  setInterval(() => {
    const now = Date.now();
    for (const [k, v] of rateBuckets.entries()) {
      if (v.resetAt <= now) rateBuckets.delete(k);
    }
  }, WINDOW_MS).unref();

  app.use((req: any, res: any, next: any) => {
    if (req.method === "OPTIONS" || req.path === "/health") {
      return next();
    }
    const rawIp =
      (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
      req.ip ||
      req.socket?.remoteAddress ||
      "unknown";
    const isAuthSensitive =
      typeof req.path === "string" &&
      (req.path.startsWith("/auth/login") ||
        req.path.startsWith("/auth/forgot-password") ||
        req.path.startsWith("/auth/reset-password"));
    const limit = isAuthSensitive ? 20 : 400;
    const bucketKey = `${isAuthSensitive ? "auth" : "api"}:${rawIp}`;
    const now = Date.now();
    const current = rateBuckets.get(bucketKey);

    if (!current || current.resetAt <= now) {
      rateBuckets.set(bucketKey, { count: 1, resetAt: now + WINDOW_MS });
      return next();
    }

    current.count += 1;
    if (current.count > limit) {
      const retrySec = Math.max(1, Math.ceil((current.resetAt - now) / 1000));
      res.setHeader("Retry-After", String(retrySec));
      return res.status(429).json({
        statusCode: 429,
        message: "Demasiadas solicitudes desde esta dirección IP. Intenta nuevamente en unos segundos.",
      });
    }
    return next();
  });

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

  // Swagger solo habilitado en desarrollo (oculto automáticamente en NODE_ENV=production)
  const isProd = process.env.NODE_ENV === "production";
  const enableSwagger = !isProd || process.env.ENABLE_SWAGGER === "true";
  if (enableSwagger) {
    const config = new DocumentBuilder()
      .setTitle("Mani's Castle ERP - BFF API")
      .setDescription("Backend for Frontend - Mani's Castle ERP API Documentation")
      .setVersion("1.0")
      .addBearerAuth()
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
  }

  app.useGlobalPipes(new ValidationPipe({ transform: true }));

  await app.listen(3000, "0.0.0.0");
  if (enableSwagger) {
    console.log("API Documentation: http://localhost:3000/api/docs");
  }
  console.log("BFF Server running on http://localhost:3000");
}

bootstrap();
