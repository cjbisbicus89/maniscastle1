'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '@/components/ui/chart';
import { Badge } from '@/components/ui/badge';
import { IconActivity } from '@tabler/icons-react';
import { fetchClient } from '@/lib/api/fetch-client';

const MONTHS_ES = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

const chartConfig = {
  ventasCount: {
    label: 'Ventas',
    color: '#0d9488',
  },
  ordenesCount: {
    label: 'Órdenes (Compra/Planta)',
    color: '#2563eb',
  },
} satisfies ChartConfig;

function getLast6MonthKeys(): Array<{ key: string; label: string }> {
  const now = new Date();
  const list: Array<{ key: string; label: string }> = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    list.push({ key, label: `${MONTHS_ES[d.getMonth()]} ${String(d.getFullYear()).slice(-2)}` });
  }
  return list;
}

export function AreaGraph() {
  const { data, isLoading } = useQuery({
    queryKey: ['overview', 'activity-trend'],
    queryFn: async () => {
      const [siRes, poRes, woRes] = await Promise.allSettled([
        fetchClient<any>('/api/resource/sales-invoice?limit_page_length=200'),
        fetchClient<any>('/api/resource/purchase-order?limit_page_length=200'),
        fetchClient<any>('/api/resource/work-order?limit_page_length=200'),
      ]);
      const extract = (r: PromiseSettledResult<any>) => {
        if (r.status !== 'fulfilled') return [];
        const v = r.value;
        if (Array.isArray(v?.data)) return v.data;
        if (Array.isArray(v?.data?.data)) return v.data.data;
        return [];
      };
      return {
        sales: extract(siRes).filter((d: any) => Number(d.docstatus) === 1),
        orders: [...extract(poRes), ...extract(woRes)],
      };
    },
    staleTime: 60 * 1000,
    retry: 1,
  });

  const chartData = useMemo(() => {
    const months = getLast6MonthKeys();
    const map = new Map(
      months.map((m) => [m.key, { month: m.label, ventasCount: 0, ordenesCount: 0 }]),
    );

    for (const s of data?.sales || []) {
      const k = String(s.posting_date || s.creation || '').slice(0, 7);
      const entry = map.get(k);
      if (entry) entry.ventasCount += 1;
    }
    for (const o of data?.orders || []) {
      const k = String(o.transaction_date || o.creation || '').slice(0, 7);
      const entry = map.get(k);
      if (entry) entry.ordenesCount += 1;
    }
    return Array.from(map.values());
  }, [data]);

  const totalOps = chartData.reduce((acc, r) => acc + r.ventasCount + r.ordenesCount, 0);

  return (
    <Card className='rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
      <CardHeader className='flex flex-row flex-wrap items-start justify-between gap-2 pb-2'>
        <div>
          <CardTitle className='text-base font-semibold'>
            Volumen Operativo Mensual
          </CardTitle>
          <CardDescription className='text-xs'>
            Cantidad de ventas confirmadas y órdenes operativas (últimos 6 meses)
          </CardDescription>
        </div>
        <Badge
          variant='outline'
          className='gap-1 border-blue-300 bg-blue-50 text-[11px] font-semibold text-blue-800'
        >
          <IconActivity className='h-3.5 w-3.5' />
          {totalOps} docs
        </Badge>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className='h-[250px] animate-pulse rounded-lg bg-muted/50' />
        ) : (
          <ChartContainer config={chartConfig} className='h-[250px] w-full'>
            <AreaChart accessibilityLayer data={chartData}>
              <CartesianGrid vertical={false} strokeDasharray='3 3' />
              <XAxis
                dataKey='month'
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                fontSize={11}
              />
              <YAxis tickLine={false} axisLine={false} fontSize={11} width={32} allowDecimals={false} />
              <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
              <Area
                dataKey='ordenesCount'
                type='monotone'
                fill='var(--color-ordenesCount)'
                fillOpacity={0.18}
                stroke='var(--color-ordenesCount)'
                strokeWidth={2}
              />
              <Area
                dataKey='ventasCount'
                type='monotone'
                fill='var(--color-ventasCount)'
                fillOpacity={0.22}
                stroke='var(--color-ventasCount)'
                strokeWidth={2}
              />
            </AreaChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}
