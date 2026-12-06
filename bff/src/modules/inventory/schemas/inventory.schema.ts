/**
 * 📦 INVENTORY SCHEMAS - Validación Zod para movimientos de inventario
 *
 * IMPORTANTE: Usar Zod para validación de entrada en el BFF.
 * Ver: .cursor/rules/🔵_QUALITY.md
 */

import { z } from 'zod';

export const inventoryMovementSchema = z.object({
  productId: z.string().uuid('Invalid product ID format'),
  quantity: z.number().refine((val) => !isNaN(val), {
    message: 'Quantity must be a valid number',
  }),
  type: z.enum(['in', 'out', 'adjustment']),
  reason: z.string().min(1, 'Reason is required'),
  timestamp: z.date().optional(),
});

export const mermaCalculationSchema = z.object({
  expectedQuantity: z.number().min(0, 'Expected quantity must be non-negative'),
  actualQuantity: z.number().min(0, 'Actual quantity must be non-negative'),
});

export const productIdParamSchema = z.object({
  productId: z.string().uuid('Invalid product ID format'),
});

// Types inferred from schemas
export type InventoryMovementInput = z.infer<typeof inventoryMovementSchema>;
export type MermaCalculationInput = z.infer<typeof mermaCalculationSchema>;
export type ProductIdParamInput = z.infer<typeof productIdParamSchema>;
