'use client';

import { Bar, BarChart, XAxis } from 'recharts';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent
} from '@/components/ui/chart';
import { IconTrendingDown, IconTrendingUp } from '@tabler/icons-react';
import { MonthlyData } from '../services/dashboard.types';
import { formatNumber } from '@/lib/utils';

interface ComprasProduccionBarProps {
  data: MonthlyData[];
}

const chartConfig = {
  compras: {
    label: 'Compras',
    color: 'var(--chart-1)'
  },
  produccion: {
    label: 'Producción',
    color: 'var(--chart-2)'
  }
} satisfies ChartConfig;

const CustomHatchedBar = (
  props: React.SVGProps<SVGRectElement> & {
    dataKey?: string;
    isHatched?: boolean;
  }
) => {
  const { fill, x, y, width, height, dataKey } = props;
  const isHatched = props.isHatched ?? true;

  return (
    <>
      <rect
        rx={4}
        x={x}
        y={y}
        width={width}
        height={height}
        stroke='none'
        fill={isHatched ? `url(#hatched-bar-pattern-${dataKey})` : fill}
      />
      <defs>
        <pattern
          key={dataKey}
          id={`hatched-bar-pattern-${dataKey}`}
          x='0'
          y='0'
          width='5'
          height='5'
          patternUnits='userSpaceOnUse'
          patternTransform='rotate(-45)'
        >
          <rect width='10' height='10' opacity={0.5} fill={fill}></rect>
          <rect width='1' height='10' fill={fill}></rect>
        </pattern>
      </defs>
    </>
  );
};

const DottedBackgroundPattern = () => {
  return (
    <pattern
      id='default-multiple-pattern-dots'
      x='0'
      y='0'
      width='10'
      height='10'
      patternUnits='userSpaceOnUse'
    >
      <circle
        className='dark:text-muted/40 text-muted'
        cx='2'
        cy='2'
        r='1'
        fill='currentColor'
      />
    </pattern>
  );
};

export function ComprasProduccionBar({ data }: ComprasProduccionBarProps) {
  const prevCompras = data.length > 1 ? Number(data[data.length - 2]?.compras || 0) : 0;
  const currCompras = data.length > 1 ? Number(data[data.length - 1]?.compras || 0) : 0;
  const trend =
    prevCompras > 0
      ? ((currCompras - prevCompras) / prevCompras) * 100
      : currCompras > 0
        ? 100
        : 0;

  return (
    <Card className='rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
      <CardHeader>
        <CardTitle>
          Compras vs Producción
          <Badge variant='outline' className='ml-2'>
            {trend >= 0 ? <IconTrendingUp /> : <IconTrendingDown />}
            {Math.abs(trend).toFixed(1)}%
          </Badge>
        </CardTitle>
        <CardDescription>Últimos 6 meses</CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig}>
          <BarChart accessibilityLayer data={data}>
            <rect
              x='0'
              y='0'
              width='100%'
              height='85%'
              fill='url(#default-multiple-pattern-dots)'
            />
            <defs>
              <DottedBackgroundPattern />
            </defs>
            <XAxis
              dataKey='month'
              tickLine={false}
              tickMargin={10}
              axisLine={false}
              tickFormatter={(value) => value.slice(0, 3)}
            />
            <ChartTooltip
              cursor={false}
              content={
                <ChartTooltipContent
                  indicator='dashed'
                  hideLabel
                  formatter={(value) =>
                    formatNumber(Number(value), { minimumFractionDigits: 0, maximumFractionDigits: 0 })
                  }
                />
              }
            />
            <Bar
              dataKey='compras'
              color='var(--chart-1)'
              fill='var(--color-compras)'
              shape={<CustomHatchedBar isHatched={false} />}
              radius={4}
            />
            <Bar
              dataKey='produccion'
              fill='var(--color-produccion)'
              shape={<CustomHatchedBar />}
              radius={4}
            />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
