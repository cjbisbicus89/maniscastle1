# 🔧 NestJS BFF Dockerfile (Dev Mode)
FROM node:18-alpine

WORKDIR /app

# Copiar package files
COPY package*.json ./
COPY nest-cli.json ./
COPY tsconfig*.json ./

# Instalar todas las dependencias (incluyendo devDependencies)
RUN npm ci

# Copiar código fuente
COPY . .

# Exponer puerto
EXPOSE 3000

# Dev mode: compile from source (compatible with volume mount)
CMD ["npx", "nest", "start"]
