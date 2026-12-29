'use client';

import { Badge } from '@/components/ui/badge';
import { Card, CardAction, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { IconTrendingDown, IconTrendingUp } from '@tabler/icons-react';
import { KPICard } from '../services/dashboard.types';
import { dashboardService } from '../services/dashboard.service';
import { useQuery } from '@tanstack/react-query';

export function KPICards() {
  const { data: cards = [], isLoading, error } = useQuery({
    queryKey: ['kpi-cards'],
    queryFn: () => dashboardService.getKPICards(),
    staleTime: 5 * 60 * 1000, // 5 minutos
    retry: 1,
  });

  if (isLoading) {
    return <KPICardsSkeleton />;
  }

  if (error) {
    console.error('Error loading KPI cards:', error);
    // Mostrar datos vacíos en caso de error
    return <KPICardsSkeleton />;
  }

  return (
    <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
      {cards.map((kpi, index) => (
        <div
          key={index}
          className={`flex min-h-[76px] flex-col justify-center rounded-xl border bg-white px-4 py-3 shadow-xs dark:bg-card ${
            index === 3
              ? 'border-emerald-200/80'
              : index === 1
                ? 'border-amber-200/80'
                : 'border-emerald-950/10'
          }`}
        >
          <p
            className={`text-[11px] font-semibold uppercase tracking-wide ${
              index === 3
                ? 'text-emerald-700'
                : index === 1
                  ? 'text-amber-700'
                  : 'text-muted-foreground'
            }`}
          >
            {kpi.title}
          </p>
          <p
            className={`mt-1 text-2xl font-bold tabular-nums ${
              index === 3
                ? 'text-emerald-700'
                : index === 1
                  ? 'text-amber-700'
                  : 'text-foreground'
            }`}
          >
            {kpi.value}
          </p>
        </div>
      ))}
    </div>
  );
}

function KPICardsSkeleton() {
  return (
    <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className='h-[74px] animate-pulse rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs'>
          <div className='h-3 w-24 rounded bg-muted' />
          <div className='mt-2.5 h-7 w-28 rounded bg-muted' />
        </div>
      ))}
    </div>
  );
}
