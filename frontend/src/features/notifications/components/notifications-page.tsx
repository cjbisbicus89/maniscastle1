'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  IconBell,
  IconRefresh,
  IconCheck,
  IconAlertCircle,
  IconAlertTriangle,
  IconSearch,
  IconX
} from '@tabler/icons-react';
import PageContainer from '@/components/layout/page-container';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NotificationCard } from '@/components/ui/notification-card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useRouter } from 'next/navigation';
import {
  useNotificationStore,
  type NotificationCategory
} from '../utils/store';
import { cn } from '@/lib/utils';

type CategoryFilter = 'all' | NotificationCategory;

const CATEGORY_OPTIONS: Array<{ value: CategoryFilter; label: string }> = [
  { value: 'all', label: 'Todos los módulos' },
  { value: 'inventario', label: 'Inventario / FEFO' },
  { value: 'compras', label: 'Compras y Calidad' },
  { value: 'produccion', label: 'Producción' },
  { value: 'ventas', label: 'Ventas y Cartera' },
  { value: 'seguridad', label: 'Seguridad' }
];

function normalizeText(value: string): string {
  return (value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export default function NotificationsPage() {
  const {
    notifications,
    summary,
    loading,
    error,
    syncedAt,
    fetchNotifications,
    markAsRead,
    markAllAsRead
  } = useNotificationStore();
  const router = useRouter();

  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    fetchNotifications(false);
  }, [fetchNotifications]);

  const filteredNotifications = useMemo(() => {
    const q = normalizeText(searchQuery.trim());
    return notifications.filter((n) => {
      if (categoryFilter !== 'all' && n.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        normalizeText(n.title).includes(q) ||
        normalizeText(n.body).includes(q) ||
        normalizeText(n.categoryLabel || '').includes(q) ||
        normalizeText(n.reference || '').includes(q)
      );
    });
  }, [notifications, categoryFilter, searchQuery]);

  const unreadNotifications = useMemo(
    () => filteredNotifications.filter((n) => n.status === 'unread'),
    [filteredNotifications]
  );

  const readNotifications = useMemo(
    () => filteredNotifications.filter((n) => n.status === 'read'),
    [filteredNotifications]
  );

  const hasActiveFilters = categoryFilter !== 'all' || searchQuery.trim().length > 0;

  const formattedSyncTime = useMemo(() => {
    if (!syncedAt) return null;
    try {
      return new Date(syncedAt).toLocaleTimeString('es-CO', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
    } catch {
      return null;
    }
  }, [syncedAt]);

  const renderList = (items: typeof notifications, emptyLabel: string) => {
    if (loading && notifications.length === 0) {
      return (
        <div className='flex flex-col items-center justify-center rounded-xl border border-dashed py-16 text-muted-foreground'>
          <IconRefresh className='mb-3 h-8 w-8 animate-spin text-emerald-600' />
          <p className='text-sm font-medium'>Consultando alertas en vivo del ERP...</p>
        </div>
      );
    }

    if (items.length === 0) {
      return (
        <div className='flex flex-col items-center justify-center rounded-xl border border-dashed bg-muted/20 py-14 text-center'>
          <IconBell className='text-muted-foreground/35 mb-3 h-10 w-10' />
          <p className='text-sm font-medium text-foreground'>{emptyLabel}</p>
          <p className='mt-1 text-xs text-muted-foreground'>
            {hasActiveFilters
              ? 'Prueba limpiando los filtros para ver todas las alertas activas.'
              : 'Cuando haya vencimientos FEFO, stock bajo, pedidos o cartera pendiente aparecerán aquí.'}
          </p>
          {hasActiveFilters && (
            <Button
              type='button'
              variant='outline'
              size='sm'
              className='mt-4'
              onClick={() => {
                setCategoryFilter('all');
                setSearchQuery('');
              }}
            >
              Limpiar filtros
            </Button>
          )}
        </div>
      );
    }

    return (
      <div className='flex flex-col gap-2.5'>
        {items.map((notification) => (
          <NotificationCard
            key={notification.id}
            id={notification.id}
            title={notification.title}
            body={notification.body}
            severity={notification.severity}
            categoryLabel={notification.categoryLabel}
            status={notification.status}
            createdAt={notification.createdAt}
            actions={notification.actions}
            onMarkAsRead={(id) => {
              markAsRead(id);
            }}
            onAction={(notifId, _actionId, _actionType, route) => {
              markAsRead(notifId);
              if (route) {
                router.push(route);
              }
            }}
          />
        ))}
      </div>
    );
  };

  return (
    <PageContainer
      scrollable
      pageTitle='Notificaciones y Alertas'
      pageDescription='Monitoreo en tiempo real de lotes FEFO, stock crítico, pedidos, compras, producción y cartera.'
      pageHeaderAction={
        <div className='flex flex-wrap items-center gap-2'>
          <Button
            type='button'
            variant='outline'
            size='sm'
            className='gap-1.5'
            onClick={() => fetchNotifications(false)}
            disabled={loading}
          >
            <IconRefresh
              className={cn('h-3.5 w-3.5', loading && 'animate-spin')}
            />
            Actualizar
          </Button>
          {summary.unread > 0 && (
            <Button
              type='button'
              size='sm'
              className='gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800'
              onClick={() => markAllAsRead()}
            >
              <IconCheck className='h-3.5 w-3.5' />
              Marcar todas como leídas
            </Button>
          )}
        </div>
      }
    >
      <div className='space-y-5'>
        {/* Resumen KPI */}
        <div className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
          <div className='rounded-xl border bg-card p-3.5 shadow-xs'>
            <div className='flex items-center justify-between text-xs text-muted-foreground'>
              <span>Sin leer</span>
              <IconBell className='h-4 w-4 text-emerald-600' />
            </div>
            <p className='mt-1.5 text-2xl font-bold text-foreground'>
              {summary.unread}
            </p>
          </div>

          <div className='rounded-xl border border-red-200/70 bg-red-50/40 p-3.5 shadow-xs'>
            <div className='flex items-center justify-between text-xs text-red-700'>
              <span>Críticas</span>
              <IconAlertCircle className='h-4 w-4 text-red-600' />
            </div>
            <p className='mt-1.5 text-2xl font-bold text-red-700'>
              {summary.critical}
            </p>
          </div>

          <div className='rounded-xl border border-amber-200/70 bg-amber-50/40 p-3.5 shadow-xs'>
            <div className='flex items-center justify-between text-xs text-amber-800'>
              <span>Advertencias</span>
              <IconAlertTriangle className='h-4 w-4 text-amber-600' />
            </div>
            <p className='mt-1.5 text-2xl font-bold text-amber-800'>
              {summary.warning}
            </p>
          </div>

          <div className='rounded-xl border bg-card p-3.5 shadow-xs'>
            <div className='flex items-center justify-between text-xs text-muted-foreground'>
              <span>Total alertas</span>
              <span className='text-[10px]'>
                {formattedSyncTime ? `Sinc. ${formattedSyncTime}` : 'En vivo'}
              </span>
            </div>
            <p className='mt-1.5 text-2xl font-bold text-foreground'>
              {summary.total}
            </p>
          </div>
        </div>

        {error && (
          <div className='rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700'>
            {error}
          </div>
        )}

        {/* Filtros por módulo + buscador */}
        <div className='flex flex-col gap-3 rounded-xl border bg-muted/25 p-3.5 lg:flex-row lg:items-center lg:justify-between'>
          <div className='flex flex-wrap items-center gap-1.5'>
            {CATEGORY_OPTIONS.map((opt) => {
              const active = categoryFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type='button'
                  onClick={() => setCategoryFilter(opt.value)}
                  className={cn(
                    'rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors',
                    active
                      ? 'border-emerald-600 bg-emerald-700 text-white shadow-xs'
                      : 'border-border/70 bg-background text-muted-foreground hover:border-emerald-300 hover:text-foreground'
                  )}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className='relative w-full lg:w-72'>
            <IconSearch className='pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground' />
            <Input
              type='text'
              autoComplete='off'
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder='Buscar lote, producto, factura...'
              className='h-9 bg-background pl-8 pr-8 text-xs'
            />
            {searchQuery && (
              <button
                type='button'
                onClick={() => setSearchQuery('')}
                aria-label='Limpiar búsqueda'
                className='absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground'
              >
                <IconX className='h-3.5 w-3.5' />
              </button>
            )}
          </div>
        </div>

        {/* Pestañas de estado */}
        <Tabs defaultValue='all'>
          <TabsList>
            <TabsTrigger value='all'>
              Todas ({filteredNotifications.length})
            </TabsTrigger>
            <TabsTrigger value='unread'>
              Sin leer ({unreadNotifications.length})
            </TabsTrigger>
            <TabsTrigger value='read'>
              Leídas ({readNotifications.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value='all' className='mt-4'>
            {renderList(filteredNotifications, 'No hay alertas registradas')}
          </TabsContent>
          <TabsContent value='unread' className='mt-4'>
            {renderList(unreadNotifications, 'No tienes notificaciones sin leer')}
          </TabsContent>
          <TabsContent value='read' className='mt-4'>
            {renderList(readNotifications, 'Aún no has marcado alertas como leídas')}
          </TabsContent>
        </Tabs>
      </div>
    </PageContainer>
  );
}
