/**
 * 🔧 CONFIGURACIÓN DE APLICACIÓN - ERP FRUTOS SECOS
 * 
 * Configuración centralizada para el frontend del ERP.
 * Sigue principios SOLID: Single Responsibility Principle
 */

export const appConfig = {
  // 🌐 API Configuration
  api: {
    baseUrl: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000', // BFF Correcto
    timeout: 30000,
    retries: 3,
  },

  // 🥜 Categorías de Frutos Secos
  categories: {
    DLC: 'Dulce de Leche',
    FTS: 'Frutos Secos',
    GLL: 'Galletas',
    MN: 'Maní',
    SNK: 'Snacks',
    TRN: 'Turrones',
    CRL: 'Cereales',
  } as const,

  // 💧 Configuración de Humedad
  humedad: {
    maxSafe: 12, // Máximo seguro en %
    critical: 15, // Nivel crítico en %
    ideal: 8, // Nivel ideal en %
  },

  // 📦 Configuración de Lotes
  lotes: {
    codigoPattern: /^[A-Z]{3}\d{6}$/, // Ej: DLC240324
    minQuantity: 1,
    maxQuantity: 10000,
  },

  // 🛒 Configuración de POS
  pos: {
    itemsPerPage: 12,
    maxItemsInCart: 50,
    defaultCurrency: 'ARS',
  },

  // 🎨 UI Configuration
  ui: {
    itemsPerPage: 10,
    maxItemsPerPage: 100,
    debounceDelay: 300,
  },

  // 🔐 Features Flags
  features: {
    enablePOS: true,
    enableLotes: true,
    enableHumedad: true,
    enableReports: true,
  },
} as const;

export type AppConfig = typeof appConfig;
export type Category = keyof typeof appConfig.categories;
