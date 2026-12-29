'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  Card,
  CardHeader,
  CardContent,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { fetchClient } from '@/lib/api/fetch-client';

interface SalesInvoiceRow {
  name: string;
  customer_name?: string;
  customer?: string;
  posting_date?: string;
  grand_total?: number;
  currency?: string;
  docstatus?: number;
  is_pos?: number;
}

function formatCop(amount: number): string {
  try {
    return new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0,
    }).format(Number(amount) || 0);
  } catch {
    return `$${Math.round(Number(amount) || 0).toLocaleString('es-CO')}`;
  }
}

function initialsOf(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p.charAt(0).toUpperCase())
      .join('') || 'CL'
  );
}

export function RecentSales() {
  const { data: sales = [], isLoading } = useQuery<SalesInvoiceRow[]>({
    queryKey: ['overview', 'recent-sales'],
    queryFn: async () => {
      try {
        const res = await fetchClient<any>(
          '/api/resource/sales-invoice?limit_page_length=25&order_by=creation&order=desc',
        );
        const raw = Array.isArray(res?.data)
          ? res.data
          : Array.isArray(res?.data?.data)
            ? res.data.data
            : [];
        return raw.filter((inv: SalesInvoiceRow) => Number(inv.docstatus) === 1).slice(0, 5);
      } catch {
        return [];
      }
    },
    staleTime: 60 * 1000,
    retry: 1,
  });

  const totalRecent = sales.reduce((acc, s) => acc + (Number(s.grand_total) || 0), 0);

  return (
    <Card className='h-full rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
      <CardHeader className='flex flex-row flex-wrap items-start justify-between gap-2 pb-3'>
        <div>
          <CardTitle className='text-base font-semibold'>Últimas Ventas</CardTitle>
          <CardDescription className='text-xs'>
            {sales.length > 0
              ? `${sales.length} operaciones recientes · ${formatCop(totalRecent)}`
              : 'Facturas y ventas POS confirmadas en el sistema'}
          </CardDescription>
        </div>
        <Link
          href='/dashboard/ventas/listado'
          className='text-xs font-medium text-emerald-700 hover:underline'
        >
          Ver todas
        </Link>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className='space-y-4'>
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className='h-10 animate-pulse rounded-lg bg-muted/60' />
            ))}
          </div>
        ) : sales.length === 0 ? (
          <div className='flex h-48 flex-col items-center justify-center text-center text-xs text-muted-foreground'>
            <p>Aún no hay ventas confirmadas registradas.</p>
          </div>
        ) : (
          <div className='space-y-4'>
            {sales.map((sale) => {
              const client = sale.customer_name || sale.customer || 'Cliente general';
              return (
                <div key={sale.name} className='flex items-center gap-3'>
                  <Avatar className='h-9 w-9 border border-emerald-200/80'>
                    <AvatarFallback className='bg-emerald-50 text-xs font-semibold text-emerald-800'>
                      {initialsOf(client)}
                    </AvatarFallback>
                  </Avatar>
                  <div className='min-w-0 flex-1'>
                    <div className='flex items-center gap-1.5'>
                      <p className='truncate text-sm font-medium leading-none'>{client}</p>
                      {sale.is_pos === 1 && (
                        <Badge
                          variant='outline'
                          className='h-4 border-teal-300 bg-teal-50 px-1 text-[9px] text-teal-800'
                        >
                          POS
                        </Badge>
                      )}
                    </div>
                    <p className='mt-1 truncate font-mono text-[11px] text-muted-foreground'>
                      {sale.name} · {sale.posting_date || '—'}
                    </p>
                  </div>
                  <div className='text-right text-sm font-semibold text-emerald-900 dark:text-emerald-400'>
                    +{formatCop(Number(sale.grand_total) || 0)}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
