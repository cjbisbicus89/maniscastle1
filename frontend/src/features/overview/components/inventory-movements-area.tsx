'use client';

import { Area, AreaChart, CartesianGrid, XAxis } from 'recharts';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent
} from '@/components/ui/chart';
import { IconTrendingUp, IconTrendingDown } from '@tabler/icons-react';
import { MonthlyMovements } from '../services/dashboard.types';
import { formatNumber } from '@/lib/utils';

interface InventoryMovementsAreaProps {
  data: MonthlyMovements[];
}

const chartConfig = {
  entradas: {
    label: 'Entradas',
    color: 'var(--chart-1)'
  },
  salidas: {
    label: 'Salidas',
    color: 'var(--chart-2)'
  }
} satisfies ChartConfig;

const DottedBackgroundPattern = ({ config }: { config: ChartConfig }) => {
  const items = Object.fromEntries(
    Object.entries(config).map(([key, value]) => [key, value.color])
  );
  return (
    <>
      {Object.entries(items).map(([key, value]) => (
        <pattern
          key={key}
          id={`dotted-background-pattern-${key}`}
          x='0'
          y='0'
          width='7'
          height='7'
          patternUnits='userSpaceOnUse'
        >
          <circle cx='5' cy='5' r='1.5' fill={value} opacity={0.5}></circle>
        </pattern>
      ))}
    </>
  );
};

export function InventoryMovementsArea({ data }: InventoryMovementsAreaProps) {
  const prevEntradas = data.length > 1 ? Number(data[data.length - 2].entradas || 0) : 0;
  const lastEntradas = data.length > 1 ? Number(data[data.length - 1].entradas || 0) : 0;
  const rawTrend =
    data.length > 1 && prevEntradas > 0
      ? ((lastEntradas - prevEntradas) / prevEntradas) * 100
      : lastEntradas > 0
        ? 100
        : 0;
  const trend = Number.isFinite(rawTrend) ? rawTrend : 0;

  return (
    <Card className='rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
      <CardHeader>
        <CardTitle>
          Movimientos de Inventario
          <Badge variant='outline' className='ml-2'>
            {trend >= 0 ? <IconTrendingUp /> : <IconTrendingDown />}
            {Math.abs(trend).toFixed(1)}%
          </Badge>
        </CardTitle>
        <CardDescription>Entradas y salidas - Últimos 12 meses</CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig}>
          <AreaChart accessibilityLayer data={data}>
            <CartesianGrid vertical={false} strokeDasharray='3 3' />
            <XAxis
              dataKey='month'
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              tickFormatter={(value) => value.slice(0, 3)}
            />
            <ChartTooltip
              cursor={false}
              content={
                <ChartTooltipContent
                  formatter={(value) =>
                    formatNumber(Number(value), { minimumFractionDigits: 0, maximumFractionDigits: 0 })
                  }
                />
              }
            />
            <defs>
              <DottedBackgroundPattern config={chartConfig} />
            </defs>
            <Area
              dataKey='salidas'
              type='natural'
              fill='url(#dotted-background-pattern-salidas)'
              fillOpacity={0.4}
              stroke='var(--color-salidas)'
              stackId='a'
              strokeWidth={0.8}
            />
            <Area
              dataKey='entradas'
              type='natural'
              fill='url(#dotted-background-pattern-entradas)'
              fillOpacity={0.4}
              stroke='var(--color-entradas)'
              stackId='a'
              strokeWidth={0.8}
            />
          </AreaChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
