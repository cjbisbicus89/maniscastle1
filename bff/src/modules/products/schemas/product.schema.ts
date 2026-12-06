/**
 * 📦 PRODUCT SCHEMAS - Validación Zod para DTOs de productos
 *
 * IMPORTANTE: Usar Zod para validación de entrada en el BFF.
 * Ver: .cursor/rules/🔵_QUALITY.md
 */

import { z } from 'zod';

export enum ProductCategory {
  Dlc = 'Dlc',
  FtS = 'FtS',
  Gll = 'Gll',
  Mn = 'Mn',
  Snk = 'Snk',
  Trn = 'Trn',
  Crl = 'Crl',
}

export const createProductSchema = z.object({
  erpnextItemCode: z.string()
    .min(1, 'ERPNext item code is required')
    .regex(/^[A-Z]{3}\d{3}$/, 'Code must be format ABC123'),
  name: z.string().min(1, 'Product name is required'),
  category: z.nativeEnum(ProductCategory),
  baseCost: z.number()
    .min(480, 'Base cost must be at least 480')
    .max(25000, 'Base cost must be at most 25000'),
  margin: z.number()
    .min(0.1, 'Margin must be at least 0.1')
    .max(0.8, 'Margin must be at most 0.8'),
  initialStock: z.number().min(0).optional(),
  minStock: z.number().min(1).optional(),
});

export const updateProductSchema = createProductSchema.partial();

export const productIdSchema = z.object({
  id: z.string().uuid('Invalid product ID format'),
});

export const productCodeSchema = z.object({
  code: z.string().min(1, 'Product code is required'),
});

export const stockUpdateSchema = z.object({
  quantity: z.number().refine((val) => !isNaN(val), {
    message: 'Quantity must be a valid number',
  }),
});

// Types inferred from schemas
export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type ProductIdInput = z.infer<typeof productIdSchema>;
export type ProductCodeInput = z.infer<typeof productCodeSchema>;
export type StockUpdateInput = z.infer<typeof stockUpdateSchema>;
