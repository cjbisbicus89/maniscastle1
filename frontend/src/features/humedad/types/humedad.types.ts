/**
 * 💧 HUMEDAD - TYPE DEFINITIONS
 * 
 * Definiciones de tipos para el módulo de Humedad.
 * Monitoreo y alertas de humedad en lotes.
 */

import { Category } from '@/lib/config/app.config';

// 🔹 Nivel de Alerta
export enum AlertLevel {
  NORMAL = 'normal',
  WARNING = 'warning',
  CRITICAL = 'critical',
}

// 🔹 Medición de Humedad
export interface HumedadMedicion {
  id: string;
  loteId: string;
  loteCodigo: string;
  categoria: Category;
  humedad: number; // en %
  temperatura: number; // en °C
  alertLevel: AlertLevel;
  medidoPor: string;
  observaciones?: string;
  createdAt: string;
}

// 🔹 DTO para crear Medición
export interface CreateMedicionDto {
  loteId: string;
  humedad: number;
  temperatura: number;
  medidoPor: string;
  observaciones?: string;
}

// 🔹 Alerta de Humedad
export interface HumedadAlert {
  id: string;
  loteId: string;
  loteCodigo: string;
  categoria: Category;
  humedadActual: number;
  humedadMaxima: number;
  nivel: AlertLevel;
  mensaje: string;
  resuelta: boolean;
  createdAt: string;
  resolvedAt?: string;
}

// 🔹 Estadísticas de Humedad
export interface HumedadStats {
  promedioGeneral: number;
  lotesNormales: number;
  lotesWarning: number;
  lotesCriticos: number;
  porCategoria: Record<Category, {
    promedio: number;
    min: number;
    max: number;
    count: number;
  }>;
  tendencia: 'subiendo' | 'bajando' | 'estable';
}

// 🔹 Histórico de Humedad
export interface HumedadHistorico {
  fecha: string;
  promedio: number;
  minimo: number;
  maximo: number;
  mediciones: number;
}
