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
      const [poRes, prRes, qiRes, supRes, woRes, batchRes, siRes] =
        await Promise.allSettled([
          canCompras
            ? fetchClient<any>('/api/resource/purchase-order?limit_page_length=200')
            : Promise.resolve({ data: [] }),
          canCompras
            ? fetchClient<any>('/api/resource/purchase-receipt?limit_page_length=200')
            : Promise.resolve({ data: [] }),
          canCompras || canProduccion
            ? fetchClient<any>('/api/resource/quality-inspection?limit_page_length=200')
            : Promise.resolve({ data: [] }),
          canCompras
            ? fetchClient<any>('/api/resource/supplier?limit_page_length=200')
            : Promise.resolve({ data: [] }),
          canProduccion
            ? fetchClient<any>('/api/resource/work-order?limit_page_length=200')
            : Promise.resolve({ data: [] }),
          canInventario
            ? fetchClient<any>('/api/resource/batch?limit_page_length=200')
            : Promise.resolve({ data: [] }),
          canVentas
            ? fetchClient<any>('/api/resource/sales-invoice?limit_page_length=200')
            : Promise.resolve({ data: [] }),
        ]);

      const purchaseOrders = extractList(poRes);
      const purchaseReceipts = extractList(prRes);
      const qualityInspections = extractList(qiRes);
      const suppliers = extractList(supRes);
      const workOrders = extractList(woRes);
      const batches = extractList(batchRes);
      const salesInvoices = extractList(siRes);

      const submittedSales = salesInvoices.filter((inv) => Number(inv.docstatus) === 1);
      const totalBilled = submittedSales.reduce(
        (acc, inv) => acc + (Number(inv.grand_total) || 0),
        0,
      );
      const pendingReceivable = submittedSales.reduce(
        (acc, inv) => acc + Math.max(0, Number(inv.outstanding_amount) || 0),
        0,
      );

      const workOrdersActive = workOrders.filter((wo) => {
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
        salesCount: submittedSales.length,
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
      pageDescription='Indicadores ejecutivos consolidados y reportes operativos filtrados según tu rol activo.'
      pageHeaderAction={
        <div className='flex flex-wrap items-center gap-2'>
          {activeRole && (
            <Badge
              variant='outline'
              className='border-emerald-500/40 bg-emerald-500/10 text-emerald-700'
            >
              Rol: {activeRole.name}
            </Badge>
          )}
          <Button
            variant='outline'
            size='sm'
            onClick={handleExportSummary}
            disabled={loading}
          >
            <IconDownload className='mr-1.5 h-4 w-4' />
            Exportar Resumen
          </Button>
          <Button variant='outline' size='sm' onClick={loadMetrics} disabled={loading}>
            <IconRefresh className={`mr-1.5 h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </Button>
        </div>
      }
    >
      <div className='space-y-6'>
        {/* Bloque 1: Indicadores Comerciales, Producción e Inventario */}
        {(canVentas || canProduccion || canInventario) && (
          <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4'>
            {canVentas && (
              <>
                <Card className='border-emerald-200/80 bg-emerald-50/30'>
                  <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
                    <CardTitle className='text-sm font-medium text-emerald-900'>
                      Total Facturado
                    </CardTitle>
                    <IconCash className='h-4 w-4 text-emerald-700' />
                  </CardHeader>
                  <CardContent>
                    <div className='text-2xl font-bold text-emerald-900'>
                      {loading ? '...' : formatCop(metrics.totalBilled)}
                    </div>
                    <p className='text-xs text-emerald-800/80'>
                      {metrics.salesCount} venta(s) confirmada(s)
                    </p>
                  </CardContent>
                </Card>

                <Card className='border-amber-200/80 bg-amber-50/30'>
                  <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
                    <CardTitle className='text-sm font-medium text-amber-900'>
                      Cartera Pendiente
                    </CardTitle>
                    <IconFileInvoice className='h-4 w-4 text-amber-700' />
                  </CardHeader>
                  <CardContent>
                    <div className='text-2xl font-bold text-amber-900'>
                      {loading ? '...' : formatCop(metrics.pendingReceivable)}
                    </div>
                    <p className='text-xs text-amber-800/80'>Saldo por recaudar en facturas</p>
                  </CardContent>
                </Card>
              </>
            )}

            {canProduccion && (
              <Card>
                <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
                  <CardTitle className='text-sm font-medium text-muted-foreground'>
                    Producción en Planta
                  </CardTitle>
                  <IconBuildingFactory className='h-4 w-4 text-orange-600' />
                </CardHeader>
                <CardContent>
                  <div className='text-2xl font-bold'>
                    {loading ? '...' : metrics.workOrdersActive}
                  </div>
                  <p className='text-xs text-muted-foreground'>
                    Activas de {metrics.workOrdersTotal} órdenes registradas
                  </p>
                </CardContent>
              </Card>
            )}

            {canInventario && (
              <Card
                className={
                  metrics.fefoAlertCount > 0 ? 'border-red-200/80 bg-red-50/30' : undefined
                }
              >
                <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
                  <CardTitle className='text-sm font-medium text-muted-foreground'>
                    Alertas FEFO (≤30d)
                  </CardTitle>
                  <IconAlertTriangle
                    className={`h-4 w-4 ${
                      metrics.fefoAlertCount > 0 ? 'text-red-600' : 'text-blue-600'
                    }`}
                  />
                </CardHeader>
                <CardContent>
                  <div
                    className={`text-2xl font-bold ${
                      metrics.fefoAlertCount > 0 ? 'text-red-700' : ''
                    }`}
                  >
                    {loading ? '...' : metrics.fefoAlertCount}
                  </div>
                  <p className='text-xs text-muted-foreground'>
                    De {metrics.batchesTotal} lotes activos en inventario
                  </p>
                </CardContent>
              </Card>
            )}
          </div>
        )}

        {/* Bloque 2: Indicadores de Abastecimiento y Calidad */}
        {canCompras && (
          <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4'>
            <Card>
              <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
                <CardTitle className='text-sm font-medium text-muted-foreground'>
                  Proveedores Registrados
                </CardTitle>
                <IconShoppingCart className='h-4 w-4 text-emerald-600' />
              </CardHeader>
              <CardContent>
                <div className='text-2xl font-bold'>{loading ? '...' : metrics.suppliers}</div>
                <p className='text-xs text-muted-foreground'>Directorio activo de abastecimiento</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
                <CardTitle className='text-sm font-medium text-muted-foreground'>
                  Órdenes de Compra
                </CardTitle>
                <IconClipboardList className='h-4 w-4 text-blue-600' />
              </CardHeader>
              <CardContent>
                <div className='text-2xl font-bold'>
                  {loading ? '...' : metrics.purchaseOrders}
                </div>
                <p className='text-xs text-muted-foreground'>Documentos sincronizados</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
                <CardTitle className='text-sm font-medium text-muted-foreground'>
                  Recepciones de Mercancía
                </CardTitle>
                <IconTruckDelivery className='h-4 w-4 text-amber-600' />
              </CardHeader>
              <CardContent>
                <div className='text-2xl font-bold'>
                  {loading ? '...' : metrics.purchaseReceipts}
                </div>
                <p className='text-xs text-muted-foreground'>Ingresos físicos a bodega</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className='flex flex-row items-center justify-between space-y-0 pb-2'>
                <CardTitle className='text-sm font-medium text-muted-foreground'>
                  Inspecciones de Calidad
                </CardTitle>
                <IconChartBar className='h-4 w-4 text-green-700' />
              </CardHeader>
              <CardContent>
                <div className='text-2xl font-bold'>
                  {loading ? '...' : metrics.qualityInspections}
                </div>
                <p className='text-xs text-muted-foreground'>Controles MP y PT registrados</p>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Catálogo de Reportes habilitados por RBAC con filtro por área */}
        <div className='space-y-4'>
          <div className='flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between'>
            <h2 className='text-base font-semibold'>Reportes y Consultas Disponibles</h2>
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
                        ? 'h-7 bg-emerald-700 px-2.5 text-xs text-white hover:bg-emerald-800'
                        : 'h-7 px-2.5 text-xs'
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
            <Card>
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
                    className='flex flex-col justify-between transition hover:border-emerald-300/80 hover:shadow-md'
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
                          <Badge variant='secondary' className='text-[11px]'>
                            {report.badgeText}
                          </Badge>
                        )}
                      </div>
                      <CardTitle className='text-base'>{report.title}</CardTitle>
                      <CardDescription className='text-xs leading-relaxed'>
                        {report.description}
                      </CardDescription>
                    </CardHeader>
                    <CardContent className='pt-0'>
                      <Link href={report.href}>
                        <Button variant='outline' size='sm' className='w-full justify-between'>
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
      </div>
    </PageContainer>
  );
}
