'use client';

import * as React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface TablePaginationProps {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  currentCount?: number;
  onPageChange: (page: number) => void;
  loading?: boolean;
  itemLabel?: string;
  embedded?: boolean;
  className?: string;
}

export function TablePagination({
  page,
  totalPages,
  totalItems,
  pageSize,
  currentCount,
  onPageChange,
  loading = false,
  itemLabel = 'registros',
  embedded = false,
  className
}: TablePaginationProps) {
  const safeTotalPages = Math.max(1, totalPages || 1);
  const safePage = Math.min(Math.max(1, page || 1), safeTotalPages);
  const safeTotal = Math.max(0, totalItems || 0);

  const start = safeTotal === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const computedEnd =
    currentCount !== undefined
      ? safeTotal === 0
        ? 0
        : Math.min(start + Math.max(0, currentCount) - 1, safeTotal)
      : Math.min(safePage * pageSize, safeTotal);
  const end = safeTotal === 0 ? 0 : Math.max(start, computedEnd);

  return (
    <div
      data-slot='table-pagination'
      className={cn(
        'flex w-full items-center justify-between gap-2 bg-white px-3 py-2.5 sm:px-4 dark:bg-card',
        embedded
          ? 'border-t border-emerald-950/10'
          : 'rounded-xl border border-emerald-950/10 shadow-xs',
        className
      )}
    >
      <div className='min-w-0 truncate text-xs text-muted-foreground tabular-nums'>
        <span className='font-medium sm:hidden'>
          {start}–{end} de {safeTotal}
        </span>
        <span className='hidden sm:inline'>
          Mostrando <span className='font-semibold text-foreground'>{start}</span> a{' '}
          <span className='font-semibold text-foreground'>{end}</span> de{' '}
          <span className='font-semibold text-foreground'>{safeTotal}</span> {itemLabel}
        </span>
      </div>

      <div className='flex shrink-0 items-center gap-1.5 sm:gap-2'>
        <Button
          type='button'
          variant='outline'
          size='icon'
          disabled={loading || safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          aria-label='Página anterior'
          className='h-8 w-8 shrink-0 rounded-lg border-emerald-950/15 bg-white text-foreground hover:bg-emerald-50/70 disabled:opacity-40 dark:bg-card'
        >
          <ChevronLeft className='h-4 w-4' />
        </Button>

        <span className='min-w-[44px] text-center text-xs font-semibold tabular-nums text-foreground sm:hidden'>
          {safePage} / {safeTotalPages}
        </span>
        <span className='hidden min-w-[92px] text-center text-xs font-medium tabular-nums text-foreground sm:inline'>
          Página {safePage} de {safeTotalPages}
        </span>

        <Button
          type='button'
          variant='outline'
          size='icon'
          disabled={loading || safePage >= safeTotalPages}
          onClick={() => onPageChange(safePage + 1)}
          aria-label='Página siguiente'
          className='h-8 w-8 shrink-0 rounded-lg border-emerald-950/15 bg-white text-foreground hover:bg-emerald-50/70 disabled:opacity-40 dark:bg-card'
        >
          <ChevronRight className='h-4 w-4' />
        </Button>
      </div>
    </div>
  );
}
