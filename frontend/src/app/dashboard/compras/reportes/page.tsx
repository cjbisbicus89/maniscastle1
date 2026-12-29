'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { fetchClient } from '@/lib/api/fetch-client';
import PageContainer from '@/components/layout/page-container';
import { downloadCsv } from '@/lib/export-csv';
import CorporatePrintDocument from '@/components/print/CorporatePrintDocument';
import PrintWithSignaturesButton, {
  usePrintSignatures,
} from '@/components/print/PrintWithSignaturesButton';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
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
  IconBuildingStore,
  IconCalendarStats,
  IconChartBar,
  IconClipboardList,
  IconDownload,
  IconRefresh,
  IconShieldCheck,
  IconTruckDelivery,
} from '@tabler/icons-react';

interface PurchaseOrderRow {
  name: string;
  supplier?: string;
  supplier_name?: string;
  transaction_date?: string;
  grand_total?: number;
  status?: string;
}

interface PurchaseReceiptRow {
  name: string;
  supplier?: string;
  posting_date?: string;
  grand_total?: number;
  status?: string;
}

interface QualityRow {
  name: string;
  item_name?: string;
  item_code?: string;
  inspection_type?: string;
  report_date?: string;
  status?: string;
}

export default function ReportesComprasPage() {
  const [orders, setOrders] = useState<PurchaseOrderRow[]>([]);
  const [receipts, setReceipts] = useState<PurchaseReceiptRow[]>([]);
  const [inspections, setInspections] = useState<QualityRow[]>([]);
  const [suppliersCount, setSuppliersCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const signatureLabels = useMemo<[string, string, string]>(
    () => ['Elaborado por (Compras)', 'Revisado por (Calidad)', 'Aprobado por (Gerencia)'],
    [],
  );
  const reportCode = useMemo(
    () => `REP-COMPRAS-${new Date().toISOString().slice(0, 10)}`,
    [],
  );
  const { slots: signatureSlots, setSlots: setSignatureSlots } = usePrintSignatures(
    reportCode,
    signatureLabels,
  );

  const loadReportData = async () => {
    setLoading(true);
    try {
      const [poRes, prRes, qiRes, supRes] = await Promise.allSettled([
        fetchClient<any>('/api/resource/Purchase Order?limit_page_length=200'),
        fetchClient<any>('/api/resource/Purchase Receipt?limit_page_length=200'),
        fetchClient<any>('/api/resource/Quality Inspection?limit_page_length=200'),
        fetchClient<any>('/api/resource/Supplier?limit_page_length=200'),
      ]);

      const extract = (r: PromiseSettledResult<any>) => {
        if (r.status !== 'fulfilled') return [];
        const d = r.value?.data;
        return Array.isArray(d) ? d : d?.data || [];
      };

      setOrders(extract(poRes));
      setReceipts(extract(prRes));
      setInspections(extract(qiRes));
      setSuppliersCount(extract(supRes).length);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReportData();
  }, []);

  const inRange = (dateStr?: string) => {
    if (!dateStr) return true;
    const d = dateStr.slice(0, 10);
    if (dateFrom && d < dateFrom) return false;
    if (dateTo && d > dateTo) return false;
    return true;
  };

  const filteredOrders = useMemo(
    () => orders.filter((o) => inRange(o.transaction_date)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [orders, dateFrom, dateTo],
  );
  const filteredReceipts = useMemo(
    () => receipts.filter((r) => inRange(r.posting_date)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [receipts, dateFrom, dateTo],
  );
  const filteredInspections = useMemo(
    () =>
      inspections.filter(
        (q) =>
          inRange(q.report_date) &&
          (!q.inspection_type || q.inspection_type === 'Incoming'),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [inspections, dateFrom, dateTo],
  );

  const totalPurchaseAmount = useMemo(
    () => filteredOrders.reduce((acc, o) => acc + Number(o.grand_total || 0), 0),
    [filteredOrders],
  );

  // Compras agrupadas por Proveedor
  const bySupplier = useMemo(() => {
    const map = new Map<string, { supplier: string; count: number; total: number }>();
    for (const o of filteredOrders) {
      const key = o.supplier_name || o.supplier || 'Sin proveedor';
      const prev = map.get(key) || { supplier: key, count: 0, total: 0 };
      prev.count += 1;
      prev.total += Number(o.grand_total || 0);
      map.set(key, prev);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total || b.count - a.count);
  }, [filteredOrders]);

  // Compras agrupadas por Período (YYYY-MM)
  const byPeriod = useMemo(() => {
    const map = new Map<string, { period: string; orders: number; total: number }>();
    for (const o of filteredOrders) {
      const period = (o.transaction_date || 'Sin fecha').slice(0, 7);
      const prev = map.get(period) || { period, orders: 0, total: 0 };
      prev.orders += 1;
      prev.total += Number(o.grand_total || 0);
      map.set(period, prev);
    }
    return Array.from(map.values()).sort((a, b) => b.period.localeCompare(a.period));
  }, [filteredOrders]);

  const acceptedCount = filteredInspections.filter((i) => i.status === 'Accepted').length;
  const rejectedCount = filteredInspections.filter((i) => i.status === 'Rejected').length;
  const approvalRate =
    filteredInspections.length > 0
      ? Math.round((acceptedCount / filteredInspections.length) * 100)
      : 100;

  const formatMoney = (value: number) =>
    new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency: 'COP',
      maximumFractionDigits: 0,
    }).format(value);

  const handleExportCsv = () => {
    downloadCsv(
      'reporte-compras-por-proveedor',
      ['Proveedor', 'Cantidad Órdenes', 'Participación (%)', 'Monto Total (COP)'],
      bySupplier.map((row) => [
        row.supplier,
        row.count,
        totalPurchaseAmount > 0 ? Math.round((row.total / totalPurchaseAmount) * 100) : 0,
        row.total,
      ]),
    );
  };

  return (
    <PageContainer scrollable>
      <div className='w-full min-w-0 space-y-4 print:m-0 print:p-0'>
        {/* Formato corporativo de impresión en 1 hoja */}
        <CorporatePrintDocument
          companyName="MANI'S CASTLE"
          subtitle='ERP Frutos Secos · Reporte Ejecutivo de Compras y Calidad MP'
          documentTitle='REPORTE DE COMPRAS'
          documentCode={reportCode}
          statusLabel='Generado en vivo'
          leftBoxTitle='RESUMEN OPERATIVO DEL PERÍODO'
          leftFields={[
            { label: 'Rango Consultado', value: dateFrom || dateTo ? `${dateFrom || 'Inicio'} a ${dateTo || 'Hoy'}` : 'Histórico Completo', strong: true },
            { label: 'Órdenes de Compra', value: filteredOrders.length, strong: true },
            { label: 'Recepciones MP', value: filteredReceipts.length },
            { label: 'Proveedores Activos', value: `${suppliersCount} (${bySupplier.length} con compras)` },
          ]}
          rightBoxTitle='INDICADORES DE CALIDAD Y MONTO'
          rightFields={[
            { label: 'Tasa Aprobación MP', value: `${approvalRate}%` },
            { label: 'Inspecciones', value: `${acceptedCount} aprob. / ${rejectedCount} rech.` },
            { label: 'Moneda', value: 'COP' },
            { label: 'Monto Total', value: formatMoney(totalPurchaseAmount) },
          ]}
          columns={[
            { key: 'idx', label: '#', align: 'center', widthClass: 'w-7' },
            { key: 'supplier', label: 'Proveedor', bold: true },
            { key: 'orders', label: 'Órdenes', align: 'center', widthClass: 'w-20', bold: true },
            { key: 'share', label: 'Participación', align: 'right', widthClass: 'w-24' },
            { key: 'total', label: 'Monto Total (COP)', align: 'right', widthClass: 'w-32', bold: true },
          ]}
          rows={bySupplier.map((row, idx) => ({
            idx: idx + 1,
            supplier: row.supplier,
            orders: row.count,
            share:
              totalPurchaseAmount > 0
                ? `${Math.round((row.total / totalPurchaseAmount) * 100)}%`
                : '0%',
            total: formatMoney(row.total),
          }))}
          totals={[
            { label: 'Total Órdenes', value: String(filteredOrders.length) },
            { label: 'MONTO TOTAL COMPRADO', value: formatMoney(totalPurchaseAmount), highlight: true },
          ]}
          signatures={signatureLabels}
          signatureSlots={signatureSlots}
        />

        {/* Encabezado ejecutivo blanco */}
        <div className='flex flex-col justify-between gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card xl:flex-row xl:items-center print:hidden'>
          <div className='min-w-0'>
            <div className='flex items-center gap-2.5'>
              <span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
                <IconChartBar className='h-4 w-4' />
              </span>
              <div>
                <h1 className='text-lg font-bold tracking-tight text-foreground sm:text-xl'>
                  Reportes de Compras y Calidad MP
                </h1>
              </div>
            </div>
          </div>

          <div className='flex flex-wrap items-end gap-2'>
            <div className='space-y-1'>
              <Label htmlFor='from-date' className='text-[11px] text-muted-foreground'>
                Desde
              </Label>
              <Input
                id='from-date'
                type='date'
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className='h-8 w-36 bg-white text-xs'
              />
            </div>
            <div className='space-y-1'>
              <Label htmlFor='to-date' className='text-[11px] text-muted-foreground'>
                Hasta
              </Label>
              <Input
                id='to-date'
                type='date'
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className='h-8 w-36 bg-white text-xs'
              />
            </div>
            {(dateFrom || dateTo) && (
              <Button
                variant='ghost'
                size='sm'
                className='h-8 text-xs'
                onClick={() => {
                  setDateFrom('');
                  setDateTo('');
                }}
              >
                Limpiar
              </Button>
            )}
            <PrintWithSignaturesButton
              documentCode={reportCode}
              signatureLabels={signatureLabels}
              slots={signatureSlots}
              onChangeSlots={setSignatureSlots}
              buttonLabel='Imprimir'
              className='h-8 gap-1.5 text-xs'
            />
            <Button
              variant='outline'
              size='sm'
              className='h-8 gap-1.5 text-xs'
              onClick={handleExportCsv}
              disabled={loading || bySupplier.length === 0}
            >
              <IconDownload className='h-3.5 w-3.5' />
              Exportar Excel
            </Button>
            <Button
              variant='outline'
              size='sm'
              className='h-8 gap-1.5 text-xs'
              onClick={loadReportData}
              disabled={loading}
            >
              <IconRefresh className='h-3.5 w-3.5' />
              Actualizar
            </Button>
          </div>
        </div>

        {/* 4 KPIs ejecutivos compactos */}
        <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 print:hidden'>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
              Órdenes de Compra
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-foreground'>{filteredOrders.length}</p>
          </div>

          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-amber-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-amber-700'>
              Recepciones MP
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-amber-700'>{filteredReceipts.length}</p>
          </div>

          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-emerald-700'>
              Calidad MP Aprobada
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-emerald-700'>{approvalRate}%</p>
          </div>

          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
              Proveedores Activos
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-foreground'>{suppliersCount}</p>
          </div>
        </div>

        {/* Tablas de análisis lado a lado */}
        <div className='grid grid-cols-1 gap-4 lg:grid-cols-12 print:hidden'>
          {/* Compras por Proveedor */}
          <Card className='overflow-hidden rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card lg:col-span-7'>
            <CardHeader className='flex flex-row items-center justify-between px-4 py-3'>
              <CardTitle className='flex items-center gap-2 text-sm font-semibold text-foreground'>
                <span className='flex h-6 w-6 items-center justify-center rounded-md bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
                  <IconBuildingStore className='h-3.5 w-3.5' />
                </span>
                Compras por Proveedor
              </CardTitle>
              <Badge
                variant='outline'
                className='border-emerald-200 bg-emerald-50/70 text-[11px] font-semibold text-emerald-800'
              >
                {bySupplier.length} proveedores
              </Badge>
            </CardHeader>
            <Separator />
            <CardContent className='p-0'>
              {loading ? (
                <p className='py-8 text-center text-xs text-muted-foreground'>Calculando...</p>
              ) : bySupplier.length === 0 ? (
                <p className='py-8 text-center text-xs text-muted-foreground'>
                  Sin órdenes en el rango seleccionado.
                </p>
              ) : (
                <div className='overflow-x-auto'>
                  <Table>
                    <TableHeader>
                      <TableRow className='bg-muted/35'>
                        <TableHead className='text-xs'>Proveedor</TableHead>
                        <TableHead className='w-24 text-center text-xs'>Órdenes</TableHead>
                        <TableHead className='w-32 text-xs'>Participación</TableHead>
                        <TableHead className='w-32 text-right text-xs'>Monto Total</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {bySupplier.map((row) => {
                        const pct =
                          totalPurchaseAmount > 0
                            ? Math.round((row.total / totalPurchaseAmount) * 100)
                            : 0;
                        return (
                          <TableRow key={row.supplier} className='hover:bg-muted/20'>
                            <TableCell className='text-xs font-semibold text-foreground'>
                              {row.supplier}
                            </TableCell>
                            <TableCell className='text-center'>
                              <Badge
                                variant='outline'
                                className='border-emerald-200 bg-emerald-50 text-[11px] font-semibold text-emerald-800'
                              >
                                {row.count}
                              </Badge>
                            </TableCell>
                            <TableCell>
                              <div className='flex items-center gap-2'>
                                <div className='h-1.5 flex-1 overflow-hidden rounded-full bg-muted'>
                                  <div
                                    className='h-full rounded-full bg-emerald-600'
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                                <span className='w-8 text-right font-mono text-[11px] text-muted-foreground'>
                                  {pct}%
                                </span>
                              </div>
                            </TableCell>
                            <TableCell className='text-right font-mono text-xs font-semibold text-emerald-950'>
                              {formatMoney(row.total)}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Compras por Período */}
          <Card className='overflow-hidden rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card lg:col-span-5'>
            <CardHeader className='flex flex-row items-center justify-between px-4 py-3'>
              <CardTitle className='flex items-center gap-2 text-sm font-semibold text-foreground'>
                <span className='flex h-6 w-6 items-center justify-center rounded-md bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
                  <IconCalendarStats className='h-3.5 w-3.5' />
                </span>
                Compras por Período (Mensual)
              </CardTitle>
              <Badge
                variant='outline'
                className='border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-700'
              >
                {byPeriod.length} {byPeriod.length === 1 ? 'mes' : 'meses'}
              </Badge>
            </CardHeader>
            <Separator />
            <CardContent className='p-0'>
              {loading ? (
                <p className='py-8 text-center text-xs text-muted-foreground'>Calculando...</p>
              ) : byPeriod.length === 0 ? (
                <p className='py-8 text-center text-xs text-muted-foreground'>
                  Sin datos en el período.
                </p>
              ) : (
                <div className='overflow-x-auto'>
                  <Table>
                    <TableHeader>
                      <TableRow className='bg-muted/35'>
                        <TableHead className='text-xs'>Período</TableHead>
                        <TableHead className='w-24 text-center text-xs'>Órdenes</TableHead>
                        <TableHead className='text-right text-xs'>Total Comprado</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {byPeriod.map((row) => (
                        <TableRow key={row.period} className='hover:bg-muted/20'>
                          <TableCell className='font-mono text-xs font-semibold text-foreground'>
                            {row.period}
                          </TableCell>
                          <TableCell className='text-center'>
                            <Badge
                              variant='outline'
                              className='border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-700'
                            >
                              {row.orders}
                            </Badge>
                          </TableCell>
                          <TableCell className='text-right font-mono text-xs font-semibold text-emerald-950'>
                            {formatMoney(row.total)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Últimas Inspecciones de Calidad MP */}
        <Card className='overflow-hidden rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card print:hidden'>
          <CardHeader className='flex flex-row items-center justify-between px-4 py-3'>
            <CardTitle className='flex items-center gap-2 text-sm font-semibold text-foreground'>
              <span className='flex h-6 w-6 items-center justify-center rounded-md bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
                <IconShieldCheck className='h-3.5 w-3.5' />
              </span>
              Últimas Inspecciones de Calidad de Materia Prima
            </CardTitle>
            <Link href='/dashboard/compras/calidad/listado'>
              <Button variant='ghost' size='sm' className='h-7 text-xs text-emerald-700 hover:bg-emerald-50'>
                Ver todas →
              </Button>
            </Link>
          </CardHeader>
          <Separator />
          <CardContent className='p-0'>
            {filteredInspections.length === 0 ? (
              <p className='py-8 text-center text-xs text-muted-foreground'>
                No hay inspecciones registradas en este rango.
              </p>
            ) : (
              <div className='overflow-x-auto'>
                <Table>
                  <TableHeader>
                    <TableRow className='bg-muted/35'>
                      <TableHead className='w-44 text-xs'>ID Inspección</TableHead>
                      <TableHead className='text-xs'>Materia Prima</TableHead>
                      <TableHead className='w-32 text-xs'>Fecha</TableHead>
                      <TableHead className='w-32 text-right text-xs'>Resultado</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredInspections.slice(0, 12).map((q) => (
                      <TableRow key={q.name} className='hover:bg-muted/20'>
                        <TableCell className='font-mono text-xs font-semibold'>
                          <Link
                            href={`/dashboard/compras/calidad/detalle/${encodeURIComponent(q.name)}`}
                            className='text-emerald-700 underline-offset-2 hover:underline'
                          >
                            {q.name}
                          </Link>
                        </TableCell>
                        <TableCell className='text-xs font-medium text-foreground'>
                          {q.item_name || q.item_code || '—'}
                        </TableCell>
                        <TableCell className='text-xs text-muted-foreground'>
                          {q.report_date || '—'}
                        </TableCell>
                        <TableCell className='text-right'>
                          <Badge
                            variant='outline'
                            className={
                              q.status === 'Accepted'
                                ? 'border-emerald-300 bg-emerald-50 text-[11px] font-semibold text-emerald-800'
                                : q.status === 'Rejected'
                                  ? 'border-rose-300 bg-rose-50 text-[11px] font-semibold text-rose-800'
                                  : 'border-amber-300 bg-amber-50 text-[11px] font-semibold text-amber-800'
                            }
                          >
                            {q.status === 'Accepted'
                              ? 'Aprobada'
                              : q.status === 'Rejected'
                                ? 'Rechazada'
                                : 'Pendiente'}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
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
