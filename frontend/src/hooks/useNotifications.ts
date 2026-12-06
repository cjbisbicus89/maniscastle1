import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

export interface Notification {
  id: string;
  type: 'info' | 'success' | 'warning' | 'error';
  title: string;
  message: string;
  timestamp: Date;
  read: boolean;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  category: 'system' | 'user' | 'workflow' | 'bulk_operation' | 'security';
  actions?: Array<{
    label: string;
    action: string;
    style?: 'primary' | 'secondary' | 'danger';
  }>;
  metadata?: {
    entityId?: string;
    entityType?: string;
    userId?: string;
    workflowId?: string;
    operationId?: string;
  };
}

export interface NotificationsResponse {
  notifications: Notification[];
  total: number;
  unreadCount: number;
  hasMore: boolean;
}

export interface SendNotificationRequest {
  type: 'info' | 'success' | 'warning' | 'error';
  title: string;
  message: string;
  priority?: 'low' | 'medium' | 'high' | 'urgent';
  category?: 'system' | 'user' | 'workflow' | 'bulk_operation' | 'security';
  recipients?: string[];
  actions?: Array<{
    label: string;
    action: string;
    style?: 'primary' | 'secondary' | 'danger';
  }>;
  metadata?: Record<string, any>;
}

export const useNotifications = () => {
  const queryClient = useQueryClient();

  const {
    data,
    isLoading,
    error,
    refetch
  } = useQuery<NotificationsResponse>({
    queryKey: ['notifications'],
    queryFn: async () => {
      // Mock data - en producción vendría de la API
      return {
        notifications: [
          {
            id: 'notif-1',
            type: 'info',
            title: 'Bulk Operation Completed',
            message: 'User creation operation completed successfully',
            timestamp: new Date(),
            read: false,
            priority: 'medium',
            category: 'bulk_operation',
            actions: [
              { label: 'View Results', action: 'view', style: 'primary' }
            ],
            metadata: {
              entityId: 'bulk-001',
              entityType: 'BulkOperation'
            }
          },
          {
            id: 'notif-2',
            type: 'warning',
            title: 'Workflow Execution Failed',
            message: 'User onboarding workflow failed at step 3',
            timestamp: new Date(Date.now() - 3600000),
            read: true,
            priority: 'high',
            category: 'workflow',
            actions: [
              { label: 'Retry', action: 'retry', style: 'primary' },
              { label: 'View Details', action: 'details', style: 'secondary' }
            ],
            metadata: {
              workflowId: 'workflow-1'
            }
          }
        ],
        total: 2,
        unreadCount: 1,
        hasMore: false
      };
    },
    staleTime: 1000 * 60 * 2, // 2 minutos
    refetchInterval: 1000 * 60 * 5, // Refrescar cada 5 minutos
  });

  const sendNotification = useMutation({
    mutationFn: async (request: SendNotificationRequest) => {
      // Mock implementation
      return { 
        id: `notif-${Date.now()}`,
        ...request,
        timestamp: new Date(),
        read: false
      };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const markAsRead = useMutation({
    mutationFn: async (notificationId: string) => {
      // Mock implementation
      return { success: true, notificationId };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const markAllAsRead = useMutation({
    mutationFn: async () => {
      // Mock implementation
      return { success: true };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const deleteNotification = useMutation({
    mutationFn: async (notificationId: string) => {
      // Mock implementation
      return { success: true, notificationId };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const getUnreadCount = useMutation({
    mutationFn: async () => {
      // Mock implementation
      return { count: 1 };
    },
  });

  return {
    data: data || { notifications: [], total: 0, unreadCount: 0, hasMore: false },
    isLoading,
    error,
    refetch,
    sendNotification: sendNotification.mutateAsync,
    markAsRead: markAsRead.mutateAsync,
    markAllAsRead: markAllAsRead.mutateAsync,
    deleteNotification: deleteNotification.mutateAsync,
    getUnreadCount: getUnreadCount.mutateAsync,
  };
};
