'use client';

import { differenceInDays } from 'date-fns';
import { useBatchFefo } from '../hooks/useRealtimeStock';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { AlertTriangle, CheckCircle, XCircle } from 'lucide-react';

interface Props {
  item_code: string;
  warehouse: string;
}

type ExpiryVariant = 'default' | 'secondary' | 'destructive' | 'outline';

interface ExpiryStatus {
  label: string;
  variant: ExpiryVariant;
  icon: React.ReactNode;
  rowClass: string;
}

function getExpiryStatus(expiry_date: string | null): ExpiryStatus {
  if (!expiry_date) {
    return {
      label: 'Sin fecha',
      variant: 'secondary',
      icon: null,
      rowClass: '',
    };
  }
  const days = differenceInDays(new Date(expiry_date), new Date());
  if (days < 0) {
    return {
      label: `Vencido (${Math.abs(days)}d)`,
      variant: 'destructive',
      icon: <XCircle className='h-3.5 w-3.5 text-red-600' />,
      rowClass: 'bg-red-50/50',
    };
  }
  if (days <= 30) {
    return {
      label: `${days}d restantes`,
      variant: 'destructive',
      icon: <AlertTriangle className='h-3.5 w-3.5 text-orange-500' />,
      rowClass: 'bg-orange-50/50',
    };
  }
  if (days <= 90) {
    return {
      label: `${days}d restantes`,
      variant: 'outline',
      icon: <AlertTriangle className='h-3.5 w-3.5 text-yellow-500' />,
      rowClass: 'bg-yellow-50/30',
    };
  }
  return {
    label: `${days}d restantes`,
    variant: 'default',
    icon: <CheckCircle className='h-3.5 w-3.5 text-green-600' />,
    rowClass: '',
  };
}

const fmt = (n: number) =>
  new Intl.NumberFormat('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(n);

export function FefoBatchList({ item_code, warehouse }: Props) {
  const { data, isLoading } = useBatchFefo(item_code, warehouse);
  const batches = data?.data ?? [];

  if (isLoading) return <Skeleton className='h-32 w-full rounded-md' />;

  if (!batches.length) {
    return (
      <div className='p-4 text-center text-sm text-muted-foreground border rounded-md'>
        Sin lotes registrados para este ítem/bodega.
      </div>
    );
  }

  return (
    <div className='overflow-hidden rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
      <div className='border-b border-emerald-950/5 bg-slate-50/90 px-3 py-1.5 text-[11px] font-medium text-slate-600 sm:hidden'>
        Desliza horizontalmente para ver todas las columnas →
      </div>
      <div className='overflow-x-auto [touch-action:pan-x_pan-y] [-webkit-overflow-scrolling:touch]'>
        <table className='w-full text-sm'>
        <thead className='bg-muted/50'>
          <tr>
            <th className='p-3 text-left font-medium'>Orden FEFO</th>
            <th className='p-3 text-left font-medium'>Lote</th>
            <th className='p-3 text-right font-medium'>Cantidad</th>
            <th className='p-3 text-center font-medium'>Vencimiento</th>
            <th className='p-3 text-center font-medium'>Fabricación</th>
            <th className='p-3 text-center font-medium'>Estado</th>
          </tr>
        </thead>
        <tbody>
          {batches.map((b, idx) => {
            const status = getExpiryStatus(b.expiry_date);
            return (
              <tr key={b.batch_no} className={`border-t hover:bg-muted/30 ${status.rowClass}`}>
                <td className='p-3 text-muted-foreground text-xs font-mono text-center'>
                  #{idx + 1}
                </td>
                <td className='p-3 font-mono font-medium text-xs'>{b.batch_no}</td>
                <td className='p-3 text-right font-bold text-green-700'>{fmt(b.qty)}</td>
                <td className='p-3 text-center text-xs text-muted-foreground'>
                  {b.expiry_date ?? '—'}
                </td>
                <td className='p-3 text-center text-xs text-muted-foreground'>
                  {b.manufacturing_date ?? '—'}
                </td>
                <td className='p-3 text-center'>
                  <div className='flex items-center justify-center gap-1'>
                    {status.icon}
                    <Badge variant={status.variant} className='text-[10px] whitespace-nowrap'>
                      {status.label}
                    </Badge>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot className='bg-muted/30 border-t-2'>
          <tr>
            <td colSpan={2} className='p-3 text-sm font-semibold'>
              {batches.length} lotes
            </td>
            <td className='p-3 text-right font-bold text-green-700'>
              {fmt(batches.reduce((s, b) => s + b.qty, 0))}
            </td>
            <td colSpan={3}></td>
          </tr>
        </tfoot>
      </table>
    </div>
    </div>
  );
}
