'use client';

import { LabelList, Pie, PieChart } from 'recharts';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent
} from '@/components/ui/chart';
import { IconTrendingUp, IconTrendingDown } from '@tabler/icons-react';
import { WarehouseStock } from '../services/dashboard.types';
import { formatNumber } from '@/lib/utils';

interface StockWarehousePieProps {
  data: WarehouseStock[];
}

const chartConfig = {
  stock_qty: {
    label: 'Stock'
  },
  warehouse1: {
    label: 'Almacén 1',
    color: 'var(--chart-1)'
  },
  warehouse2: {
    label: 'Almacén 2',
    color: 'var(--chart-2)'
  },
  warehouse3: {
    label: 'Almacén 3',
    color: 'var(--chart-3)'
  },
  warehouse4: {
    label: 'Almacén 4',
    color: 'var(--chart-4)'
  },
  warehouse5: {
    label: 'Almacén 5',
    color: 'var(--chart-5)'
  }
} satisfies ChartConfig;

export function StockWarehousePie({ data }: StockWarehousePieProps) {
  const trend = 2.3;

  return (
    <Card className='flex h-full flex-col rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
      <CardHeader className='items-center pb-0'>
        <CardTitle>
          Stock por Almacén
          <Badge variant='outline' className='ml-2'>
            <IconTrendingUp />
            {trend.toFixed(1)}%
          </Badge>
        </CardTitle>
        <CardDescription>Distribución actual</CardDescription>
      </CardHeader>
      <CardContent className='flex flex-1 items-center justify-center pb-0'>
        <ChartContainer
          config={chartConfig}
          className='[&_.recharts-text]:fill-background mx-auto aspect-square max-h-[300px] min-h-[250px]'
        >
          <PieChart>
            <ChartTooltip
              content={
                <ChartTooltipContent
                  nameKey='stock_qty'
                  hideLabel
                  formatter={(value) =>
                    formatNumber(Number(value), { minimumFractionDigits: 0, maximumFractionDigits: 0 })
                  }
                />
              }
            />
            <Pie
              data={data}
              innerRadius={30}
              dataKey='stock_qty'
              radius={10}
              cornerRadius={8}
              paddingAngle={4}
            >
              <LabelList
                dataKey='stock_qty'
                stroke='none'
                fontSize={12}
                fontWeight={500}
                fill='currentColor'
                formatter={(value: number) =>
                  formatNumber(value, { minimumFractionDigits: 0, maximumFractionDigits: 0 })
                }
              />
            </Pie>
          </PieChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
