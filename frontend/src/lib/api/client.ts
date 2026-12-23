/**
 * 🌐 API CLIENT - NESTJS BFF CONNECTION
 * 
 * Cliente HTTP para comunicación con NestJS BFF.
 * Implementa Circuit Breaker pattern y manejo de errores robusto.
 * Incluye manejo automático de sesiones expiradas (401).
 */

import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios';
import { appConfig } from '@/lib/config/app.config';
import { sessionManager } from '@/lib/auth/session-manager';

// 🔹 Tipos para respuestas de API
export interface ApiResponse<T> {
  data: T;
  message?: string;
  statusCode: number;
}

export interface ApiError {
  message: string;
  statusCode: number;
  error?: string;
  locked?: boolean;
  remainingAttempts?: number;
  failedAttempts?: number;
  maxAttempts?: number;
  remainingMinutes?: number;
  lockedUntil?: string;
}

// 🔹 Resolución dinámica de URL del BFF (soporta localhost y red Wi-Fi privada LAN)
export const resolveApiBaseUrl = (): string => {
  const configured = appConfig.api.baseUrl;
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    const isLanHost =
      host !== 'localhost' &&
      host !== '127.0.0.1' &&
      /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[0-1])\.)/.test(host);
    if (
      isLanHost &&
      (!configured || configured.includes('localhost') || configured.includes('127.0.0.1'))
    ) {
      return `${window.location.protocol}//${host}:3000`;
    }
  }
  return configured;
};

// 🔹 Configuración del cliente Axios
const createApiClient = (): AxiosInstance => {
  const client = axios.create({
    baseURL: appConfig.api.baseUrl,
    timeout: appConfig.api.timeout,
    headers: {
      'Content-Type': 'application/json',
    },
  });

  // 🔹 Request Interceptor - Agregar token de autenticación y resolver host LAN
  client.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
      if (typeof window !== 'undefined') {
        config.baseURL = resolveApiBaseUrl();
        const token = localStorage.getItem('auth_access_token');
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        const activeRoleId = localStorage.getItem('erp_active_role_id');
        if (activeRoleId) {
          config.headers['X-Active-Role-Id'] = activeRoleId;
        }
      }
      return config;
    },
    (error: AxiosError) => {
      return Promise.reject(error);
    }
  );

  // 🔹 Response Interceptor - Manejo de errores
  client.interceptors.response.use(
    (response) => {
      return response;
    },
    async (error: AxiosError<any>) => {
      if (error.response) {
        const rawData = error.response.data || {};
        const parsedMessage = Array.isArray(rawData.message)
          ? rawData.message.join('. ')
          : rawData.message || 'Error en el servidor';

        const apiError: ApiError = {
          message: parsedMessage,
          statusCode: error.response.status,
          error: rawData.error,
          locked: rawData.locked,
          remainingAttempts: rawData.remainingAttempts,
          failedAttempts: rawData.failedAttempts,
          maxAttempts: rawData.maxAttempts,
          remainingMinutes: rawData.remainingMinutes,
          lockedUntil: rawData.lockedUntil,
        };

        const requestUrl = error.config?.url || '';
        const isPublicAuthRoute =
          requestUrl.includes('/auth/login') ||
          requestUrl.includes('/auth/forgot-password') ||
          requestUrl.includes('/auth/reset-password');

        // Manejo específico por código de estado
        switch (error.response.status) {
          case 401:
            if (!isPublicAuthRoute) {
              // 🔐 Sesión expirada - Manejar automáticamente solo fuera del login
              console.error('🔐 401 Unauthorized - Sesión expirada');
              await sessionManager.handleSessionExpired(error);
              return new Promise(() => {});
            }
            break;
          case 403:
            console.error('Acceso prohibido');
            break;
          case 404:
            console.error('Recurso no encontrado');
            break;
          case 423:
            console.warn('🔒 Cuenta bloqueada temporalmente por intentos fallidos');
            break;
          case 500:
            console.error('Error interno del servidor');
            break;
        }

        return Promise.reject(apiError);
      } else if (error.request) {
        // Error de red - no hay respuesta del servidor
        const networkError: ApiError = {
          message: 'Error de conexión con el servidor',
          statusCode: 0,
        };
        return Promise.reject(networkError);
      } else {
        // Error en la configuración de la petición
        const configError: ApiError = {
          message: error.message || 'Error desconocido',
          statusCode: 0,
        };
        return Promise.reject(configError);
      }
    }
  );

  return client;
};

// 🔹 Instancia singleton del cliente API
export const apiClient = createApiClient();

// 🔹 Helper para manejo de errores en componentes
export const handleApiError = (error: unknown): string => {
  if (isApiError(error)) {
    return error.message;
  }
  return 'Error desconocido';
};

// 🔹 Type guard para ApiError
export const isApiError = (error: unknown): error is ApiError => {
  return (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    'statusCode' in error
  );
};
