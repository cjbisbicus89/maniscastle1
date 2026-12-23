/**
 * 🌐 FETCH CLIENT - NESTJS BFF CONNECTION
 * 
 * Wrapper para fetch con manejo automático de sesiones expiradas (401).
 * Evita que los errores 401 se propaguen a los componentes para evitar mensajes "Unauthorized".
 */

import { sessionManager } from '@/lib/auth/session-manager';
import { resolveApiBaseUrl } from '@/lib/api/client';

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  total?: number;
  message?: string;
}

export const fetchClient = async <T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> => {
  const API_BASE_URL = resolveApiBaseUrl();
  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE_URL}${endpoint}`;
  
  const token = typeof window !== 'undefined' ? localStorage.getItem('auth_access_token') : null;
  const activeRoleId = typeof window !== 'undefined' ? localStorage.getItem('erp_active_role_id') : null;

  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    ...(activeRoleId ? { 'X-Active-Role-Id': activeRoleId } : {}),
    ...options.headers,
  };

  try {
    const response = await fetch(url, {
      ...options,
      headers,
    });

    // Manejar caso de respuesta vacía (ej. 204 No Content)
    if (response.status === 204) {
      return { success: true, data: {} as T };
    }

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      // 🔐 Manejo centralizado de 401
      if (response.status === 401) {
        console.warn('🔐 401 Unauthorized detectado en fetchClient');
        await sessionManager.handleSessionExpired();
        // Retornar promesa que nunca se resuelve para "congelar" el componente hasta la redirección
        return new Promise(() => {});
      }

      const errorMessage = data.message || data.error || `API request failed: ${response.status}`;
      throw new Error(errorMessage);
    }

    // Adaptar formato del BFF si es necesario
    return {
      success: true,
      data: data.data || data,
      total: data.total
    };
  } catch (error) {
    if (error instanceof Error && error.message === '401') {
      // Ya manejado arriba, pero por si acaso
      return new Promise(() => {});
    }
    throw error;
  }
};
