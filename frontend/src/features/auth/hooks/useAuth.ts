/**
 * 🔐 USE AUTH HOOK - Hook principal de autenticación
 * 
 * Application Layer - Lógica de autenticación.
 */

'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { authService } from '../services/authService';
import { tokenStorage, userStorage, clearAuthData, setERPNextSession } from '../utils/auth.utils';
import type { LoginCredentials, User } from '../types/auth.types';

const AUTH_QUERY_KEY = 'auth-user';
const ACTIVE_ROLE_STORAGE_KEY = 'erp_active_role_id';
const RBAC_MENU_QUERY_KEY = 'rbac-my-menu';

export const useAuth = () => {
  const router = useRouter();
  const queryClient = useQueryClient();

  // 🔹 GET CURRENT USER
  const { data: user, isLoading } = useQuery({
    queryKey: [AUTH_QUERY_KEY],
    queryFn: async () => {
      const token = tokenStorage.getAccessToken();
      if (!token) return null;
      
      try {
        return await authService.getCurrentUser();
      } catch {
        clearAuthData();
        return null;
      }
    },
    staleTime: 5 * 60 * 1000, // 5 minutos
    retry: false,
  });

  // 🔹 LOGIN MUTATION
  const loginMutation = useMutation({
    mutationFn: (credentials: LoginCredentials) => authService.login(credentials),
    onSuccess: (response) => {
      // Limpiar cualquier rol simulado de una sesión anterior
      if (typeof window !== 'undefined') {
        localStorage.removeItem(ACTIVE_ROLE_STORAGE_KEY);
      }

      // Guardar token indicador y datos de usuario
      tokenStorage.setAccessToken(response.data.accessToken);
      userStorage.setUser(response.data.user);
      setERPNextSession(true);

      // Actualizar cache y recargar menú RBAC del usuario autenticado
      queryClient.setQueryData([AUTH_QUERY_KEY], response.data.user);
      queryClient.removeQueries({ queryKey: [RBAC_MENU_QUERY_KEY] });

      // Redirigir a dashboard
      router.push('/dashboard');
    },
  });

  // 🔹 LOGOUT MUTATION
  const logoutMutation = useMutation({
    mutationFn: () => authService.logout(),
    onSuccess: () => {
      // Limpiar datos, rol activo y sesión de ERPNext
      if (typeof window !== 'undefined') {
        localStorage.removeItem(ACTIVE_ROLE_STORAGE_KEY);
      }
      clearAuthData();
      queryClient.setQueryData([AUTH_QUERY_KEY], null);
      queryClient.removeQueries({ queryKey: [RBAC_MENU_QUERY_KEY] });

      // Redirigir a login
      router.push('/auth/sign-in');
    },
    onError: () => {
      // Limpiar datos incluso si falla
      if (typeof window !== 'undefined') {
        localStorage.removeItem(ACTIVE_ROLE_STORAGE_KEY);
      }
      clearAuthData();
      queryClient.setQueryData([AUTH_QUERY_KEY], null);
      queryClient.removeQueries({ queryKey: [RBAC_MENU_QUERY_KEY] });
      router.push('/auth/sign-in');
    },
  });

  return {
    user,
    isAuthenticated: !!user,
    isLoading,
    login: loginMutation.mutate,
    logout: logoutMutation.mutate,
    isLoggingIn: loginMutation.isPending,
    isLoggingOut: logoutMutation.isPending,
    loginError: loginMutation.error,
    logoutError: logoutMutation.error,
  };
};

export default useAuth;
