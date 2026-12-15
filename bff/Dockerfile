# 🔧 NestJS BFF Dockerfile (Precompiled Fast Startup)
FROM node:18-alpine

WORKDIR /app

# Copiar package files y configuración de compilación
COPY package*.json ./
COPY nest-cli.json ./
COPY tsconfig*.json ./

# Instalar dependencias
RUN npm ci

# Copiar código fuente y precompilar TypeScript en build-time (~2s de arranque)
COPY . .
RUN npm run build

# Exponer puerto
EXPOSE 3000

# Arrancar directamente desde JavaScript compilado
CMD ["sh", "-c", "if [ -f dist/src/main.js ]; then exec node dist/src/main.js; else exec node dist/main.js; fi"]
