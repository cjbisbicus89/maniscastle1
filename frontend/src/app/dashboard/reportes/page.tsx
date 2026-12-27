'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import PageContainer from '@/components/layout/page-container';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { fetchClient } from '@/lib/api/fetch-client';
import { downloadCsv } from '@/lib/export-csv';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';
import { toast } from 'sonner';
import {
  IconAlertTriangle,
  IconArrowRight,
  IconBuildingFactory,
  IconCash,
  IconDownload,
  IconFileInvoice,
  IconHistory,
  IconMail,
  IconPackage,
  IconPrinter,
  IconRefresh,
  IconSearch,
  IconShieldCheck,
  IconShieldLock,
  IconShoppingCart,
  IconTruckDelivery,
  IconX,
} from '@tabler/icons-react';

type ReportArea =
  | 'Comercial'
  | 'Inventario'
  | 'Producción'
  | 'Compras'
  | 'Calidad'
  | 'Administración';

type ReportType =
  | 'Financiero'
  | 'Tiempo Real'
  | 'FEFO'
  | 'Logística'
  | 'Operativo'
  | 'Auditoría';

interface ReportMetrics {
  totalBilled: number;
  pendingReceivable: number;
  salesCount: number;
  workOrdersTotal: number;
  workOrdersActive: number;
  batchesTotal: number;
  fefoAlertCount: number;
  suppliers: number;
  purchaseOrders: number;
  purchaseReceipts: number;
  qualityInspections: number;
}

interface ReportRowConfig {
  id: string;
  title: string;
  description: string;
  href: string;
  category: ReportArea;
  reportType: ReportType;
  icon: React.ComponentType<{ className?: string }>;
  iconBoxClass: string;
  getLiveStat: (m: ReportMetrics) => string;
}

const AREA_BADGE_CLASSES: Record<ReportArea, string> = {
  Comercial: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  Inventario: 'border-blue-200 bg-blue-50 text-blue-800',
  Producción: 'border-amber-200 bg-amber-50 text-amber-800',
  Compras: 'border-green-200 bg-green-50 text-green-800',
  Calidad: 'border-teal-200 bg-teal-50 text-teal-800',
  Administración: 'border-rose-200 bg-rose-50 text-rose-800',
};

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

const REPORT_ROWS: ReportRowConfig[] = [
  {
    id: 'facturacion',
    title: 'Centro de Facturación y Cartera',
    description: 'Facturas emitidas, recaudos confirmados y saldo pendiente por cliente.',
    href: '/dashboard/facturacion',
    category: 'Comercial',
    reportType: 'Financiero',
    icon: IconCash,
    iconBoxClass: 'bg-emerald-50 text-emerald-700 ring-emerald-200/70',
    getLiveStat: (m) => `${formatCop(m.totalBilled)} facturado`,
  },
  {
    id: 'pos-caja',
    title: 'Punto de Venta y Cierre de Caja Diario',
    description: 'Ventas de mostrador, arqueo diario y planilla imprimible de cierre de caja.',
    href: '/dashboard/ventas/pos',
    category: 'Comercial',
    reportType: 'Financiero',
    icon: IconFileInvoice,
    iconBoxClass: 'bg-teal-50 text-teal-700 ring-teal-200/70',
    getLiveStat: (m) => `${m.salesCount} confirmadas`,
  },
  {
    id: 'ventas-listado',
    title: 'Listado General de Ventas',
    description: 'Histórico comercial por cliente, estado de pago y documentos emitidos.',
    href: '/dashboard/ventas/listado',
    category: 'Comercial',
    reportType: 'Operativo',
    icon: IconFileInvoice,
    iconBoxClass: 'bg-emerald-50 text-emerald-700 ring-emerald-200/70',
    getLiveStat: (m) => `${formatCop(m.pendingReceivable)} por cobrar`,
  },
  {
    id: 'stock-actual',
    title: 'Stock Actual, Alertas FEFO y Cuarentena',
    description: 'Existencias por bodega, productos próximos a vencer, cuarentena y bajas.',
    href: '/dashboard/inventario/stock',
    category: 'Inventario',
    reportType: 'Tiempo Real',
    icon: IconPackage,
    iconBoxClass: 'bg-blue-50 text-blue-700 ring-blue-200/70',
    getLiveStat: (m) =>
      m.fefoAlertCount > 0 ? `${m.fefoAlertCount} alertas FEFO` : 'Stock al día',
  },
  {
    id: 'rutas-entrega',
    title: 'Rutas de Entrega y Control de Reparto',
    description: 'Las 3 rutas de distribución, vehículos, conductores y horarios de salida.',
    href: '/dashboard/inventario/rutas',
    category: 'Inventario',
    reportType: 'Logística',
    icon: IconTruckDelivery,
    iconBoxClass: 'bg-blue-50 text-blue-700 ring-blue-200/70',
    getLiveStat: () => '3 rutas activas',
  },
  {
    id: 'historial-movimientos',
    title: 'Historial de Movimientos de Inventario',
    description: 'Entradas, salidas, mermas, traslados entre bodegas y saldos resultantes.',
    href: '/dashboard/inventario/historial',
    category: 'Inventario',
    reportType: 'Auditoría',
    icon: IconHistory,
    iconBoxClass: 'bg-indigo-50 text-indigo-700 ring-indigo-200/70',
    getLiveStat: () => 'Trazabilidad completa',
  },
  {
    id: 'lotes-fabricados',
    title: 'Lotes Fabricados y Control FEFO',
    description: 'Lotes de producto terminado, vida útil, vencimientos y cuarentena.',
    href: '/dashboard/inventario/lotes-pt/listado',
    category: 'Inventario',
    reportType: 'FEFO',
    icon: IconAlertTriangle,
    iconBoxClass: 'bg-amber-50 text-amber-700 ring-amber-200/70',
    getLiveStat: (m) => `${m.batchesTotal} lotes activos`,
  },
  {
    id: 'lotes-comerciales',
    title: 'Lotes Comerciales (Ingreso Directo)',
    description: 'Productos ya procesados listos para venta directa sin pasar por planta.',
    href: '/dashboard/compras/lotes-directos',
    category: 'Inventario',
    reportType: 'Operativo',
    icon: IconPackage,
    iconBoxClass: 'bg-sky-50 text-sky-700 ring-sky-200/70',
    getLiveStat: () => 'Listo para venta',
  },
  {
    id: 'ordenes-produccion',
    title: 'Órdenes de Producción y Mermas',
    description: 'Avance de planta, consumo de materia prima, empaque y sellado.',
    href: '/dashboard/produccion/ordenes/listado',
    category: 'Producción',
    reportType: 'Operativo',
    icon: IconBuildingFactory,
    iconBoxClass: 'bg-orange-50 text-orange-700 ring-orange-200/70',
    getLiveStat: (m) => `${m.workOrdersActive} activas / ${m.workOrdersTotal} tot.`,
  },
  {
    id: 'reportes-compras',
    title: 'Reportes de Compras y Proveedores',
    description: 'Análisis de órdenes de compra, recepciones físicas y montos por proveedor.',
    href: '/dashboard/compras/reportes',
    category: 'Compras',
    reportType: 'Financiero',
    icon: IconShoppingCart,
    iconBoxClass: 'bg-green-50 text-green-700 ring-green-200/70',
    getLiveStat: (m) => `${m.purchaseOrders} órdenes · ${m.purchaseReceipts} recep.`,
  },
  {
    id: 'calidad-mp',
    title: 'Control de Calidad e Inocuidad',
    description: 'Inspecciones de humedad, aprobaciones y rechazos de lotes recibidos.',
    href: '/dashboard/compras/calidad/listado',
    category: 'Calidad',
    reportType: 'FEFO',
    icon: IconShieldCheck,
    iconBoxClass: 'bg-teal-50 text-teal-700 ring-teal-200/70',
    getLiveStat: (m) => `${m.qualityInspections} inspecciones`,
  },
  {
    id: 'correos-alertas',
    title: 'Gestor de Correos y Alertas Diarias',
    description: 'Envío de alertas automáticas FEFO/Stock, historial de correos y plantillas.',
    href: '/dashboard/correos',
    category: 'Administración',
    reportType: 'Operativo',
    icon: IconMail,
    iconBoxClass: 'bg-rose-50 text-rose-700 ring-rose-200/70',
    getLiveStat: () => 'Alerta 8:00 AM',
  },
  {
    id: 'auditoria',
    title: 'Auditoría y Control Interno',
    description: 'Registro de cambios por usuario, permisos RBAC y control dual.',
    href: '/dashboard/user-admin?tab=audit',
    category: 'Administración',
    reportType: 'Auditoría',
    icon: IconShieldLock,
    iconBoxClass: 'bg-rose-50 text-rose-700 ring-rose-200/70',
    getLiveStat: () => 'Control dual activo',
  },
];

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function extractList(res: PromiseSettledResult<any>): any[] {
  if (res.status !== 'fulfilled') return [];
  const val = res.value;
  if (Array.isArray(val?.data?.data)) return val.data.data;
  if (Array.isArray(val?.data)) return val.data;
  if (Array.isArray(val)) return val;
  return [];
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
  const [selectedType, setSelectedType] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [metrics, setMetrics] = useState<ReportMetrics>({
    totalBilled: 0,
    pendingReceivable: 0,
    salesCount: 0,
    workOrdersTotal: 0,
    workOrdersActive: 0,
    batchesTotal: 0,
    fefoAlertCount: 0,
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
            ? fetchClient<any>(`/api/resource/Batch${q(['name', 'disabled', 'expiry_date'])}`)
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
    () => REPORT_ROWS.filter((row) => canAccessPath(row.href)),
    [canAccessPath],
  );

  const availableCategories = useMemo(() => {
    const cats = Array.from(new Set(visibleReports.map((r) => r.category)));
    return ['Todos', ...cats];
  }, [visibleReports]);

  const availableTypes = useMemo(
    () => Array.from(new Set(visibleReports.map((r) => r.reportType))),
    [visibleReports],
  );

  const filteredReports = useMemo(() => {
    const q = normalizeText(searchQuery);
    return visibleReports.filter((r) => {
      if (selectedCategory !== 'Todos' && r.category !== selectedCategory) return false;
      if (selectedType !== 'ALL' && r.reportType !== selectedType) return false;
      if (!q) return true;
      return (
        normalizeText(r.title).includes(q) ||
        normalizeText(r.description).includes(q) ||
        normalizeText(r.category).includes(q) ||
        normalizeText(r.reportType).includes(q)
      );
    });
  }, [visibleReports, selectedCategory, selectedType, searchQuery]);

  const hasActiveFilters =
    selectedCategory !== 'Todos' || selectedType !== 'ALL' || searchQuery.trim().length > 0;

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
      rows.push(['Producción', 'Órdenes de Producción Totales', metrics.workOrdersTotal]);
      rows.push(['Producción', 'Órdenes de Producción Activas', metrics.workOrdersActive]);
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
      <div className='space-y-5'>
        {/* Encabezado Ejecutivo Corporativo solo visible en Impresión / PDF */}
        <div className='hidden border-b-2 border-emerald-800 pb-4 print:block'>
          <div className='flex items-center justify-between'>
            <div className='flex items-center gap-3'>
              <img
                src='/images/logo-real.png'
                alt="Mani's Castle"
                className='h-12 w-auto object-contain'
              />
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
                  className={`truncate text-[11px] font-semibold uppercase tracking-wide ${
                    metrics.fefoAlertCount > 0 ? 'text-rose-700' : 'text-muted-foreground'
                  }`}
                >
                  Alertas FEFO (≤30d)
                </p>
                <p
                  className={`mt-1 truncate text-2xl font-bold leading-none tabular-nums ${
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

        {/* Barra profesional de búsqueda y filtros por área/tipo */}
        <div className='space-y-3 rounded-xl border border-emerald-950/10 bg-white p-3.5 shadow-xs dark:bg-card print:hidden'>
          <div className='flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between'>
            <div className='flex flex-1 flex-wrap items-center gap-2'>
              <div className='relative min-w-[220px] flex-1 sm:max-w-sm'>
                <IconSearch className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground' />
                <Input
                  type='search'
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder='Buscar reporte (cartera, stock, rutas, lotes)...'
                  className='h-9 bg-white pl-9 pr-8 text-xs'
                />
                {searchQuery && (
                  <button
                    type='button'
                    onClick={() => setSearchQuery('')}
                    aria-label='Limpiar búsqueda'
                    className='absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:bg-muted'
                  >
                    <IconX className='h-3.5 w-3.5' />
                  </button>
                )}
              </div>

              <select
                aria-label='Filtrar por tipo de reporte'
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className='h-9 rounded-md border border-input bg-white px-2.5 text-xs font-medium'
              >
                <option value='ALL'>Todos los tipos</option>
                {availableTypes.map((tp) => (
                  <option key={tp} value={tp}>
                    {tp}
                  </option>
                ))}
              </select>

              {hasActiveFilters && (
                <Button
                  type='button'
                  size='sm'
                  variant='ghost'
                  onClick={() => {
                    setSelectedCategory('Todos');
                    setSelectedType('ALL');
                    setSearchQuery('');
                  }}
                  className='h-9 gap-1 px-2.5 text-xs text-muted-foreground hover:text-foreground'
                >
                  <IconX className='h-3.5 w-3.5' />
                  Limpiar
                </Button>
              )}
            </div>

            <div className='text-xs font-medium text-muted-foreground'>
              Mostrando <strong className='text-foreground'>{filteredReports.length}</strong> de{' '}
              {visibleReports.length} reportes
            </div>
          </div>

          {availableCategories.length > 2 && (
            <div className='flex flex-wrap items-center gap-1.5 border-t border-emerald-950/10 pt-2.5'>
              {availableCategories.map((cat) => (
                <Button
                  key={cat}
                  type='button'
                  size='sm'
                  variant={selectedCategory === cat ? 'default' : 'outline'}
                  className={
                    selectedCategory === cat
                      ? 'h-8 bg-emerald-700 px-3 text-xs font-semibold text-white hover:bg-emerald-800'
                      : 'h-8 bg-white px-3 text-xs text-slate-700 hover:bg-emerald-50'
                  }
                  onClick={() => setSelectedCategory(cat)}
                >
                  {cat}
                </Button>
              ))}
            </div>
          )}
        </div>

        {/* Lista Ejecutiva Corporativa (reemplaza los cuadros grandes) */}
        <div className='overflow-hidden rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
          <Table>
            <TableHeader className='bg-slate-50/80 dark:bg-muted/40'>
              <TableRow>
                <TableHead className='min-w-[260px] text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                  Reporte / Descripción
                </TableHead>
                <TableHead className='w-[130px] text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                  Área
                </TableHead>
                <TableHead className='w-[120px] text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                  Tipo
                </TableHead>
                <TableHead className='w-[175px] text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                  Indicador en Vivo
                </TableHead>
                <TableHead className='w-[110px] text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500 print:hidden'>
                  Acción
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredReports.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className='py-10 text-center text-sm text-muted-foreground'>
                    No se encontraron reportes con los filtros seleccionados.
                  </TableCell>
                </TableRow>
              ) : (
                filteredReports.map((report) => {
                  const Icon = report.icon;
                  return (
                    <TableRow key={report.id} className='hover:bg-emerald-50/30'>
                      <TableCell>
                        <div className='flex items-start gap-3'>
                          <span
                            className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ring-1 ${report.iconBoxClass}`}
                          >
                            <Icon className='h-4 w-4' />
                          </span>
                          <div className='min-w-0'>
                            <p className='text-sm font-semibold text-foreground'>{report.title}</p>
                            <p className='mt-0.5 text-xs text-muted-foreground'>
                              {report.description}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className='whitespace-nowrap'>
                        <Badge
                          variant='outline'
                          className={`text-[11px] font-semibold ${AREA_BADGE_CLASSES[report.category]}`}
                        >
                          {report.category}
                        </Badge>
                      </TableCell>
                      <TableCell className='whitespace-nowrap'>
                        <Badge
                          variant='outline'
                          className='border-slate-200 bg-slate-50 text-[11px] font-medium text-slate-700'
                        >
                          {report.reportType}
                        </Badge>
                      </TableCell>
                      <TableCell className='whitespace-nowrap text-right font-mono text-xs font-semibold tabular-nums text-slate-800'>
                        {loading ? '...' : report.getLiveStat(metrics)}
                      </TableCell>
                      <TableCell className='whitespace-nowrap text-right print:hidden'>
                        <Link href={report.href}>
                          <Button
                            variant='outline'
                            size='sm'
                            className='h-8 gap-1 border-emerald-700/25 bg-white px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-50'
                          >
                            Abrir
                            <IconArrowRight className='h-3.5 w-3.5' />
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

        {/* Pie de Firmas Ejecutivo solo visible en Impresión / PDF */}
        <div className='hidden pt-10 print:block'>
          <div className='grid grid-cols-3 gap-8 text-center text-xs text-slate-700'>
            <div className='border-t border-slate-400 pt-2'>
              <p className='font-semibold'>Elaborado por</p>
              <p className='text-[11px] text-slate-500'>{activeRole?.name || 'Administración'}</p>
            </div>
            <div className='border-t border-slate-400 pt-2'>
              <p className='font-semibold'>Revisado por</p>
              <p className='text-[11px] text-slate-500'>Contabilidad / Operaciones</p>
            </div>
            <div className='border-t border-slate-400 pt-2'>
              <p className='font-semibold'>Aprobado por</p>
              <p className='text-[11px] text-slate-500'>Gerencia General · Mani&apos;s Castle</p>
            </div>
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
