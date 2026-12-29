import { create } from 'zustand';
import { fetchClient } from '@/lib/api/fetch-client';
import type {
  NotificationStatus,
  NotificationSeverity,
  NotificationAction
} from '@/components/ui/notification-card';

export type NotificationCategory =
  | 'inventario'
  | 'compras'
  | 'produccion'
  | 'ventas'
  | 'seguridad';

export type Notification = {
  id: string;
  title: string;
  body: string;
  severity: NotificationSeverity;
  category: NotificationCategory;
  categoryLabel: string;
  status: NotificationStatus;
  createdAt: string;
  reference?: string;
  actions?: NotificationAction[];
};

export type NotificationSummary = {
  total: number;
  unread: number;
  read: number;
  critical: number;
  warning: number;
  info: number;
};

interface NotificationsApiPayload {
  notifications: Notification[];
  summary: NotificationSummary;
  syncedAt: string;
}

type NotificationState = {
  notifications: Notification[];
  summary: NotificationSummary;
  loading: boolean;
  hasLoaded: boolean;
  error: string | null;
  syncedAt: string | null;
  fetchNotifications: (silent?: boolean, forceRefresh?: boolean) => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  removeNotification: (id: string) => void;
  addNotification: (notification: Omit<Notification, 'status'>) => void;
  unreadCount: () => number;
};

const EMPTY_SUMMARY: NotificationSummary = {
  total: 0,
  unread: 0,
  read: 0,
  critical: 0,
  warning: 0,
  info: 0
};

function computeSummary(items: Notification[]): NotificationSummary {
  const unread = items.filter((n) => n.status === 'unread').length;
  return {
    total: items.length,
    unread,
    read: items.length - unread,
    critical: items.filter((n) => n.severity === 'critical').length,
    warning: items.filter((n) => n.severity === 'warning').length,
    info: items.filter((n) => n.severity === 'info').length
  };
}

let inFlightPromise: Promise<void> | null = null;

export const useNotificationStore = create<NotificationState>()((set, get) => ({
  notifications: [],
  summary: EMPTY_SUMMARY,
  loading: false,
  hasLoaded: false,
  error: null,
  syncedAt: null,

  fetchNotifications: async (silent = false, forceRefresh = false) => {
    if (typeof window === 'undefined') return;
    const token = localStorage.getItem('auth_access_token');
    if (!token) return;

    if (inFlightPromise && !forceRefresh) {
      return inFlightPromise;
    }

    if (!silent) {
      set({ loading: true, error: null });
    }

    inFlightPromise = (async () => {
      try {
        const response = await fetchClient<NotificationsApiPayload>(
          forceRefresh ? '/api/v1/notifications?refresh=1' : '/api/v1/notifications'
        );
        const payload = response?.data;
        const list = Array.isArray(payload?.notifications)
          ? payload.notifications
          : [];
        set({
          notifications: list,
          summary: payload?.summary || computeSummary(list),
          syncedAt: payload?.syncedAt || new Date().toISOString(),
          hasLoaded: true,
          error: null
        });
      } catch (err: any) {
        set({
          error: err?.message || 'No se pudieron cargar las notificaciones del ERP',
          hasLoaded: true
        });
      } finally {
        set({ loading: false });
        inFlightPromise = null;
      }
    })();

    return inFlightPromise;
  },

  markAsRead: async (id) => {
    // Actualización optimista inmediata
    const updated = get().notifications.map((n) =>
      n.id === id ? { ...n, status: 'read' as const } : n
    );
    set({
      notifications: updated,
      summary: computeSummary(updated)
    });

    try {
      await fetchClient('/api/v1/notifications/read', {
        method: 'POST',
        body: JSON.stringify({ ids: [id] })
      });
    } catch {
      // Silencioso: se re-sincronizará en la próxima carga
    }
  },

  markAllAsRead: async () => {
    const unreadIds = get()
      .notifications.filter((n) => n.status === 'unread')
      .map((n) => n.id);
    if (unreadIds.length === 0) return;

    const updated = get().notifications.map((n) => ({
      ...n,
      status: 'read' as const
    }));
    set({
      notifications: updated,
      summary: computeSummary(updated)
    });

    try {
      await fetchClient('/api/v1/notifications/read-all', {
        method: 'POST',
        body: JSON.stringify({ ids: unreadIds })
      });
    } catch {
      // Silencioso: se re-sincronizará en la próxima carga
    }
  },

  removeNotification: (id) =>
    set((state) => {
      const next = state.notifications.filter((n) => n.id !== id);
      return { notifications: next, summary: computeSummary(next) };
    }),

  addNotification: (notification) =>
    set((state) => {
      const next: Notification[] = [
        { ...notification, status: 'unread' as const },
        ...state.notifications
      ];
      return { notifications: next, summary: computeSummary(next) };
    }),

  unreadCount: () =>
    get().notifications.filter((n) => n.status === 'unread').length
}));
