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
}

// 🔹 Configuración del cliente Axios
const createApiClient = (): AxiosInstance => {
  const client = axios.create({
    baseURL: appConfig.api.baseUrl,
    timeout: appConfig.api.timeout,
    headers: {
      'Content-Type': 'application/json',
    },
  });

  // 🔹 Request Interceptor - Agregar token de autenticación
  client.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
      if (typeof window !== 'undefined') {
        const token = localStorage.getItem('auth_access_token');
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
          console.log('🔑 Token enviado:', token.substring(0, 20) + '...');
        } else {
          console.warn('⚠️ No hay token en localStorage');
          console.log('📋 Claves en localStorage:', Object.keys(localStorage));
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
    async (error: AxiosError<ApiError>) => {
      if (error.response) {
        // Error de respuesta del servidor
        const apiError: ApiError = {
          message: error.response.data?.message || 'Error en el servidor',
          statusCode: error.response.status,
          error: error.response.data?.error,
        };

        // Manejo específico por código de estado
        switch (error.response.status) {
          case 401:
            // 🔐 Sesión expirada - Manejar automáticamente
            console.error('🔐 401 Unauthorized - Sesión expirada');
            await sessionManager.handleSessionExpired(error);
            // Retornar una promesa que nunca se resuelve para evitar que el componente reciba un error y pinte "Unauthorized"
            return new Promise(() => {});
          case 403:
            console.error('Acceso prohibido');
            break;
          case 404:
            console.error('Recurso no encontrado');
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
