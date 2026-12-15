'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { fetchClient } from '@/lib/api/fetch-client';
import PageContainer from '@/components/layout/page-container';
import { downloadCsv } from '@/lib/export-csv';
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
  IconBuildingStore,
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

  const filteredOrders = useMemo(() => orders.filter((o) => inRange(o.transaction_date)), [orders, dateFrom, dateTo]);
  const filteredReceipts = useMemo(() => receipts.filter((r) => inRange(r.posting_date)), [receipts, dateFrom, dateTo]);
  const filteredInspections = useMemo(
    () =>
      inspections.filter(
        (q) =>
          inRange(q.report_date) &&
          (!q.inspection_type || q.inspection_type === 'Incoming')
      ),
    [inspections, dateFrom, dateTo]
  );

  const totalPurchaseAmount = useMemo(
    () => filteredOrders.reduce((acc, o) => acc + Number(o.grand_total || 0), 0),
    [filteredOrders]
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
      ['Proveedor', 'Cantidad Órdenes', 'Monto Total (COP)'],
      bySupplier.map((row) => [row.supplier, row.count, row.total]),
    );
  };

  return (
    <PageContainer scrollable>
      <div className='w-full min-w-0 space-y-4'>
        {/* Encabezado ejecutivo blanco */}
        <div className='flex flex-col justify-between gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card xl:flex-row xl:items-center'>
          <div className='min-w-0'>
            <div className='flex items-center gap-2'>
              <span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
                <IconChartBar className='h-4 w-4' />
              </span>
              <h1 className='text-lg font-bold tracking-tight text-foreground sm:text-xl'>
                Reportes de Compras y Calidad MP
              </h1>
            </div>
            <p className='mt-0.5 text-xs text-muted-foreground'>
              Indicadores en tiempo real de órdenes, recepciones, proveedores y tasa de aprobación de calidad.
            </p>
          </div>

          <div className='flex flex-wrap items-end gap-2'>
            <div className='space-y-1'>
              <Label htmlFor='from-date' className='text-[11px]'>Desde</Label>
              <Input
                id='from-date'
                type='date'
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className='h-8 w-36 bg-white text-xs'
              />
            </div>
            <div className='space-y-1'>
              <Label htmlFor='to-date' className='text-[11px]'>Hasta</Label>
              <Input
                id='to-date'
                type='date'
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className='h-8 w-36 bg-white text-xs'
              />
            </div>
            {(dateFrom || dateTo) && (
              <Button variant='ghost' size='sm' className='h-8 text-xs' onClick={() => { setDateFrom(''); setDateTo(''); }}>
                Limpiar
              </Button>
            )}
            <Button
              variant='outline'
              size='sm'
              className='h-8 gap-1.5 text-xs'
              onClick={handleExportCsv}
              disabled={loading || bySupplier.length === 0}
            >
              <IconDownload className='h-3.5 w-3.5' />
              Exportar CSV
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

      {/* KPIs */}
      <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4'>
        <Card>
          <CardHeader className='flex flex-row items-center justify-between pb-2'>
            <CardDescription>Órdenes de Compra</CardDescription>
            <IconClipboardList className='h-4 w-4 text-blue-600' />
          </CardHeader>
          <CardContent>
            <div className='text-2xl font-bold'>{filteredOrders.length}</div>
            <p className='text-xs text-muted-foreground'>
              Monto total: {formatMoney(totalPurchaseAmount)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className='flex flex-row items-center justify-between pb-2'>
            <CardDescription>Recepciones MP</CardDescription>
            <IconTruckDelivery className='h-4 w-4 text-amber-600' />
          </CardHeader>
          <CardContent>
            <div className='text-2xl font-bold'>{filteredReceipts.length}</div>
            <p className='text-xs text-muted-foreground'>Ingresos registrados en bodega</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className='flex flex-row items-center justify-between pb-2'>
            <CardDescription>Calidad MP Aprobada</CardDescription>
            <IconShieldCheck className='h-4 w-4 text-emerald-600' />
          </CardHeader>
          <CardContent>
            <div className='text-2xl font-bold text-emerald-700'>{approvalRate}%</div>
            <p className='text-xs text-muted-foreground'>
              {acceptedCount} aprobadas · {rejectedCount} rechazadas
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className='flex flex-row items-center justify-between pb-2'>
            <CardDescription>Proveedores Activos</CardDescription>
            <IconBuildingStore className='h-4 w-4 text-purple-600' />
          </CardHeader>
          <CardContent>
            <div className='text-2xl font-bold'>{suppliersCount}</div>
            <p className='text-xs text-muted-foreground'>
              Con compras en período: {bySupplier.length}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tablas de análisis */}
      <div className='grid grid-cols-1 gap-6 lg:grid-cols-2'>
        {/* Compras por Proveedor */}
        <Card>
          <CardHeader>
            <CardTitle className='text-lg'>Compras por Proveedor</CardTitle>
            <CardDescription>Volumen de órdenes y monto acumulado por proveedor.</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className='py-6 text-center text-sm text-muted-foreground'>Calculando...</p>
            ) : bySupplier.length === 0 ? (
              <p className='py-6 text-center text-sm text-muted-foreground'>Sin órdenes en el rango seleccionado.</p>
            ) : (
              <div className='rounded-md border overflow-x-auto'>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Proveedor</TableHead>
                      <TableHead className='text-center'>Órdenes</TableHead>
                      <TableHead className='text-right'>Monto Total</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {bySupplier.map((row) => (
                      <TableRow key={row.supplier}>
                        <TableCell className='font-medium'>{row.supplier}</TableCell>
                        <TableCell className='text-center'>
                          <Badge variant='secondary'>{row.count}</Badge>
                        </TableCell>
                        <TableCell className='text-right font-mono text-xs'>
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

        {/* Compras por Período */}
        <Card>
          <CardHeader>
            <CardTitle className='text-lg'>Compras por Período (Mensual)</CardTitle>
            <CardDescription>Evolución mensual de compras registradas.</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className='py-6 text-center text-sm text-muted-foreground'>Calculando...</p>
            ) : byPeriod.length === 0 ? (
              <p className='py-6 text-center text-sm text-muted-foreground'>Sin datos en el período.</p>
            ) : (
              <div className='rounded-md border overflow-x-auto'>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Período (Mes)</TableHead>
                      <TableHead className='text-center'>Órdenes</TableHead>
                      <TableHead className='text-right'>Total Comprado</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {byPeriod.map((row) => (
                      <TableRow key={row.period}>
                        <TableCell className='font-mono font-medium'>{row.period}</TableCell>
                        <TableCell className='text-center'>
                          <Badge variant='outline'>{row.orders}</Badge>
                        </TableCell>
                        <TableCell className='text-right font-mono text-xs'>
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
      <Card>
        <CardHeader>
          <CardTitle className='text-lg'>Últimas Inspecciones de Calidad de Materia Prima</CardTitle>
          <CardDescription>Resumen de lotes recibidos aprobados y rechazados.</CardDescription>
        </CardHeader>
        <CardContent>
          {filteredInspections.length === 0 ? (
            <p className='py-6 text-center text-sm text-muted-foreground'>
              No hay inspecciones registradas en este rango.
            </p>
          ) : (
            <div className='rounded-md border overflow-x-auto'>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ID Inspección</TableHead>
                    <TableHead>Materia Prima</TableHead>
                    <TableHead>Fecha</TableHead>
                    <TableHead>Resultado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredInspections.slice(0, 12).map((q) => (
                    <TableRow key={q.name}>
                      <TableCell className='font-mono text-xs'>{q.name}</TableCell>
                      <TableCell>{q.item_name || '-'}</TableCell>
                      <TableCell>{q.report_date || '-'}</TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            q.status === 'Accepted'
                              ? 'default'
                              : q.status === 'Rejected'
                                ? 'destructive'
                                : 'secondary'
                          }
                        >
                          {q.status === 'Accepted'
                            ? 'Aprobada'
                            : q.status === 'Rejected'
                              ? 'Rechazada'
                              : q.status || 'Pendiente'}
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
