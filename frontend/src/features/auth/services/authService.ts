/**
 * 🔐 AUTH SERVICE - Servicio de autenticación
 * 
 * Infrastructure Layer - Llamadas al BFF.
 * Cumple con Clean Architecture.
 */

import { apiClient } from '@/lib/api/client';
import type {
  LoginCredentials,
  LoginResponse,
  LogoutResponse,
  MeResponse,
  RefreshResponse,
  User,
} from '../types/auth.types';
import {
  LoginResponseSchema,
  LogoutResponseSchema,
  MeResponseSchema,
  RefreshResponseSchema,
} from '../schemas/auth.schema';

const AUTH_ENDPOINTS = {
  LOGIN: '/auth/login', // BFF Correcto
  LOGOUT: '/auth/logout', // BFF Correcto
  ME: '/auth/me', // BFF Correcto
  REFRESH: '/auth/refresh',
} as const;

// 🔹 LOGIN - Estándar BFF
export const login = async (credentials: LoginCredentials): Promise<LoginResponse> => {
  const response = await apiClient.post<LoginResponse>(
    AUTH_ENDPOINTS.LOGIN,
    credentials
  );

  // Validar respuesta con Zod
  const validated = LoginResponseSchema.parse(response.data);
  return validated;
};

// 🔹 LOGOUT
export const logout = async (): Promise<LogoutResponse> => {
  const response = await apiClient.post<LogoutResponse>(AUTH_ENDPOINTS.LOGOUT);

  // Validar respuesta con Zod
  const validated = LogoutResponseSchema.parse(response.data);
  return validated;
};

// 🔹 GET CURRENT USER
export const getCurrentUser = async (): Promise<User> => {
  const response = await apiClient.get<MeResponse>(AUTH_ENDPOINTS.ME);

  // Validar respuesta con Zod
  const validated = MeResponseSchema.parse(response.data);
  return validated.data;
};

// 🔹 REFRESH TOKEN
export const refreshAccessToken = async (refreshToken: string): Promise<RefreshResponse> => {
  const response = await apiClient.post<RefreshResponse>(
    AUTH_ENDPOINTS.REFRESH,
    { refreshToken }
  );

  // Validar respuesta con Zod
  const validated = RefreshResponseSchema.parse(response.data);
  return validated;
};

// 🔹 AUTH SERVICE OBJECT (para inyección de dependencias)
export const authService = {
  login,
  logout,
  getCurrentUser,
  refreshAccessToken,
};
