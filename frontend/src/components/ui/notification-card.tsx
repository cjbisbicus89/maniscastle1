'use client';

import type { FC } from 'react';
import {
  IconCheck,
  IconExternalLink,
  IconAlertCircle,
  IconAlertTriangle,
  IconInfoCircle,
  IconClock,
  IconLoader2
} from '@tabler/icons-react';
import { cn } from '@/lib/utils';

export type NotificationStatus = 'unread' | 'read' | 'archived';
export type NotificationSeverity = 'critical' | 'warning' | 'info';
export type ActionType = 'redirect' | 'api_call' | 'workflow' | 'modal';
export type ActionStyle = 'primary' | 'danger' | 'default';

export interface NotificationAction {
  id: string;
  label: string;
  type: ActionType;
  route?: string;
  style?: ActionStyle;
  executed?: boolean;
}

export interface NotificationCardProps {
  id: string;
  title: string;
  body: string;
  status?: NotificationStatus;
  severity?: NotificationSeverity;
  categoryLabel?: string;
  createdAt?: string | Date;
  actions?: NotificationAction[];
  onMarkAsRead?: (id: string) => void;
  onAction?: (
    notificationId: string,
    actionId: string,
    actionType: ActionType,
    route?: string
  ) => void;
  loadingActionId?: string;
  className?: string;
}

const formatDate = (date: string | Date): string => {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const diffMs = Math.max(0, now.getTime() - d.getTime());
  const diffMins = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffMins < 1) return 'Hace un momento';
  if (diffMins < 60) return `Hace ${diffMins} min`;
  if (diffHours < 24) return `Hace ${diffHours} h`;
  if (diffDays < 7) return `Hace ${diffDays} d`;

  return d.toLocaleDateString('es-CO', {
    day: 'numeric',
    month: 'short'
  });
};

const getActionIcon = (actionType: ActionType) => {
  const iconProps = { size: 12, strokeWidth: 2.5 };
  switch (actionType) {
    case 'redirect':
      return <IconExternalLink {...iconProps} />;
    case 'api_call':
      return <IconCheck {...iconProps} />;
    case 'workflow':
      return <IconClock {...iconProps} />;
    case 'modal':
      return <IconAlertCircle {...iconProps} />;
    default:
      return null;
  }
};

const SEVERITY_META: Record<
  NotificationSeverity,
  {
    label: string;
    border: string;
    badge: string;
    dot: string;
    Icon: typeof IconAlertCircle;
  }
> = {
  critical: {
    label: 'Crítica',
    border: 'border-l-red-500',
    badge: 'border-red-200 bg-red-50 text-red-700',
    dot: 'bg-red-500',
    Icon: IconAlertCircle
  },
  warning: {
    label: 'Advertencia',
    border: 'border-l-amber-500',
    badge: 'border-amber-200 bg-amber-50 text-amber-800',
    dot: 'bg-amber-500',
    Icon: IconAlertTriangle
  },
  info: {
    label: 'Informativa',
    border: 'border-l-emerald-500',
    badge: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    dot: 'bg-emerald-500',
    Icon: IconInfoCircle
  }
};

export const NotificationCard: FC<NotificationCardProps> = ({
  id,
  title,
  body,
  status = 'unread',
  severity = 'info',
  categoryLabel,
  createdAt,
  actions = [],
  onMarkAsRead,
  onAction,
  loadingActionId,
  className
}) => {
  const isUnread = status === 'unread';
  const sev = SEVERITY_META[severity] || SEVERITY_META.info;
  const SevIcon = sev.Icon;

  return (
    <div
      className={cn(
        'group relative w-full rounded-xl border border-l-4 transition-all',
        sev.border,
        isUnread
          ? 'border-border/70 bg-card shadow-xs'
          : 'border-border/40 bg-muted/35 opacity-85',
        className
      )}
    >
      <div className='px-4 py-3.5'>
        <div className='flex items-start justify-between gap-3'>
          <div className='min-w-0 flex-1 space-y-1.5'>
            {/* Badges de severidad y módulo */}
            <div className='flex flex-wrap items-center gap-1.5'>
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                  sev.badge
                )}
              >
                <SevIcon size={11} />
                {sev.label}
              </span>
              {categoryLabel && (
                <span className='inline-flex items-center rounded-full border border-border/60 bg-muted/60 px-2 py-0.5 text-[10px] font-medium text-muted-foreground'>
                  {categoryLabel}
                </span>
              )}
              {isUnread && (
                <span
                  className={cn('h-2 w-2 shrink-0 rounded-full', sev.dot)}
                  title='Sin leer'
                />
              )}
            </div>

            {/* Título */}
            <h3
              className={cn(
                'text-[14px] leading-snug font-semibold',
                isUnread ? 'text-foreground' : 'text-muted-foreground'
              )}
            >
              {title}
            </h3>

            {/* Descripción */}
            <p
              className={cn(
                'mb-0 text-[12.5px] leading-relaxed',
                isUnread ? 'text-muted-foreground' : 'text-muted-foreground/75'
              )}
            >
              {body}
            </p>
          </div>

          {/* Botón marcar como leída */}
          {isUnread && onMarkAsRead && (
            <button
              type='button'
              onClick={() => onMarkAsRead(id)}
              className={cn(
                'shrink-0 rounded-lg border border-transparent p-1.5 transition-colors',
                'text-muted-foreground hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700'
              )}
              aria-label='Marcar como leída'
              title='Marcar como leída'
            >
              <IconCheck size={16} />
            </button>
          )}
        </div>

        <div className='mt-3 flex flex-wrap items-center justify-between gap-2'>
          {/* Acciones */}
          {actions.length > 0 ? (
            <div
              className={cn(
                'flex flex-wrap items-center gap-2',
                !isUnread && 'opacity-75'
              )}
            >
              {actions.map((action) => {
                const isLoading = loadingActionId === action.id;
                const isExecuted = action.executed || false;
                const showLoading = isLoading && action.type !== 'modal';

                return (
                  <button
                    key={action.id}
                    type='button'
                    disabled={isLoading || isExecuted}
                    onClick={() =>
                      onAction?.(id, action.id, action.type, action.route)
                    }
                    className={cn(
                      'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition',
                      action.style === 'danger'
                        ? 'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                        : action.style === 'primary'
                          ? 'border border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                          : 'bg-accent text-muted-foreground hover:text-foreground',
                      showLoading && 'opacity-50',
                      isExecuted && 'cursor-not-allowed opacity-60'
                    )}
                  >
                    {showLoading ? (
                      <IconLoader2 size={12} className='animate-spin' />
                    ) : (
                      <>
                        <span>{action.label}</span>
                        {isExecuted ? (
                          <IconCheck size={12} strokeWidth={2.5} />
                        ) : (
                          getActionIcon(action.type)
                        )}
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <span />
          )}

          {/* Fecha relativa */}
          {createdAt && (
            <span className='text-muted-foreground/75 inline-block text-[11px]'>
              {formatDate(createdAt)}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
