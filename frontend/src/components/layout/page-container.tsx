'use client';

import React, { useEffect, useState } from 'react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { IconLayoutGrid } from '@tabler/icons-react';
import type { InfobarContent } from '@/components/ui/infobar';

function PageSkeleton() {
  return (
    <div className='flex flex-1 animate-pulse flex-col gap-4 p-4 md:px-6'>
      <div className='flex items-center justify-between'>
        <div>
          <div className='bg-muted mb-2 h-8 w-48 rounded' />
          <div className='bg-muted h-4 w-full max-w-96 rounded' />
        </div>
      </div>
      <div className='bg-muted mt-6 h-40 w-full rounded-lg' />
      <div className='bg-muted h-40 w-full rounded-lg' />
    </div>
  );
}

export default function PageContainer({
  children,
  scrollable = false,
  isLoading = false,
  access = true,
  accessFallback,
  pageTitle,
  pageDescription,
  infoContent,
  pageHeaderAction
}: {
  children: React.ReactNode;
  scrollable?: boolean;
  isLoading?: boolean;
  access?: boolean;
  accessFallback?: React.ReactNode;
  pageTitle?: string;
  pageDescription?: string;
  infoContent?: InfobarContent;
  pageHeaderAction?: React.ReactNode;
}) {
  // Detectar modo de impresión para deshabilitar ScrollArea
  const [isPrinting, setIsPrinting] = useState(false);

  useEffect(() => {
    const handleBeforePrint = () => setIsPrinting(true);
    const handleAfterPrint = () => setIsPrinting(false);

    window.addEventListener('beforeprint', handleBeforePrint);
    window.addEventListener('afterprint', handleAfterPrint);

    return () => {
      window.removeEventListener('beforeprint', handleBeforePrint);
      window.removeEventListener('afterprint', handleAfterPrint);
    };
  }, []);

  if (!access) {
    return (
      <div className='flex flex-1 items-center justify-center p-4 md:px-6'>
        {accessFallback ?? (
          <div className='text-muted-foreground text-center text-lg'>
            You do not have access to this page.
          </div>
        )}
      </div>
    );
  }

  const content = isLoading ? <PageSkeleton /> : children;

  const hasHeader = pageTitle || pageHeaderAction;

  const inner = (
    <div className='flex w-full min-w-0 max-w-full flex-1 flex-col overflow-x-hidden p-3 sm:p-4 md:px-6'>
      {hasHeader && (
        <div className='mb-4 flex flex-col justify-between gap-3 rounded-xl border border-emerald-950/10 bg-white px-3.5 py-3 shadow-xs dark:bg-card lg:flex-row lg:items-center sm:px-4 sm:py-3.5'>
          <div className='flex min-w-0 items-center gap-2.5'>
            <span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
              <IconLayoutGrid className='h-4 w-4' />
            </span>
            <h1 className='text-base leading-tight font-bold tracking-tight text-foreground sm:text-lg lg:text-xl'>
              {pageTitle ?? ''}
            </h1>
          </div>
          {pageHeaderAction && <div className='flex flex-wrap items-center gap-2'>{pageHeaderAction}</div>}
        </div>
      )}
      {content}
    </div>
  );

  // En modo de impresión, NO usar ScrollArea
  if (scrollable && !isPrinting) {
    return (
      <div className='h-[calc(100dvh-56px)] w-full max-w-full overflow-y-auto overflow-x-hidden [-webkit-overflow-scrolling:touch]'>
        {inner}
      </div>
    );
  }

  return inner;
}
