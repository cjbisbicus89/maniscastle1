/**
 * 🔐 AUTH SCHEMAS - Validación Zod para autenticación
 *
 * IMPORTANTE: Usar Zod para validación de entrada en el BFF.
 * Ver: .cursor/rules/🔵_QUALITY.md
 */

import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string()
    .email('Invalid email format')
    .min(1, 'Email is required'),
  password: z.string()
    .min(1, 'Password is required')
    .min(6, 'Password must be at least 6 characters'),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

export const userEmailSchema = z.object({
  email: z.string().email('Invalid email format'),
});

// Types inferred from schemas
export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;
export type UserEmailInput = z.infer<typeof userEmailSchema>;
