'use client';

import { useMovementHistory } from '../hooks/useRealtimeStock';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowUpCircle, ArrowDownCircle, ArrowRightLeft, AlertTriangle, XCircle } from 'lucide-react';
import { differenceInDays } from 'date-fns';
import type { MovementHistoryFilters } from '../types/realtime-stock.types';

function getBatchExpiryBadge(batch_no: string | null, expiry_date: string | null) {
  if (!batch_no) return null;
  if (!expiry_date) {
    return (
      <Badge variant='outline' className='text-[10px]'>{batch_no}</Badge>
    );
  }
  const days = differenceInDays(new Date(expiry_date), new Date());
  if (days < 0) {
    return (
      <div className='flex flex-col gap-0.5'>
        <div className='flex items-center gap-1'>
          <XCircle className='h-3 w-3 text-red-600 flex-shrink-0' />
          <Badge variant='destructive' className='text-[10px]'>{batch_no}</Badge>
        </div>
        <span className='text-[10px] text-red-600 font-medium'>Vencido ({Math.abs(days)}d)</span>
      </div>
    );
  }
  if (days <= 30) {
    return (
      <div className='flex flex-col gap-0.5'>
        <div className='flex items-center gap-1'>
          <AlertTriangle className='h-3 w-3 text-orange-500 flex-shrink-0' />
          <Badge variant='destructive' className='text-[10px] bg-orange-500'>{batch_no}</Badge>
        </div>
        <span className='text-[10px] text-orange-600 font-medium'>{days}d restantes</span>
      </div>
    );
  }
  if (days <= 90) {
    return (
      <div className='flex flex-col gap-0.5'>
        <div className='flex items-center gap-1'>
          <AlertTriangle className='h-3 w-3 text-yellow-500 flex-shrink-0' />
          <Badge variant='outline' className='text-[10px] border-yellow-400 text-yellow-700'>{batch_no}</Badge>
        </div>
        <span className='text-[10px] text-yellow-600'>{days}d restantes</span>
      </div>
    );
  }
  return (
    <div className='flex flex-col gap-0.5'>
      <Badge variant='outline' className='text-[10px] border-green-400 text-green-700'>{batch_no}</Badge>
      <span className='text-[10px] text-green-600'>{days}d restantes</span>
    </div>
  );
}

const fmt = (n: number, max = 2) =>
  new Intl.NumberFormat('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: max }).format(n);

export function MovementHistoryTable({
  filters = {}
}: { filters?: MovementHistoryFilters }) {
  const { data, isLoading, error } = useMovementHistory(filters);
  const rows = data?.data || [];

  if (isLoading) return <TableSkeleton />;
  if (error) {
    return (
      <div className='p-6 border rounded-md bg-red-50 text-red-700'>
        Error: {String(error)}
      </div>
    );
  }

  if (!rows.length) {
    return (
      <div className='p-6 border rounded-md bg-muted/30 text-center text-muted-foreground'>
        No hay movimientos con los filtros actuales.
      </div>
    );
  }

  return (
    <div className='rounded-md border overflow-x-auto'>
      <table className='w-full text-sm'>
        <thead className='bg-muted/50 sticky top-0'>
          <tr>
            <th className='p-3 text-left'>Tipo</th>
            <th className='p-3 text-left'>Fecha/Hora</th>
            <th className='p-3 text-left'>Usuario</th>
            <th className='p-3 text-left'>Producto</th>
            <th className='p-3 text-left'>Bodega</th>
            <th className='p-3 text-right'>Cantidad</th>
            <th className='p-3 text-right'>Saldo Post.</th>
            <th className='p-3 text-right'>Impacto COP</th>
            <th className='p-3 text-left'>Documento</th>
            <th className='p-3 text-left'>Descripción</th>
            <th className='p-3 text-left'>Lote</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => {
            const isEntry = m.movement_type === 'ENTRADA';
            const isTransfer = m.movement_type === 'TRANSFERENCIA';
            const isExit = m.movement_type === 'SALIDA';
            const colorQty = isEntry
              ? 'text-green-700'
              : isTransfer
                ? 'text-blue-700'
                : 'text-red-700';

            return (
              <tr key={m.name} className='border-t hover:bg-muted/30'>
                <td className='p-3'>
                  {isEntry && (
                    <span className='flex items-center gap-1 text-green-600 font-medium text-xs whitespace-nowrap'>
                      <ArrowUpCircle className='h-4 w-4' /> ENTRADA
                    </span>
                  )}
                  {isExit && (
                    <span className='flex items-center gap-1 text-red-600 font-medium text-xs whitespace-nowrap'>
                      <ArrowDownCircle className='h-4 w-4' /> SALIDA
                    </span>
                  )}
                  {isTransfer && (
                    <span className='flex items-center gap-1 text-blue-600 font-medium text-xs whitespace-nowrap'>
                      <ArrowRightLeft className='h-4 w-4' /> TRANSFER
                    </span>
                  )}
                </td>
                <td className='p-3 text-xs text-muted-foreground whitespace-nowrap'>
                  <div>{m.posting_date}</div>
                  <div className='text-[10px] opacity-70'>{m.posting_time?.substring(0, 8)}</div>
                </td>
                <td className='p-3 text-xs text-muted-foreground'>{m.owner}</td>
                <td className='p-3 font-medium'>{m.item_code}</td>
                <td className='p-3 text-muted-foreground text-xs max-w-[200px]'>
                  {isTransfer && m.from_warehouse && m.to_warehouse ? (
                    <span>
                      <b>{m.from_warehouse}</b>
                      <br />→ <b>{m.to_warehouse}</b>
                    </span>
                  ) : (
                    m.warehouse
                  )}
                </td>
                <td className={`p-3 text-right font-bold ${colorQty} whitespace-nowrap`}>
                  {isEntry ? '+' : isTransfer ? '↔' : '-'}
                  {fmt(m.qty_display)} {m.stock_uom}
                </td>
                <td className='p-3 text-right text-blue-700 font-medium whitespace-nowrap'>
                  {fmt(m.qty_after_transaction)} {m.stock_uom}
                </td>
                <td
                  className={`p-3 text-right font-mono text-xs whitespace-nowrap ${
                    m.value_impact >= 0 ? 'text-green-600' : 'text-red-600'
                  }`}
                >
                  {m.value_impact >= 0 ? '+' : ''}${fmt(m.value_impact, 0)}
                </td>
                <td className='p-3'>
                  <div className='flex flex-col'>
                    <Badge variant='secondary' className='w-fit text-[10px]'>
                      {m.voucher_type}
                    </Badge>
                    <span className='text-xs text-muted-foreground mt-0.5'>{m.voucher_no}</span>
                  </div>
                </td>
                <td className='p-3 text-xs'>
                  <div className='max-w-[220px]'>
                    <p className='font-medium'>{m.description}</p>
                    {m.voucher_metadata?.workflow_state && (
                      <Badge variant='outline' className='text-[10px] mt-0.5'>
                        {m.voucher_metadata.workflow_state}
                      </Badge>
                    )}
                  </div>
                </td>
                <td className='p-3 min-w-[120px]'>
                  {m.batch_no
                    ? getBatchExpiryBadge(m.batch_no, m.batch_expiry_date)
                    : <span className='text-muted-foreground'>—</span>
                  }
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function TableSkeleton() {
  return (
    <div className='rounded-md border'>
      <table className='w-full'>
        <thead className='bg-muted/50'>
          <tr>
            {[...Array(11)].map((_, i) => (
              <th key={i} className='p-3'>
                <Skeleton className='h-4 w-full' />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {[...Array(8)].map((_, i) => (
            <tr key={i} className='border-t'>
              {[...Array(11)].map((_, j) => (
                <td key={j} className='p-3'>
                  <Skeleton className='h-4 w-full' />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
