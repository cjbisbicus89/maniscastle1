'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import PageContainer from '@/components/layout/page-container';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  IconCash,
  IconCreditCard,
  IconEye,
  IconFileInvoice,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconWallet,
} from '@tabler/icons-react';
import ventasManagementService from '@/features/ventas/services/ventas-management.service';
import type { POSInvoice, PaymentEntry, SalesInvoice } from '@/features/ventas/types/ventas.types';
import { useStatusTranslation } from '@/lib/utils/translation-utils';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';

interface UnifiedInvoiceRow {
  id: string;
  kind: 'POS' | 'VENTA';
  customer: string;
  date: string;
  dueDate?: string;
  total: number;
  paid: number;
  pending: number;
  status: string;
  docstatus: number;
  href: string;
}

function getBillingBadgeClass(status: string, docstatus: number): string {
  if (docstatus === 2 || status === 'Cancelled') {
    return 'bg-red-100 text-red-800 border-red-300';
  }
  if (docstatus === 0 || status === 'Draft') {
    return 'bg-slate-100 text-slate-700 border-slate-300';
  }
  if (status === 'Paid' || status === 'Consolidated') {
    return 'bg-emerald-100 text-emerald-800 border-emerald-300';
  }
  if (status === 'Overdue') {
    return 'bg-rose-100 text-rose-800 border-rose-300';
  }
  return 'bg-amber-100 text-amber-900 border-amber-300';
}

export default function FacturacionCentroPage() {
  const { translateStatus } = useStatusTranslation();
  const { getPermissionForPath } = useDynamicMenu();

  const factPerm = getPermissionForPath('/dashboard/facturacion');
  const posPerm = getPermissionForPath('/dashboard/ventas/pos');
  const ventasPerm = getPermissionForPath('/dashboard/ventas/listado');
  const canCreateInvoice = Boolean(factPerm?.canCreate || ventasPerm?.canCreate);
  const canCreatePos = Boolean(factPerm?.canCreate || posPerm?.canCreate);

  const [salesInvoices, setSalesInvoices] = useState<SalesInvoice[]>([]);
  const [posInvoices, setPosInvoices] = useState<POSInvoice[]>([]);
  const [payments, setPayments] = useState<PaymentEntry[]>([]);
  const [loading, setLoading] = useState(true);

  // Filtros
  const [searchQuery, setSearchQuery] = useState('');
  const [channelFilter, setChannelFilter] = useState<'ALL' | 'POS' | 'VENTA'>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const loadBillingData = async () => {
    setLoading(true);
    try {
      const [siRes, posRes, payRes] = await Promise.allSettled([
        ventasManagementService.getSalesInvoices({ page: 1, page_size: 100, order_by: 'creation', order: 'desc' }),
        ventasManagementService.getPOSInvoices({ page: 1, page_size: 100, order_by: 'creation', order: 'desc' }),
        ventasManagementService.getPaymentEntries({ page: 1, page_size: 100 }),
      ]);

      const extract = <T,>(r: PromiseSettledResult<any>): T[] => {
        if (r.status !== 'fulfilled') return [];
        const d = r.value?.data;
        if (Array.isArray(d)) return d;
        if (Array.isArray(d?.data)) return d.data;
        return [];
      };

      setSalesInvoices(extract<SalesInvoice>(siRes));
      setPosInvoices(extract<POSInvoice>(posRes));
      setPayments(extract<PaymentEntry>(payRes));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBillingData();
  }, []);

  const inRange = (dateStr?: string) => {
    if (!dateStr) return true;
    const d = dateStr.slice(0, 10);
    if (dateFrom && d < dateFrom) return false;
    if (dateTo && d > dateTo) return false;
    return true;
  };

  const unifiedRows = useMemo<UnifiedInvoiceRow[]>(() => {
    const posRows: UnifiedInvoiceRow[] = posInvoices.map((p) => {
      const total = Number(p.grand_total || 0);
      const paid = Number(p.paid_amount || 0);
      return {
        id: p.name,
        kind: 'POS',
        customer: p.customer_name || p.customer || 'Cliente Contado',
        date: p.posting_date || '',
        total,
        paid,
        pending: Math.max(0, total - paid),
        status: p.status || '',
        docstatus: Number(p.docstatus ?? 0),
        href: `/dashboard/ventas/pos/detalle/${encodeURIComponent(p.name)}`,
      };
    });

    const siRows: UnifiedInvoiceRow[] = salesInvoices.map((s) => {
      const total = Number(s.grand_total || 0);
      const paid = Number(s.paid_amount || 0);
      const pending =
        s.outstanding_amount !== undefined
          ? Math.max(0, Number(s.outstanding_amount))
          : Math.max(0, total - paid);
      return {
        id: s.name,
        kind: 'VENTA',
        customer: s.customer_name || s.customer || 'Cliente',
        date: s.posting_date || '',
        dueDate: s.due_date,
        total,
        paid,
        pending,
        status: s.status || '',
        docstatus: Number(s.docstatus ?? 0),
        href: `/dashboard/ventas/listado/detalle/${encodeURIComponent(s.name)}`,
      };
    });

    return [...siRows, ...posRows].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [salesInvoices, posInvoices]);

  const filteredRows = useMemo(() => {
    return unifiedRows.filter((row) => {
      if (channelFilter !== 'ALL' && row.kind !== channelFilter) return false;
      if (!inRange(row.date)) return false;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        row.id.toLowerCase().includes(q) ||
        row.customer.toLowerCase().includes(q)
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unifiedRows, channelFilter, dateFrom, dateTo, searchQuery]);

  const activeRows = useMemo(
    () => filteredRows.filter((r) => r.docstatus !== 2 && r.status !== 'Cancelled'),
    [filteredRows]
  );

  const totalBilled = useMemo(
    () => activeRows.reduce((acc, r) => acc + r.total, 0),
    [activeRows]
  );

  const totalCollected = useMemo(
    () => activeRows.reduce((acc, r) => acc + r.paid, 0),
    [activeRows]
  );

  const totalPending = useMemo(
    () => activeRows.reduce((acc, r) => acc + r.pending, 0),
    [activeRows]
  );

  const filteredPayments = useMemo(
    () => payments.filter((p) => inRange(p.posting_date)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [payments, dateFrom, dateTo]
  );

  return (
    <PageContainer
      scrollable={true}
      pageTitle='Centro de Facturación y Cartera'
      pageDescription='Consolidado financiero de facturas de venta, ventas POS, recaudos y cuentas por cobrar sincronizadas con ERPNext'
      pageHeaderAction={
        <div className='flex flex-wrap items-center gap-2'>
          <Button variant='outline' size='sm' onClick={loadBillingData} disabled={loading}>
            <IconRefresh className='mr-2 h-4 w-4' />
            Actualizar
          </Button>
          {canCreatePos && (
            <Link href='/dashboard/ventas/pos/nueva'>
              <Button variant='outline' size='sm'>
                <IconCash className='mr-1.5 h-4 w-4' />
                Nueva Venta POS
              </Button>
            </Link>
          )}
          {canCreateInvoice && (
            <Link href='/dashboard/ventas/listado/nueva'>
              <Button size='sm'>
                <IconPlus className='mr-1.5 h-4 w-4' />
                Nueva Factura
              </Button>
            </Link>
          )}
        </div>
      }
    >
      <div className='space-y-6'>
        {/* KPIs Financieros */}
        <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4'>
          <Card>
            <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
              <CardTitle className='text-sm font-medium text-muted-foreground'>
                Total Facturado
              </CardTitle>
              <IconFileInvoice className='h-4 w-4 text-blue-600' />
            </CardHeader>
            <CardContent>
              <div className='text-2xl font-bold'>
                {loading ? '...' : `$${totalBilled.toLocaleString('es-CO')}`}
              </div>
              <p className='text-xs text-muted-foreground'>
                {activeRows.length} documento(s) activos
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
              <CardTitle className='text-sm font-medium text-muted-foreground'>
                Total Recaudado
              </CardTitle>
              <IconCash className='h-4 w-4 text-emerald-600' />
            </CardHeader>
            <CardContent>
              <div className='text-2xl font-bold text-emerald-700'>
                {loading ? '...' : `$${totalCollected.toLocaleString('es-CO')}`}
              </div>
              <p className='text-xs text-muted-foreground'>
                {filteredPayments.length} pago(s) registrados
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
              <CardTitle className='text-sm font-medium text-muted-foreground'>
                Cartera Pendiente
              </CardTitle>
              <IconWallet className='h-4 w-4 text-amber-600' />
            </CardHeader>
            <CardContent>
              <div className='text-2xl font-bold text-amber-700'>
                {loading ? '...' : `$${totalPending.toLocaleString('es-CO')}`}
              </div>
              <p className='text-xs text-muted-foreground'>Saldo por cobrar en facturas</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
              <CardTitle className='text-sm font-medium text-muted-foreground'>
                Distribución Canal
              </CardTitle>
              <IconCreditCard className='h-4 w-4 text-indigo-600' />
            </CardHeader>
            <CardContent>
              <div className='text-2xl font-bold'>
                {loading ? '...' : `${posInvoices.length} POS / ${salesInvoices.length} Fac`}
              </div>
              <p className='text-xs text-muted-foreground'>Contado POS vs Factura comercial</p>
            </CardContent>
          </Card>
        </div>

        {/* Filtros */}
        <Card>
          <CardHeader className='pb-3'>
            <CardTitle className='text-base'>Libro Consolidado de Facturación</CardTitle>
            <CardDescription>
              Filtra por canal, rango de fechas, cliente o número de factura.
            </CardDescription>
          </CardHeader>
          <CardContent className='space-y-4'>
            <div className='grid grid-cols-1 gap-3 md:grid-cols-4'>
              <div className='relative md:col-span-2'>
                <Label className='mb-1 block text-xs text-muted-foreground'>Buscar</Label>
                <div className='relative'>
                  <IconSearch className='absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground' />
                  <Input
                    placeholder='ID de factura o cliente...'
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className='pl-9'
                  />
                </div>
              </div>

              <div>
                <Label className='mb-1 block text-xs text-muted-foreground'>Canal</Label>
                <select
                  className='flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm'
                  value={channelFilter}
                  onChange={(e) => setChannelFilter(e.target.value as 'ALL' | 'POS' | 'VENTA')}
                >
                  <option value='ALL'>Todos los canales</option>
                  <option value='POS'>Punto de Venta (POS)</option>
                  <option value='VENTA'>Facturas de Venta</option>
                </select>
              </div>

              <div className='grid grid-cols-2 gap-2'>
                <div>
                  <Label className='mb-1 block text-xs text-muted-foreground'>Desde</Label>
                  <Input
                    type='date'
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                  />
                </div>
                <div>
                  <Label className='mb-1 block text-xs text-muted-foreground'>Hasta</Label>
                  <Input
                    type='date'
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {loading ? (
              <div className='py-8 text-center text-sm text-muted-foreground'>
                Cargando documentos de facturación...
              </div>
            ) : (
              <div className='overflow-x-auto rounded-md border'>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>ID Documento</TableHead>
                      <TableHead>Canal</TableHead>
                      <TableHead>Cliente</TableHead>
                      <TableHead>Fecha</TableHead>
                      <TableHead className='text-right'>Total</TableHead>
                      <TableHead className='text-right'>Pagado</TableHead>
                      <TableHead className='text-right'>Pendiente</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead className='text-right'>Acción</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredRows.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={9} className='py-8 text-center text-sm text-muted-foreground'>
                          No hay documentos de facturación con los filtros aplicados.
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredRows.map((row) => {
                        const isCancelled = row.docstatus === 2 || row.status === 'Cancelled';
                        return (
                          <TableRow key={`${row.kind}-${row.id}`} className={isCancelled ? 'opacity-60' : ''}>
                            <TableCell className='font-mono text-xs font-semibold'>
                              {row.id}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant='outline'
                                className={
                                  row.kind === 'POS'
                                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                    : 'border-blue-300 bg-blue-50 text-blue-800'
                                }
                              >
                                {row.kind === 'POS' ? 'POS' : 'Factura'}
                              </Badge>
                            </TableCell>
                            <TableCell className='font-medium'>{row.customer}</TableCell>
                            <TableCell>{row.date || '-'}</TableCell>
                            <TableCell className='text-right font-semibold'>
                              ${row.total.toLocaleString('es-CO')}
                            </TableCell>
                            <TableCell className='text-right'>
                              ${row.paid.toLocaleString('es-CO')}
                            </TableCell>
                            <TableCell className='text-right font-medium text-amber-800'>
                              ${row.pending.toLocaleString('es-CO')}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant='outline'
                                className={getBillingBadgeClass(row.status, row.docstatus)}
                              >
                                {isCancelled ? 'Anulada' : translateStatus(row.status)}
                              </Badge>
                            </TableCell>
                            <TableCell className='text-right'>
                              <Link href={row.href}>
                                <Button variant='outline' size='sm' className='h-8 px-2.5'>
                                  <IconEye className='mr-1 h-3.5 w-3.5' />
                                  Ver
                                </Button>
                              </Link>
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  );
}
