/**
 * 🔐 AUTH SCHEMAS - Validaciones Zod
 * 
 * Schemas de validación para autenticación.
 * Cumple con estándares SOLID 2026.
 */

import { z } from 'zod';

// 🔹 LOGIN SCHEMA
export const LoginSchema = z.object({
  email: z
    .string()
    .min(1, 'Usuario es requerido')
    .trim(),
  
  password: z
    .string()
    .min(1, 'Contraseña es requerida'),
});

export type LoginFormData = z.infer<typeof LoginSchema>;

// 🔹 SIGNUP SCHEMA
export const SignUpSchema = z.object({
  email: z
    .string()
    .min(1, 'Email es requerido')
    .email('Email inválido')
    .toLowerCase()
    .trim(),
  
  password: z
    .string()
    .min(8, 'Password debe tener mínimo 8 caracteres')
    .regex(/[A-Z]/, 'Password debe tener al menos una mayúscula')
    .regex(/[0-9]/, 'Password debe tener al menos un número')
    .regex(/[!@#$%^&*]/, 'Password debe tener al menos un carácter especial (!@#$%^&*)'),
  
  confirmPassword: z
    .string()
    .min(1, 'Debe confirmar el password'),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'Los passwords no coinciden',
  path: ['confirmPassword'],
});

export type SignUpFormData = z.infer<typeof SignUpSchema>;

// 🔹 REFRESH TOKEN SCHEMA
export const RefreshTokenSchema = z.object({
  refreshToken: z
    .string()
    .min(1, 'Refresh token es requerido'),
});

export type RefreshTokenData = z.infer<typeof RefreshTokenSchema>;

// 🔹 RESPONSE SCHEMAS (para validar respuestas del BFF)
export const UserSchema = z.object({
  email: z.string().min(1),
  fullName: z.string().min(1),
  image: z.string().optional(),
  erpnextSid: z.string().min(1),
  lastLogin: z.string().optional(),
});

export const AuthTokensSchema = z.object({
  accessToken: z.string().min(1),
  expiresIn: z.number().positive(),
});

export const LoginResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    accessToken: z.string().min(1),
    expiresIn: z.number().positive(),
    user: UserSchema,
  }),
});

export const MeResponseSchema = z.object({
  success: z.literal(true),
  data: UserSchema,
});

export const RefreshResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    accessToken: z.string().min(1),
    expiresIn: z.number().positive(),
  }),
});

export const LogoutResponseSchema = z.object({
  success: z.literal(true),
  message: z.string(),
});

// 🔹 ERROR RESPONSE SCHEMA
export const AuthErrorResponseSchema = z.object({
  success: z.literal(false),
  error: z.object({
    code: z.enum(['INVALID_CREDENTIALS', 'USER_NOT_FOUND', 'TOKEN_EXPIRED', 'UNAUTHORIZED']),
    message: z.string(),
  }),
});
