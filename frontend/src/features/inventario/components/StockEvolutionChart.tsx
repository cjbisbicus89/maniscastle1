'use client';

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import { useMovementHistory } from '../hooks/useRealtimeStock';
import { Skeleton } from '@/components/ui/skeleton';

interface Props {
  item_code: string;
  warehouse: string;
}

const fmt = (n: number) =>
  new Intl.NumberFormat('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(n);

export function StockEvolutionChart({ item_code, warehouse }: Props) {
  const { data, isLoading } = useMovementHistory({ item_code, warehouse, limit: 60 });

  if (isLoading) return <Skeleton className='h-64 w-full rounded-md' />;

  const movements = data?.data ?? [];

  if (!movements.length) {
    return (
      <div className='flex items-center justify-center h-40 text-sm text-muted-foreground border rounded-md'>
        Sin movimientos registrados para graficar.
      </div>
    );
  }

  const chartData = [...movements]
    .reverse()
    .map((m) => ({
      label: m.posting_date,
      qty: m.qty_after_transaction,
      type: m.movement_type,
    }));

  const minQty = Math.min(...chartData.map((d) => d.qty));
  const maxQty = Math.max(...chartData.map((d) => d.qty));

  return (
    <ResponsiveContainer width='100%' height={250}>
      <LineChart data={chartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
        <CartesianGrid strokeDasharray='3 3' stroke='#e5e7eb' />
        <XAxis
          dataKey='label'
          tick={{ fontSize: 10 }}
          interval='preserveStartEnd'
          tickLine={false}
        />
        <YAxis
          tick={{ fontSize: 10 }}
          domain={[Math.max(0, minQty - 5), maxQty + 5]}
          tickLine={false}
          axisLine={false}
          tickFormatter={(v) => fmt(v)}
        />
        <Tooltip
          formatter={(value: number) => [fmt(value), 'Stock']}
          labelStyle={{ fontSize: 11 }}
          contentStyle={{ fontSize: 11, borderRadius: '6px' }}
        />
        {minQty <= 0 && <ReferenceLine y={0} stroke='#ef4444' strokeDasharray='4 2' />}
        <Line
          type='monotone'
          dataKey='qty'
          stroke='#16a34a'
          strokeWidth={2}
          dot={{ r: 2, fill: '#16a34a' }}
          activeDot={{ r: 5 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
