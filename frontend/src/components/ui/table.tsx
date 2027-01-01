'use client';

import * as React from 'react';

import { cn } from '@/lib/utils';

function Table({ className, ...props }: React.ComponentProps<'table'>) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [scrollState, setScrollState] = React.useState<{
    overflow: boolean;
    atEnd: boolean;
  }>({ overflow: false, atEnd: false });

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const update = () => {
      const overflow = el.scrollWidth > el.clientWidth + 4;
      const atEnd = overflow && el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
      setScrollState((prev) =>
        prev.overflow === overflow && prev.atEnd === atEnd
          ? prev
          : { overflow, atEnd }
      );
    };

    update();
    el.addEventListener('scroll', update, { passive: true });
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(update);
      ro.observe(el);
      if (el.firstElementChild) ro.observe(el.firstElementChild);
    }
    window.addEventListener('resize', update);

    return () => {
      el.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      ro?.disconnect();
    };
  }, []);

  const scrollByAmount = (delta: number) => {
    containerRef.current?.scrollBy({ left: delta, behavior: 'smooth' });
  };

  return (
    <div className='relative w-full min-w-0 max-w-full overflow-hidden'>
      {scrollState.overflow && (
        <div className='flex items-center justify-between gap-2 border-b border-emerald-950/5 bg-slate-50/90 px-3 py-1.5 text-[11px] font-medium text-slate-600 sm:hidden dark:bg-muted/40'>
          <span className='truncate'>
            {scrollState.atEnd
              ? '← Desliza para volver'
              : 'Desliza horizontalmente para ver más columnas →'}
          </span>
          <div className='flex shrink-0 items-center gap-1'>
            <button
              type='button'
              onClick={() => scrollByAmount(-220)}
              aria-label='Desplazar tabla a la izquierda'
              className='flex h-6 w-6 items-center justify-center rounded border border-emerald-950/15 bg-white text-slate-700 active:bg-emerald-50'
            >
              ‹
            </button>
            <button
              type='button'
              onClick={() => scrollByAmount(220)}
              aria-label='Desplazar tabla a la derecha'
              className='flex h-6 w-6 items-center justify-center rounded border border-emerald-950/15 bg-white text-slate-700 active:bg-emerald-50'
            >
              ›
            </button>
          </div>
        </div>
      )}
      <div
        ref={containerRef}
        data-slot='table-container'
        className='relative w-full overflow-x-auto overscroll-x-contain [touch-action:pan-x_pan-y] [-webkit-overflow-scrolling:touch]'
      >
        <table
          data-slot='table'
          className={cn('w-full caption-bottom text-sm', className)}
          {...props}
        />
      </div>
    </div>
  );
}

function TableHeader({ className, ...props }: React.ComponentProps<'thead'>) {
  return (
    <thead
      data-slot='table-header'
      className={cn('bg-emerald-50/45 dark:bg-muted/40 [&_tr]:border-b [&_tr]:border-emerald-950/10', className)}
      {...props}
    />
  );
}

function TableBody({ className, ...props }: React.ComponentProps<'tbody'>) {
  return (
    <tbody
      data-slot='table-body'
      className={cn('[&_tr:last-child]:border-0', className)}
      {...props}
    />
  );
}

function TableFooter({ className, ...props }: React.ComponentProps<'tfoot'>) {
  return (
    <tfoot
      data-slot='table-footer'
      className={cn(
        'bg-muted/50 border-t font-medium [&>tr]:last:border-b-0',
        className
      )}
      {...props}
    />
  );
}

function TableRow({ className, ...props }: React.ComponentProps<'tr'>) {
  return (
    <tr
      data-slot='table-row'
      className={cn(
        'hover:bg-muted/50 data-[state=selected]:bg-muted border-b transition-colors',
        className
      )}
      {...props}
    />
  );
}

function TableHead({ className, ...props }: React.ComponentProps<'th'>) {
  return (
    <th
      data-slot='table-head'
      className={cn(
        'text-slate-600 dark:text-slate-300 h-10 px-3.5 text-left align-middle text-xs font-semibold tracking-wide whitespace-nowrap [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]',
        className
      )}
      {...props}
    />
  );
}

function TableCell({ className, ...props }: React.ComponentProps<'td'>) {
  return (
    <td
      data-slot='table-cell'
      className={cn(
        'px-3.5 py-2.5 align-middle text-[13px] text-slate-800 dark:text-slate-100 tabular-nums whitespace-nowrap [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]',
        className
      )}
      {...props}
    />
  );
}

function TableCaption({
  className,
  ...props
}: React.ComponentProps<'caption'>) {
  return (
    <caption
      data-slot='table-caption'
      className={cn('text-muted-foreground mt-4 text-sm', className)}
      {...props}
    />
  );
}

export {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption
};
