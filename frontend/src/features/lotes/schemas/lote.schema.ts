/**
 * 🥜 LOTES - ZOD SCHEMAS
 * 
 * Validaciones Zod para el módulo de Lotes.
 * Cumple con estándares 2026: validación estricta obligatoria.
 */

import { z } from 'zod';
import { appConfig } from '@/lib/config/app.config';

// 🔹 Schema para crear Lote
export const CreateLoteSchema = z.object({
  codigo: z
    .string()
    .min(9, 'El código debe tener 9 caracteres')
    .max(9, 'El código debe tener 9 caracteres')
    .regex(
      appConfig.lotes.codigoPattern,
      'Formato inválido. Debe ser: ABC240324 (3 letras + 6 dígitos)'
    ),

  categoria: z.enum(['DLC', 'FTS', 'GLL', 'MN', 'SNK', 'TRN', 'CRL'], {
    message: 'Categoría inválida',
  }),

  tipo: z.enum(['produccion', 'prueba', 'devolucion'], {
    message: 'Tipo de lote inválido',
  }),

  cantidad: z
    .number()
    .min(appConfig.lotes.minQuantity, `Cantidad mínima: ${appConfig.lotes.minQuantity} kg`)
    .max(appConfig.lotes.maxQuantity, `Cantidad máxima: ${appConfig.lotes.maxQuantity} kg`)
    .positive('La cantidad debe ser positiva'),

  humedad: z
    .number()
    .min(0, 'La humedad no puede ser negativa')
    .max(100, 'La humedad no puede superar 100%')
    .refine(
      (val) => val <= appConfig.humedad.critical,
      `Humedad crítica: máximo ${appConfig.humedad.critical}%`
    ),

  temperatura: z
    .number()
    .min(-20, 'Temperatura mínima: -20°C')
    .max(60, 'Temperatura máxima: 60°C'),

  fechaIngreso: z
    .string()
    .datetime({ message: 'Fecha de ingreso inválida' })
    .refine(
      (date) => new Date(date) <= new Date(),
      'La fecha de ingreso no puede ser futura'
    ),

  fechaVencimiento: z
    .string()
    .datetime({ message: 'Fecha de vencimiento inválida' })
    .refine(
      (date) => new Date(date) > new Date(),
      'La fecha de vencimiento debe ser futura'
    ),

  proveedor: z
    .string()
    .min(3, 'El nombre del proveedor debe tener al menos 3 caracteres')
    .max(100, 'El nombre del proveedor no puede superar 100 caracteres')
    .optional(),

  observaciones: z
    .string()
    .max(500, 'Las observaciones no pueden superar 500 caracteres')
    .optional(),
}).refine(
  (data) => new Date(data.fechaVencimiento) > new Date(data.fechaIngreso),
  {
    message: 'La fecha de vencimiento debe ser posterior a la fecha de ingreso',
    path: ['fechaVencimiento'],
  }
);

// 🔹 Schema para actualizar Lote
export const UpdateLoteSchema = z.object({
  cantidad: z
    .number()
    .min(appConfig.lotes.minQuantity)
    .max(appConfig.lotes.maxQuantity)
    .positive()
    .optional(),

  humedad: z
    .number()
    .min(0)
    .max(100)
    .optional(),

  temperatura: z
    .number()
    .min(-20)
    .max(60)
    .optional(),

  estado: z.enum(['activo', 'procesado', 'archivado'], {
    message: 'Estado inválido',
  }).optional(),

  observaciones: z
    .string()
    .max(500)
    .optional(),
});

// 🔹 Tipos inferidos de los schemas
export type CreateLoteFormData = z.infer<typeof CreateLoteSchema>;
export type UpdateLoteFormData = z.infer<typeof UpdateLoteSchema>;
