/**
 * 💧 HUMEDAD - ZOD SCHEMAS
 * 
 * Validaciones Zod para el módulo de Humedad.
 * Cumple con estándares 2026: validación estricta obligatoria.
 */

import { z } from 'zod';
import { appConfig } from '@/lib/config/app.config';

// 🔹 Schema para crear Medición de Humedad
export const CreateMedicionSchema = z.object({
  loteId: z
    .string()
    .uuid('ID de lote inválido'),

  humedad: z
    .number()
    .min(0, 'La humedad no puede ser negativa')
    .max(100, 'La humedad no puede superar 100%')
    .refine(
      (val) => Number.isFinite(val) && val === Math.round(val * 10) / 10,
      'La humedad debe tener máximo 1 decimal'
    ),

  temperatura: z
    .number()
    .min(-20, 'Temperatura mínima: -20°C')
    .max(60, 'Temperatura máxima: 60°C')
    .refine(
      (val) => Number.isFinite(val) && val === Math.round(val * 10) / 10,
      'La temperatura debe tener máximo 1 decimal'
    ),

  medidoPor: z
    .string()
    .min(3, 'El nombre debe tener al menos 3 caracteres')
    .max(100, 'El nombre no puede superar 100 caracteres')
    .regex(/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/, 'Solo se permiten letras y espacios'),

  observaciones: z
    .string()
    .max(500, 'Las observaciones no pueden superar 500 caracteres')
    .optional(),
}).refine(
  (data) => {
    // Validación de negocio: si humedad > 12%, observaciones son obligatorias
    if (data.humedad > appConfig.humedad.maxSafe && !data.observaciones) {
      return false;
    }
    return true;
  },
  {
    message: `Observaciones obligatorias cuando humedad > ${appConfig.humedad.maxSafe}%`,
    path: ['observaciones'],
  }
);

// 🔹 Tipo inferido del schema
export type CreateMedicionFormData = z.infer<typeof CreateMedicionSchema>;
