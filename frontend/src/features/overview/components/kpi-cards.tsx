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
    <div className='*:data-[slot=card]:from-green-50/50 *:data-[slot=card]:to-amber-50/50 *:data-[slot=card]:border-amber-200 *:data-[slot=card]:shadow-amber-100 dark:*:data-[slot=card]:bg-card grid grid-cols-1 gap-4 *:data-[slot=card]:bg-gradient-to-t *:data-[slot=card]:shadow-xs md:grid-cols-2 lg:grid-cols-4'>
      {cards.map((kpi, index) => (
        <Card key={index} className='@container/card'>
          <CardHeader>
            <CardDescription>{kpi.title}</CardDescription>
            <CardTitle className='text-2xl font-semibold tabular-nums @[250px]/card:text-3xl'>
              {kpi.value}
            </CardTitle>
            <CardAction>
              <Badge variant='outline'>
                {kpi.icon === 'up' ? <IconTrendingUp /> : <IconTrendingDown />}
                {Math.abs(kpi.trend).toFixed(1)}%
              </Badge>
            </CardAction>
          </CardHeader>
          <CardFooter className='flex-col items-start gap-1.5 text-sm'>
            <div className='line-clamp-1 flex gap-2 font-medium'>
              {kpi.description}{' '}
              {kpi.icon === 'up' ? (
                <IconTrendingUp className='size-4' />
              ) : (
                <IconTrendingDown className='size-4' />
              )}
            </div>
            <div className='text-muted-foreground'>{kpi.context}</div>
          </CardFooter>
        </Card>
      ))}
    </div>
  );
}

function KPICardsSkeleton() {
  return (
    <div className='grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4'>
      {[1, 2, 3, 4].map((i) => (
        <Card key={i} className='h-32 animate-pulse'>
          <CardHeader>
            <div className='h-4 w-24 bg-muted rounded' />
            <div className='h-8 w-32 bg-muted rounded mt-2' />
          </CardHeader>
        </Card>
      ))}
    </div>
  );
}
