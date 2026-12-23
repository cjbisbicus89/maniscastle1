'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import PageContainer from '@/components/layout/page-container';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { fetchClient } from '@/lib/api/fetch-client';
import { downloadCsv } from '@/lib/export-csv';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';
import { toast } from 'sonner';
import {
  IconAlertTriangle,
  IconArrowRight,
  IconBuildingFactory,
  IconCash,
  IconChartBar,
  IconClipboardList,
  IconDownload,
  IconFileInvoice,
  IconHistory,
  IconPackage,
  IconPrinter,
  IconRefresh,
  IconShieldCheck,
  IconShieldLock,
  IconShoppingCart,
  IconTruckDelivery,
} from '@tabler/icons-react';

interface ReportCardConfig {
  title: string;
  description: string;
  href: string;
  category:
    | 'Comercial'
    | 'Inventario'
    | 'Producción'
    | 'Compras'
    | 'Calidad'
    | 'Administración';
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
  badgeText?: string;
}

const REPORT_CARDS: ReportCardConfig[] = [
  {
    title: 'Centro de Facturación y Cartera',
    description:
      'Consolidado financiero de facturas emitidas, ventas POS, recaudo efectivo y saldo pendiente por cliente.',
    href: '/dashboard/facturacion',
    category: 'Comercial',
    icon: IconCash,
    accent: 'text-emerald-700',
    badgeText: 'Financiero',
  },
  {
    title: 'Listado de Ventas y POS',
    description:
      'Detalle operativo de ventas en punto de venta, facturas comerciales y desempeño diario.',
    href: '/dashboard/ventas/listado',
    category: 'Comercial',
    icon: IconFileInvoice,
    accent: 'text-teal-600',
    badgeText: 'Proceso 4',
  },
  {
    title: 'Stock Actual en Tiempo Real',
    description:
      'Existencias actualizadas de materia prima y producto terminado por bodega con alertas de reposición.',
    href: '/dashboard/inventario/stock',
    category: 'Inventario',
    icon: IconPackage,
    accent: 'text-blue-600',
    badgeText: 'Tiempo real',
  },
  {
    title: 'Lotes PT y Control FEFO',
    description:
      'Trazabilidad de producto terminado, semáforo de vencimientos próximos (≤30 días) y lotes en cuarentena.',
    href: '/dashboard/inventario/lotes-pt/listado',
    category: 'Inventario',
    icon: IconAlertTriangle,
    accent: 'text-amber-600',
    badgeText: 'FEFO',
  },
  {
    title: 'Historial de Movimientos de Inventario',
    description:
      'Trazabilidad completa de ingresos, salidas, traslados del Proceso 3 y despachos a módulos.',
    href: '/dashboard/inventario/historial',
    category: 'Inventario',
    icon: IconHistory,
    accent: 'text-indigo-600',
    badgeText: 'Proceso 3',
  },
  {
    title: 'Órdenes de Fabricación y Merma',
    description:
      'Avance de producción en planta, consumo de materia prima, estaciones y control de merma.',
    href: '/dashboard/produccion/ordenes/listado',
    category: 'Producción',
    icon: IconBuildingFactory,
    accent: 'text-orange-600',
    badgeText: 'Proceso 2',
  },
  {
    title: 'Reportes de Compras y Proveedores',
    description:
      'Análisis de órdenes de compra, recepciones físicas por proveedor y montos acumulados.',
    href: '/dashboard/compras/reportes',
    category: 'Compras',
    icon: IconShoppingCart,
    accent: 'text-green-600',
    badgeText: 'Proceso 1',
  },
  {
    title: 'Control de Calidad Materia Prima',
    description:
      'Resumen de inspecciones de humedad, inocuidad, aprobaciones y rechazos por lote recibido.',
    href: '/dashboard/compras/calidad/listado',
    category: 'Calidad',
    icon: IconShieldCheck,
    accent: 'text-green-700',
    badgeText: 'Inocuidad',
  },
  {
    title: 'Auditoría y Control Interno',
    description:
      'Historial automático de cambios (dato anterior → nuevo) y aprobaciones con Control Dual.',
    href: '/dashboard/user-admin?tab=audit',
    category: 'Administración',
    icon: IconShieldLock,
    accent: 'text-rose-600',
    badgeText: 'Control Interno',
  },
];

function extractList(res: PromiseSettledResult<any>): any[] {
  if (res.status !== 'fulfilled') return [];
  const val = res.value;
  if (Array.isArray(val?.data?.data)) return val.data.data;
  if (Array.isArray(val?.data)) return val.data;
  if (Array.isArray(val)) return val;
  return [];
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

function diffDaysFromToday(dateStr?: string | null): number | null {
  if (!dateStr) return null;
  const parsed = new Date(`${String(dateStr).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((parsed.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export default function CentroReportesPage() {
  const { activeRole, canAccessPath } = useDynamicMenu();
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');
  const [metrics, setMetrics] = useState({
    // Comercial
    totalBilled: 0,
    pendingReceivable: 0,
    salesCount: 0,
    // Producción
    workOrdersTotal: 0,
    workOrdersActive: 0,
    // Inventario / FEFO
    batchesTotal: 0,
    fefoAlertCount: 0,
    // Compras y Calidad
    suppliers: 0,
    purchaseOrders: 0,
    purchaseReceipts: 0,
    qualityInspections: 0,
  });

  const canCompras = canAccessPath('/dashboard/compras/ordenes/listado');
  const canProduccion = canAccessPath('/dashboard/produccion/ordenes/listado');
  const canInventario = canAccessPath('/dashboard/inventario/lotes-pt/listado');
  const canVentas =
    canAccessPath('/dashboard/facturacion') || canAccessPath('/dashboard/ventas/listado');

  const loadMetrics = useCallback(async () => {
    setLoading(true);
    try {
      const q = (fields: string[], filters?: Array<[string, string, unknown]>) => {
        const p = new URLSearchParams({
          limit_page_length: '200',
          fields: JSON.stringify(fields),
        });
        if (filters && filters.length > 0) p.set('filters', JSON.stringify(filters));
        return `?${p.toString()}`;
      };

      const [poRes, prRes, qiRes, supRes, woRes, batchRes, siRes, posRes] =
        await Promise.allSettled([
          canCompras
            ? fetchClient<any>(`/api/resource/Purchase%20Order${q(['name', 'docstatus'])}`)
            : Promise.resolve({ data: [] }),
          canCompras
            ? fetchClient<any>(`/api/resource/Purchase%20Receipt${q(['name', 'docstatus'])}`)
            : Promise.resolve({ data: [] }),
          canCompras || canProduccion
            ? fetchClient<any>(`/api/resource/Quality%20Inspection${q(['name', 'docstatus'])}`)
            : Promise.resolve({ data: [] }),
          canCompras
            ? fetchClient<any>(
                `/api/resource/Supplier${q(['name', 'disabled'], [['disabled', '=', 0]])}`,
              )
            : Promise.resolve({ data: [] }),
          canProduccion
            ? fetchClient<any>(`/api/resource/Work%20Order${q(['name', 'status', 'docstatus'])}`)
            : Promise.resolve({ data: [] }),
          canInventario
            ? fetchClient<any>(
                `/api/resource/Batch${q(['name', 'disabled', 'expiry_date'])}`,
              )
            : Promise.resolve({ data: [] }),
          canVentas
            ? fetchClient<any>(
                `/api/resource/Sales%20Invoice${q(['name', 'docstatus', 'grand_total', 'outstanding_amount'])}`,
              )
            : Promise.resolve({ data: [] }),
          canVentas
            ? fetchClient<any>(
                `/api/resource/POS%20Invoice${q(['name', 'docstatus', 'grand_total', 'paid_amount'])}`,
              )
            : Promise.resolve({ data: [] }),
        ]);

      const purchaseOrders = extractList(poRes);
      const purchaseReceipts = extractList(prRes);
      const qualityInspections = extractList(qiRes);
      const suppliers = extractList(supRes);
      const workOrders = extractList(woRes);
      const batches = extractList(batchRes);
      const salesInvoices = extractList(siRes);
      const posInvoices = extractList(posRes);

      const submittedSales = salesInvoices.filter((inv) => Number(inv.docstatus) === 1);
      const submittedPos = posInvoices.filter((inv) => Number(inv.docstatus) === 1);

      const totalBilled =
        submittedSales.reduce((acc, inv) => acc + (Number(inv.grand_total) || 0), 0) +
        submittedPos.reduce((acc, inv) => acc + (Number(inv.grand_total) || 0), 0);

      const pendingReceivable =
        submittedSales.reduce(
          (acc, inv) => acc + Math.max(0, Number(inv.outstanding_amount) || 0),
          0,
        ) +
        submittedPos.reduce(
          (acc, inv) =>
            acc + Math.max(0, (Number(inv.grand_total) || 0) - (Number(inv.paid_amount) || 0)),
          0,
        );

      const workOrdersActive = workOrders.filter((wo) => {
        if (Number(wo.docstatus) !== 1) return false;
        const st = String(wo.status || '').toLowerCase();
        return st === 'in process' || st === 'not started';
      }).length;

      const activeBatches = batches.filter((b) => !b.disabled);
      const fefoAlertCount = activeBatches.filter((b) => {
        const days = diffDaysFromToday(b.expiry_date);
        return days !== null && days <= 30;
      }).length;

      setMetrics({
        totalBilled,
        pendingReceivable,
        salesCount: submittedSales.length + submittedPos.length,
        workOrdersTotal: workOrders.length,
        workOrdersActive,
        batchesTotal: activeBatches.length,
        fefoAlertCount,
        suppliers: suppliers.length,
        purchaseOrders: purchaseOrders.length,
        purchaseReceipts: purchaseReceipts.length,
        qualityInspections: qualityInspections.length,
      });
    } finally {
      setLoading(false);
    }
  }, [canCompras, canProduccion, canInventario, canVentas]);

  useEffect(() => {
    loadMetrics();
  }, [loadMetrics]);

  const visibleReports = useMemo(
    () => REPORT_CARDS.filter((card) => canAccessPath(card.href)),
    [canAccessPath],
  );

  const availableCategories = useMemo(() => {
    const cats = Array.from(new Set(visibleReports.map((r) => r.category)));
    return ['Todos', ...cats];
  }, [visibleReports]);

  const filteredReports = useMemo(() => {
    if (selectedCategory === 'Todos') return visibleReports;
    return visibleReports.filter((r) => r.category === selectedCategory);
  }, [visibleReports, selectedCategory]);

  const handleExportSummary = () => {
    const rows: Array<Array<string | number>> = [];
    if (canVentas) {
      rows.push(['Comercial', 'Total Facturado (Confirmado)', formatCop(metrics.totalBilled)]);
      rows.push(['Comercial', 'Cartera Pendiente de Cobro', formatCop(metrics.pendingReceivable)]);
      rows.push(['Comercial', 'Facturas y Tickets Confirmados', metrics.salesCount]);
    }
    if (canInventario) {
      rows.push(['Inventario', 'Lotes Activos', metrics.batchesTotal]);
      rows.push(['Inventario', 'Lotes en Alerta FEFO (≤30 días o vencidos)', metrics.fefoAlertCount]);
    }
    if (canProduccion) {
      rows.push(['Producción', 'Órdenes de Fabricación Totales', metrics.workOrdersTotal]);
      rows.push(['Producción', 'Órdenes de Fabricación Activas', metrics.workOrdersActive]);
    }
    if (canCompras) {
      rows.push(['Compras', 'Proveedores Registrados', metrics.suppliers]);
      rows.push(['Compras', 'Órdenes de Compra', metrics.purchaseOrders]);
      rows.push(['Compras', 'Recepciones de Mercancía', metrics.purchaseReceipts]);
      rows.push(['Calidad', 'Inspecciones de Calidad', metrics.qualityInspections]);
    }

    if (rows.length === 0) {
      toast.info('No hay indicadores habilitados para exportar con tu rol actual');
      return;
    }

    const stamp = new Date().toISOString().slice(0, 10);
    downloadCsv(
      `resumen-ejecutivo-manis-castle-${stamp}.csv`,
      ['Área', 'Indicador', 'Valor Actual'],
      rows,
    );
    toast.success('Resumen ejecutivo exportado a Excel (CSV)');
  };

  return (
    <PageContainer
      scrollable={true}
      pageTitle='Centro de Reportes y Analítica'
      pageHeaderAction={
        <div className='flex flex-wrap items-center gap-2 print:hidden'>
          <Button
            type='button'
            size='sm'
            onClick={() => window.print()}
            disabled={loading}
            className='h-9 gap-1.5 whitespace-nowrap bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-800'
          >
            <IconPrinter className='h-4 w-4' />
            Exportar PDF Ejecutivo
          </Button>
          <Button
            variant='outline'
            size='sm'
            onClick={handleExportSummary}
            disabled={loading}
            className='h-9 gap-1.5 whitespace-nowrap border-emerald-950/15 bg-white px-3 text-xs font-medium hover:bg-emerald-50/70'
          >
            <IconDownload className='h-4 w-4' />
            Exportar CSV
          </Button>
          <Button
            variant='outline'
            size='sm'
            onClick={loadMetrics}
            disabled={loading}
            className='h-9 gap-1.5 whitespace-nowrap border-emerald-950/15 bg-white px-3 text-xs font-medium hover:bg-emerald-50/70'
          >
            <IconRefresh className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </Button>
        </div>
      }
    >
      <div className='space-y-6'>
        {/* Encabezado Ejecutivo Corporativo solo visible en Impresión / PDF */}
        <div className='hidden border-b-2 border-emerald-800 pb-4 print:block'>
          <div className='flex items-center justify-between'>
            <div className='flex items-center gap-3'>
              <img src='/logo-real.png' alt="Mani's Castle" className='h-12 w-auto object-contain' />
              <div>
                <h2 className='text-lg font-bold text-emerald-900'>
                  MANI&apos;S CASTLE · REPORTE EJECUTIVO GENERAL
                </h2>
                <p className='text-xs text-slate-600'>
                  Consolidado Operativo y Financiero del ERP
                </p>
              </div>
            </div>
            <div className='text-right text-xs text-slate-600'>
              <div>Fecha: {new Date().toLocaleString('es-CO')}</div>
              <div>Rol emisor: {activeRole?.name || 'Administración'}</div>
            </div>
          </div>
        </div>
        {/* Bloque 1: Indicadores Comerciales, Producción e Inventario */}
        {(canVentas || canProduccion || canInventario) && (
          <div className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
            {canVentas && (
              <>
                <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
                  <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-emerald-700'>
                    Total Facturado
                  </p>
                  <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-emerald-700'>
                    {loading ? '...' : formatCop(metrics.totalBilled)}
                  </p>
                </div>

                <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-amber-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
                  <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-amber-700'>
                    Cartera Pendiente
                  </p>
                  <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-amber-700'>
                    {loading ? '...' : formatCop(metrics.pendingReceivable)}
                  </p>
                </div>
              </>
            )}

            {canProduccion && (
              <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
                <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
                  Producción en Planta
                </p>
                <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-foreground'>
                  {loading ? '...' : metrics.workOrdersActive}
                </p>
              </div>
            )}

            {canInventario && (
              <div
                className={`flex min-h-[76px] flex-col justify-center rounded-xl border bg-white px-4 py-3 shadow-xs dark:bg-card ${
                  metrics.fefoAlertCount > 0 ? 'border-rose-200/80' : 'border-emerald-950/10'
                }`}
              >
                <p
                  className={`text-[11px] font-semibold uppercase tracking-wide ${
                    metrics.fefoAlertCount > 0 ? 'text-rose-700' : 'text-muted-foreground'
                  }`}
                >
                  Alertas FEFO (≤30d)
                </p>
                <p
                  className={`mt-1 text-2xl font-bold ${
                    metrics.fefoAlertCount > 0 ? 'text-rose-700' : 'text-foreground'
                  }`}
                >
                  {loading ? '...' : metrics.fefoAlertCount}
                </p>
              </div>
            )}
          </div>
        )}

        {/* Bloque 2: Indicadores de Abastecimiento y Calidad */}
        {canCompras && (
          <div className='grid grid-cols-2 gap-3 lg:grid-cols-4'>
            <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
              <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
                Proveedores Activos
              </p>
              <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-foreground'>
                {loading ? '...' : metrics.suppliers}
              </p>
            </div>

            <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
              <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
                Órdenes de Compra
              </p>
              <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-foreground'>
                {loading ? '...' : metrics.purchaseOrders}
              </p>
            </div>

            <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-amber-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
              <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-amber-700'>
                Recepciones de Mercancía
              </p>
              <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-amber-700'>
                {loading ? '...' : metrics.purchaseReceipts}
              </p>
            </div>

            <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
              <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-emerald-700'>
                Inspecciones de Calidad
              </p>
              <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-emerald-700'>
                {loading ? '...' : metrics.qualityInspections}
              </p>
            </div>
          </div>
        )}

        {/* Catálogo de Reportes habilitados por RBAC con filtro por área */}
        <div className='space-y-4'>
          <div className='flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card sm:flex-row sm:items-center sm:justify-between'>
            <h2 className='text-base font-bold'>Reportes y Consultas Disponibles</h2>
            {availableCategories.length > 2 && (
              <div className='flex flex-wrap items-center gap-1.5'>
                {availableCategories.map((cat) => (
                  <Button
                    key={cat}
                    type='button'
                    size='sm'
                    variant={selectedCategory === cat ? 'default' : 'outline'}
                    className={
                      selectedCategory === cat
                        ? 'h-8 bg-emerald-700 px-3 text-xs text-white hover:bg-emerald-800'
                        : 'h-8 bg-white px-3 text-xs'
                    }
                    onClick={() => setSelectedCategory(cat)}
                  >
                    {cat}
                  </Button>
                ))}
              </div>
            )}
          </div>

          {filteredReports.length === 0 ? (
            <Card className='rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
              <CardContent className='py-8 text-center text-sm text-muted-foreground'>
                Tu rol actual no tiene módulos de reporte habilitados en esta categoría. Solicita
                acceso a un Administrador si necesitas consultar reportes adicionales.
              </CardContent>
            </Card>
          ) : (
            <div className='grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3'>
              {filteredReports.map((report) => {
                const Icon = report.icon;
                return (
                  <Card
                    key={report.href}
                    className='flex flex-col justify-between rounded-xl border border-emerald-950/10 bg-white shadow-xs transition hover:border-emerald-300/80 hover:shadow-sm dark:bg-card'
                  >
                    <CardHeader className='space-y-2'>
                      <div className='flex items-center justify-between'>
                        <div className='flex items-center gap-2'>
                          <Icon className={`h-5 w-5 ${report.accent}`} />
                          <span className='text-xs font-medium text-muted-foreground'>
                            {report.category}
                          </span>
                        </div>
                        {report.badgeText && (
                          <Badge variant='outline' className='bg-slate-50 text-[11px]'>
                            {report.badgeText}
                          </Badge>
                        )}
                      </div>
                      <CardTitle className='text-base'>{report.title}</CardTitle>
                    </CardHeader>
                    <CardContent className='pt-0'>
                      <Link href={report.href}>
                        <Button variant='outline' size='sm' className='h-9 w-full justify-between bg-white text-xs'>
                          <span>Abrir reporte</span>
                          <IconArrowRight className='h-4 w-4' />
                        </Button>
                      </Link>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* Pie de Firmas Ejecutivo solo visible en Impresión / PDF */}
        <div className='hidden pt-10 print:block'>
          <div className='grid grid-cols-3 gap-8 pt-8 text-center text-xs'>
            <div className='border-t border-slate-400 pt-2 font-medium'>Elaborado por</div>
            <div className='border-t border-slate-400 pt-2 font-medium'>Revisado por (Contabilidad / Auditoría)</div>
            <div className='border-t border-slate-400 pt-2 font-medium'>Aprobado por (Gerencia)</div>
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
