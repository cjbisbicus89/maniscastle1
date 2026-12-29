'use client';

import { useEffect, useState } from 'react';
import { IconBell, IconChevronRight, IconRefresh } from '@tabler/icons-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger
} from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { NotificationCard } from '@/components/ui/notification-card';
import { useNotificationStore } from '../utils/store';
import { useRouter } from 'next/navigation';

const MAX_VISIBLE = 6;
const POLL_INTERVAL_MS = 60_000;

export function NotificationCenter() {
  const {
    notifications,
    loading,
    fetchNotifications,
    markAsRead,
    markAllAsRead,
    unreadCount
  } = useNotificationStore();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    fetchNotifications(false);

    const interval = setInterval(() => {
      fetchNotifications(true);
    }, POLL_INTERVAL_MS);

    const handleRoleChange = () => {
      fetchNotifications(true);
    };

    window.addEventListener('rbac-menu-updated', handleRoleChange);
    return () => {
      clearInterval(interval);
      window.removeEventListener('rbac-menu-updated', handleRoleChange);
    };
  }, [fetchNotifications]);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) {
      fetchNotifications(true);
    }
  };

  const count = unreadCount();
  const visibleNotifications = notifications.slice(0, MAX_VISIBLE);

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          variant='ghost'
          size='icon'
          className='relative h-8 w-8'
          title='Notificaciones del ERP'
        >
          <IconBell className='h-4 w-4' />
          {count > 0 && (
            <span className='bg-destructive text-destructive-foreground absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-semibold'>
              {count > 99 ? '99+' : count}
            </span>
          )}
          <span className='sr-only'>Notificaciones</span>
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align='end'
        className='w-[min(calc(100vw-1rem),400px)] max-w-[calc(100vw-1rem)] p-0'
        sideOffset={8}
      >
        <div className='flex items-center justify-between px-4 py-3'>
          <Link
            href='/dashboard/notifications'
            onClick={() => setOpen(false)}
            className='group flex items-center gap-1'
          >
            <h4 className='text-sm font-semibold group-hover:underline'>
              Notificaciones
            </h4>
            <IconChevronRight className='text-muted-foreground h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5' />
          </Link>

          <div className='flex items-center gap-1.5'>
            {count > 0 && (
              <span className='rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800'>
                {count} nueva{count === 1 ? '' : 's'}
              </span>
            )}
            <Button
              type='button'
              variant='ghost'
              size='icon'
              className='h-7 w-7 text-muted-foreground'
              onClick={() => fetchNotifications(false, true)}
              disabled={loading}
              title='Actualizar alertas'
            >
              <IconRefresh
                className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
              />
            </Button>
          </div>
        </div>

        {count > 0 && (
          <div className='flex justify-end border-t bg-muted/20 px-4 py-1.5'>
            <Button
              type='button'
              variant='ghost'
              size='sm'
              className='h-6 px-2 text-[11px] font-medium text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800'
              onClick={() => markAllAsRead()}
            >
              Marcar todas como leídas
            </Button>
          </div>
        )}

        <Separator />

        <ScrollArea className='h-[380px]'>
          {loading && notifications.length === 0 ? (
            <div className='flex flex-col items-center justify-center py-12 text-muted-foreground'>
              <IconRefresh className='mb-2 h-6 w-6 animate-spin text-emerald-600' />
              <p className='text-xs'>Consultando alertas del ERP...</p>
            </div>
          ) : notifications.length === 0 ? (
            <div className='flex flex-col items-center justify-center px-6 py-12 text-center'>
              <IconBell className='text-muted-foreground/35 mb-2 h-9 w-9' />
              <p className='text-sm font-medium text-foreground'>
                Sin alertas pendientes
              </p>
              <p className='mt-1 text-xs text-muted-foreground'>
                Todos los módulos de Mani&apos;s Castle están al día.
              </p>
            </div>
          ) : (
            <div className='flex flex-col gap-2 p-2.5'>
              {visibleNotifications.map((notification) => (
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
                  onAction={(notifId, _actionId, _type, route) => {
                    markAsRead(notifId);
                    setOpen(false);
                    if (route) {
                      router.push(route);
                    }
                  }}
                />
              ))}
            </div>
          )}
        </ScrollArea>

        <Separator />
        <div className='bg-muted/20 px-4 py-2.5 text-center'>
          <Link
            href='/dashboard/notifications'
            onClick={() => setOpen(false)}
            className='text-xs font-semibold text-emerald-700 hover:text-emerald-800 hover:underline'
          >
            Ver todas las notificaciones ({notifications.length}) →
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
