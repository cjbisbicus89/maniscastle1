import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

// Interfaces del MD - Solo lo que está explícitamente definido
interface NotificationAction {
  type: 'send_welcome_email' | 'notify_affected_users';
  target?: string;
  status: 'pending' | 'sent' | 'failed';
  timestamp: string;
}

interface Role {
  name: string;
  disabled: boolean;
  desk_access: boolean;
  is_custom: boolean;
  restrict_to_domain?: string;
  search_bar: boolean;
  notifications: boolean;  // ÚNICO CAMPO DEFINIDO EN EL MD
  list_sidebar: boolean;
  bulk_actions: boolean;
  view_switcher: boolean;
  form_sidebar: boolean;
  two_factor_auth: boolean;
  permissions: any[];
  blocked_modules: any[];
}

// Mock data basado en el MD - Solo lo que está definido
const mockRoles: Role[] = [
  {
    name: 'Administrator',
    disabled: false,
    desk_access: true,
    is_custom: false,
    search_bar: true,
    notifications: true,
    list_sidebar: true,
    bulk_actions: true,
    view_switcher: true,
    form_sidebar: true,
    two_factor_auth: true,
    permissions: [],
    blocked_modules: []
  },
  {
    name: 'Sales Manager',
    disabled: false,
    desk_access: true,
    is_custom: false,
    search_bar: true,
    notifications: false,
    list_sidebar: true,
    bulk_actions: true,
    view_switcher: true,
    form_sidebar: true,
    two_factor_auth: false,
    permissions: [],
    blocked_modules: []
  }
];

const mockNotificationActions: NotificationAction[] = [
  {
    type: 'send_welcome_email',
    target: 'user@example.com',
    status: 'sent',
    timestamp: new Date().toISOString()
  },
  {
    type: 'notify_affected_users',
    target: 'manager@example.com',
    status: 'pending',
    timestamp: new Date(Date.now() - 3600000).toISOString()
  }
];

// Hook basado exclusivamente en el MD
export const useNotifications = () => {
  const queryClient = useQueryClient();

  // Query para obtener roles - basado en MD
  const {
    data: roles = [],
    isLoading: rolesLoading,
    error: rolesError,
    refetch: refetchRoles
  } = useQuery({
    queryKey: ['roles'],
    queryFn: async () => {
      // Simular API call según MD
      await new Promise(resolve => setTimeout(resolve, 100));
      return mockRoles;
    },
    staleTime: 5 * 60 * 1000, // 5 minutos
  });

  // Query para obtener acciones de notificación - basado en MD
  const {
    data: notificationActions = [],
    isLoading: actionsLoading,
    error: actionsError,
    refetch: refetchActions
  } = useQuery({
    queryKey: ['notification-actions'],
    queryFn: async () => {
      // Simular API call según MD
      await new Promise(resolve => setTimeout(resolve, 100));
      return mockNotificationActions;
    },
    staleTime: 2 * 60 * 1000, // 2 minutos
  });

  // Mutation para actualizar configuración de notificaciones de un rol
  const updateRoleNotifications = useMutation({
    mutationFn: async ({ roleName, notifications }: { roleName: string; notifications: boolean }) => {
      // Simular API call según MD
      await new Promise(resolve => setTimeout(resolve, 200));
      return { roleName, notifications };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roles'] });
    },
  });

  // Mutation para enviar notificación manual - basado en MD
  const sendNotification = useMutation({
    mutationFn: async ({ type, target }: { type: 'send_welcome_email' | 'notify_affected_users'; target?: string }) => {
      // Simular API call según MD
      await new Promise(resolve => setTimeout(resolve, 300));
      const newAction: NotificationAction = {
        type,
        target,
        status: 'sent',
        timestamp: new Date().toISOString()
      };
      return newAction;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notification-actions'] });
    },
  });

  // Datos derivados según MD
  const rolesWithNotifications = roles.filter(role => role.notifications);
  const recentActions = notificationActions.slice(0, 5);

  return {
    // Datos
    roles,
    notificationActions,
    rolesWithNotifications,
    recentActions,
    
    // Estados de carga
    isLoading: rolesLoading || actionsLoading,
    error: rolesError || actionsError,
    
    // Acciones
    updateRoleNotifications,
    sendNotification,
    refetchRoles,
    refetchActions,
    
    // Utilidades
    hasRoles: roles.length > 0,
    hasNotificationActions: notificationActions.length > 0,
    enabledRolesCount: roles.filter(r => !r.disabled && r.notifications).length,
  };
};
