'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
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
import { IconTrendingUp } from '@tabler/icons-react';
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
  ventas: {
    label: 'Ventas (COP)',
    color: '#15803d',
  },
  compras: {
    label: 'Compras (COP)',
    color: '#d97706',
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

export function BarGraph() {
  const { data, isLoading } = useQuery({
    queryKey: ['overview', 'sales-vs-purchases'],
    queryFn: async () => {
      const [siRes, poRes] = await Promise.allSettled([
        fetchClient<any>('/api/resource/sales-invoice?limit_page_length=200'),
        fetchClient<any>('/api/resource/purchase-order?limit_page_length=200'),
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
        purchases: extract(poRes).filter((d: any) => Number(d.docstatus) !== 2),
      };
    },
    staleTime: 60 * 1000,
    retry: 1,
  });

  const chartData = useMemo(() => {
    const months = getLast6MonthKeys();
    const map = new Map(months.map((m) => [m.key, { month: m.label, ventas: 0, compras: 0 }]));

    for (const s of data?.sales || []) {
      const k = String(s.posting_date || s.creation || '').slice(0, 7);
      const entry = map.get(k);
      if (entry) entry.ventas += Number(s.grand_total) || 0;
    }
    for (const p of data?.purchases || []) {
      const k = String(p.transaction_date || p.creation || '').slice(0, 7);
      const entry = map.get(k);
      if (entry) entry.compras += Number(p.grand_total) || 0;
    }
    return Array.from(map.values());
  }, [data]);

  const totalVentas = chartData.reduce((acc, r) => acc + r.ventas, 0);

  return (
    <Card className='rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
      <CardHeader className='flex flex-row flex-wrap items-start justify-between gap-2 pb-2'>
        <div>
          <CardTitle className='flex items-center gap-2 text-base font-semibold'>
            Ventas vs. Compras (Últimos 6 meses)
          </CardTitle>
          <CardDescription className='text-xs'>
            Comparativo mensual real en pesos colombianos (COP)
          </CardDescription>
        </div>
        <Badge
          variant='outline'
          className='gap-1 border-emerald-300 bg-emerald-50 text-[11px] font-semibold text-emerald-800'
        >
          <IconTrendingUp className='h-3.5 w-3.5' />
          ${Math.round(totalVentas).toLocaleString('es-CO')}
        </Badge>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className='h-[250px] animate-pulse rounded-lg bg-muted/50' />
        ) : (
          <ChartContainer config={chartConfig} className='h-[250px] w-full'>
            <BarChart accessibilityLayer data={chartData}>
              <CartesianGrid vertical={false} strokeDasharray='3 3' />
              <XAxis
                dataKey='month'
                tickLine={false}
                tickMargin={8}
                axisLine={false}
                fontSize={11}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                fontSize={11}
                width={54}
                tickFormatter={(v) =>
                  v >= 1_000_000
                    ? `${(v / 1_000_000).toFixed(1)}M`
                    : v >= 1_000
                      ? `${Math.round(v / 1_000)}k`
                      : String(v)
                }
              />
              <ChartTooltip
                cursor={{ fill: 'rgba(21, 128, 61, 0.06)' }}
                content={<ChartTooltipContent indicator='dashed' />}
              />
              <Bar dataKey='ventas' fill='var(--color-ventas)' radius={[4, 4, 0, 0]} />
              <Bar dataKey='compras' fill='var(--color-compras)' radius={[4, 4, 0, 0]} />
            </BarChart>
          </ChartContainer>
        )}
      </CardContent>
    </Card>
  );
}
