'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Cell, Pie, PieChart } from 'recharts';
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
import { fetchClient } from '@/lib/api/fetch-client';

const SLICE_COLORS = ['#15803d', '#0284c7', '#d97706', '#7c3aed', '#0d9488'];

const chartConfig = {
  qty: {
    label: 'Unidades en Stock',
  },
} satisfies ChartConfig;

export function PieGraph() {
  const { data: rows = [], isLoading } = useQuery<any[]>({
    queryKey: ['overview', 'stock-by-warehouse'],
    queryFn: async () => {
      try {
        const res = await fetchClient<any>('/inventory/stock/current?only_positive=true&limit=200');
        return Array.isArray(res?.data) ? res.data : [];
      } catch {
        return [];
      }
    },
    staleTime: 60 * 1000,
    retry: 1,
  });

  const { chartData, totalUnits } = useMemo(() => {
    const byWh = new Map<string, number>();
    for (const r of rows) {
      const wh = String(r.warehouse || 'Sin bodega').replace(/\s*-\s*MC$/i, '');
      const qty = Math.max(0, Number(r.actual_qty) || 0);
      if (qty > 0) {
        byWh.set(wh, (byWh.get(wh) || 0) + qty);
      }
    }
    const sorted = Array.from(byWh.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, qty], idx) => ({
        name,
        qty: Math.round(qty * 100) / 100,
        fill: SLICE_COLORS[idx % SLICE_COLORS.length],
      }));
    const total = sorted.reduce((acc, s) => acc + s.qty, 0);
    return { chartData: sorted, totalUnits: Math.round(total * 100) / 100 };
  }, [rows]);

  return (
    <Card className='flex h-full flex-col rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
      <CardHeader className='flex flex-row flex-wrap items-start justify-between gap-2 pb-2'>
        <div>
          <CardTitle className='text-base font-semibold'>Stock por Bodega</CardTitle>
          <CardDescription className='text-xs'>
            Distribución actual de existencias en inventario
          </CardDescription>
        </div>
        <Badge
          variant='outline'
          className='border-emerald-300 bg-emerald-50 text-[11px] font-semibold text-emerald-800'
        >
          {totalUnits.toLocaleString('es-CO')} uds
        </Badge>
      </CardHeader>
      <CardContent className='flex flex-1 flex-col items-center justify-center gap-3 pb-4'>
        {isLoading ? (
          <div className='h-[220px] w-full animate-pulse rounded-lg bg-muted/50' />
        ) : chartData.length === 0 ? (
          <div className='flex h-[220px] items-center justify-center text-xs text-muted-foreground'>
            Sin existencias positivas registradas en bodega.
          </div>
        ) : (
          <>
            <ChartContainer
              config={chartConfig}
              className='mx-auto aspect-square h-[190px] w-[190px]'
            >
              <PieChart>
                <ChartTooltip content={<ChartTooltipContent nameKey='name' />} />
                <Pie
                  data={chartData}
                  dataKey='qty'
                  nameKey='name'
                  innerRadius={48}
                  outerRadius={82}
                  paddingAngle={2}
                >
                  {chartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Pie>
              </PieChart>
            </ChartContainer>

            <div className='grid w-full grid-cols-1 gap-1.5 text-xs'>
              {chartData.map((item) => (
                <div key={item.name} className='flex items-center justify-between gap-2'>
                  <div className='flex min-w-0 items-center gap-2'>
                    <span
                      className='h-2.5 w-2.5 shrink-0 rounded-full'
                      style={{ backgroundColor: item.fill }}
                    />
                    <span className='truncate text-muted-foreground'>{item.name}</span>
                  </div>
                  <span className='font-semibold text-foreground'>
                    {item.qty.toLocaleString('es-CO')}
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
