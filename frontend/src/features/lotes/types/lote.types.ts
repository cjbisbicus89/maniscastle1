/**
 * 🥜 LOTES - TYPE DEFINITIONS
 * 
 * Definiciones de tipos para el módulo de Lotes.
 * Alineado con los contratos del NestJS BFF.
 */

import { Category } from '@/lib/config/app.config';

// 🔹 Estado del Lote
export enum LoteEstado {
  ACTIVO = 'activo',
  PROCESADO = 'procesado',
  ARCHIVADO = 'archivado',
}

// 🔹 Tipo de Lote
export enum LoteTipo {
  PRODUCCION = 'produccion',
  PRUEBA = 'prueba',
  DEVOLUCION = 'devolucion',
}

// 🔹 Entidad Lote
export interface Lote {
  id: string;
  codigo: string;
  categoria: Category;
  tipo: LoteTipo;
  estado: LoteEstado;
  cantidad: number; // en kg
  humedad: number; // en %
  temperatura: number; // en °C
  fechaIngreso: string; // ISO date
  fechaVencimiento: string; // ISO date
  proveedor?: string;
  observaciones?: string;
  createdAt: string;
  updatedAt: string;
}

// 🔹 DTO para crear Lote
export interface CreateLoteDto {
  codigo: string;
  categoria: Category;
  tipo: LoteTipo;
  cantidad: number;
  humedad: number;
  temperatura: number;
  fechaIngreso: string;
  fechaVencimiento: string;
  proveedor?: string;
  observaciones?: string;
}

// 🔹 DTO para actualizar Lote
export interface UpdateLoteDto {
  cantidad?: number;
  humedad?: number;
  temperatura?: number;
  estado?: LoteEstado;
  observaciones?: string;
}

// 🔹 Filtros para búsqueda de Lotes
export interface LoteFilters {
  categoria?: Category;
  tipo?: LoteTipo;
  estado?: LoteEstado;
  fechaDesde?: string;
  fechaHasta?: string;
  search?: string;
}

// 🔹 Estadísticas de Lotes
export interface LoteStats {
  totalLotes: number;
  totalKg: number;
  promedioHumedad: number;
  lotesCriticos: number; // humedad > 12%
  porCategoria: Record<Category, number>;
}
