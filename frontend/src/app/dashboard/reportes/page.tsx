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
import { buildArchiveExcelFilename, exportCorporateWorkbook, type ExcelSheetSpec } from '@/lib/export-excel';
import { ExcelExportDialog, formatAppliedFiltersSummary, type ExcelExportFilterValues } from '@/components/ui/excel-export-dialog';
import { realtimeStockService } from '@/features/inventario/services/realtime-stock.service';
import deliveryRoutesService from '@/features/inventario/services/delivery-routes.service';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';
import { toast } from 'sonner';
import {
  IconAlertTriangle,
  IconArrowRight,
  IconBuildingFactory,
  IconCash,
  IconFileInvoice,
  IconFileSpreadsheet,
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
  const [exportingExcel, setExportingExcel] = useState<boolean>(false);
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [exportingRowId, setExportingRowId] = useState<string | null>(null);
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

  const buildSummarySheet = (): ExcelSheetSpec => {
    const summaryRows: Array<Record<string, string | number>> = [];
    if (canVentas) {
      summaryRows.push(
        { area: 'Comercial', indicador: 'Total Facturado (Confirmado)', valor: formatCop(metrics.totalBilled) },
        { area: 'Comercial', indicador: 'Cartera Pendiente de Cobro', valor: formatCop(metrics.pendingReceivable) },
        { area: 'Comercial', indicador: 'Facturas y Ventas POS Confirmadas', valor: metrics.salesCount },
      );
    }
    if (canInventario) {
      summaryRows.push(
        { area: 'Inventario', indicador: 'Lotes Activos', valor: metrics.batchesTotal },
        { area: 'Inventario', indicador: 'Lotes en Alerta FEFO (≤30 días o vencidos)', valor: metrics.fefoAlertCount },
      );
    }
    if (canProduccion) {
      summaryRows.push(
        { area: 'Producción', indicador: 'Órdenes de Producción Totales', valor: metrics.workOrdersTotal },
        { area: 'Producción', indicador: 'Órdenes de Producción Activas', valor: metrics.workOrdersActive },
      );
    }
    if (canCompras) {
      summaryRows.push(
        { area: 'Compras', indicador: 'Proveedores Activos', valor: metrics.suppliers },
        { area: 'Compras', indicador: 'Órdenes de Compra', valor: metrics.purchaseOrders },
        { area: 'Compras', indicador: 'Recepciones de Mercancía', valor: metrics.purchaseReceipts },
        { area: 'Calidad', indicador: 'Inspecciones de Calidad', valor: metrics.qualityInspections },
      );
    }
    return {
      sheetName: 'Resumen Ejecutivo',
      title: 'Resumen Ejecutivo Consolidado',
      subtitle: 'Indicadores clave del ERP en tiempo real',
      columns: [
        { header: 'Área', key: 'area', format: 'center', minWidth: 18 },
        { header: 'Indicador Clave', key: 'indicador', format: 'text', minWidth: 38 },
        { header: 'Valor Actual', key: 'valor', format: 'center', minWidth: 22 },
      ],
      rows: summaryRows,
    };
  };

  const fetchSalesSheet = async (): Promise<ExcelSheetSpec> => {
    const [siRes, posRes] = await Promise.allSettled([
      fetchClient<any>(
        `/api/resource/Sales%20Invoice?limit_page_length=200&fields=${encodeURIComponent(
          JSON.stringify(['name', 'customer_name', 'customer', 'posting_date', 'grand_total', 'paid_amount', 'outstanding_amount', 'status', 'docstatus']),
        )}`,
      ),
      fetchClient<any>(
        `/api/resource/POS%20Invoice?limit_page_length=200&fields=${encodeURIComponent(
          JSON.stringify(['name', 'customer_name', 'customer', 'posting_date', 'grand_total', 'paid_amount', 'status', 'docstatus']),
        )}`,
      ),
    ]);
    const siList = extractList(siRes).filter((r) => Number(r.docstatus) !== 2);
    const posList = extractList(posRes).filter((r) => Number(r.docstatus) !== 2);
    const rows = [
      ...siList.map((s) => ({
        id: s.name,
        canal: 'Factura',
        cliente: s.customer_name || s.customer || 'Cliente',
        fecha: (s.posting_date || '').slice(0, 10),
        total: Number(s.grand_total || 0),
        pagado: Number(s.paid_amount || 0),
        pendiente: Math.max(0, Number(s.outstanding_amount ?? (Number(s.grand_total || 0) - Number(s.paid_amount || 0)))),
        estado: s.status || 'Confirmada',
      })),
      ...posList.map((p) => {
        const tot = Number(p.grand_total || 0);
        const pag = Number(p.paid_amount || 0);
        return {
          id: p.name,
          canal: 'POS',
          cliente: p.customer_name || p.customer || 'Cliente Contado',
          fecha: (p.posting_date || '').slice(0, 10),
          total: tot,
          pagado: pag,
          pendiente: Math.max(0, tot - pag),
          estado: p.status || 'Pagada',
        };
      }),
    ].sort((a, b) => b.fecha.localeCompare(a.fecha));

    return {
      sheetName: 'Ventas y Facturación',
      title: 'Libro Consolidado de Ventas y Cartera',
      subtitle: 'Facturas comerciales y ventas POS activas',
      columns: [
        { header: 'Documento', key: 'id', format: 'text', minWidth: 22 },
        { header: 'Canal', key: 'canal', format: 'center', minWidth: 12 },
        { header: 'Cliente', key: 'cliente', format: 'text', minWidth: 26 },
        { header: 'Fecha', key: 'fecha', format: 'date', minWidth: 14 },
        { header: 'Total COP', key: 'total', format: 'currency', minWidth: 18, sum: true },
        { header: 'Pagado COP', key: 'pagado', format: 'currency', minWidth: 18, sum: true },
        { header: 'Pendiente COP', key: 'pendiente', format: 'currency', minWidth: 18, sum: true },
        { header: 'Estado', key: 'estado', format: 'center', minWidth: 15 },
      ],
      rows,
      totalLabel: 'TOTAL VENTAS Y CARTERA',
    };
  };

  const fetchStockSheet = async (): Promise<ExcelSheetSpec> => {
    const stockRes = await realtimeStockService.getCurrentStock({ only_positive: true, limit: 300 });
    const bins = Array.isArray(stockRes?.data) ? stockRes.data : [];
    return {
      sheetName: 'Stock Actual',
      title: 'Inventario Valorizado en Tiempo Real',
      subtitle: 'Existencias actuales por producto y bodega',
      columns: [
        { header: 'Producto', key: 'item_code', format: 'text', minWidth: 24 },
        { header: 'Bodega', key: 'warehouse', format: 'text', minWidth: 26 },
        { header: 'Stock Actual', key: 'actual_qty', format: 'number', minWidth: 15, sum: true },
        { header: 'Reservado', key: 'reserved_qty', format: 'number', minWidth: 14, sum: true },
        { header: 'Proyectado', key: 'projected_qty', format: 'number', minWidth: 15, sum: true },
        { header: 'UOM', key: 'stock_uom', format: 'center', minWidth: 10 },
        { header: 'Costo Unit. COP', key: 'valuation_rate', format: 'currency', minWidth: 18 },
        { header: 'Valor Total COP', key: 'stock_value', format: 'currency', minWidth: 20, sum: true },
      ],
      rows: bins.map((b) => ({
        item_code: b.item_code,
        warehouse: b.warehouse,
        actual_qty: Number(b.actual_qty || 0),
        reserved_qty: Number(b.reserved_qty || 0),
        projected_qty: Number(b.projected_qty || 0),
        stock_uom: b.stock_uom || 'Kg',
        valuation_rate: Number(b.valuation_rate || 0),
        stock_value: Number(b.stock_value || 0),
      })),
      totalLabel: 'TOTAL INVENTARIO',
    };
  };

  const fetchPurchasesSheet = async (): Promise<ExcelSheetSpec> => {
    const [poRes] = await Promise.allSettled([
      fetchClient<any>(
        `/api/resource/Purchase%20Order?limit_page_length=200&fields=${encodeURIComponent(
          JSON.stringify(['name', 'supplier_name', 'supplier', 'transaction_date', 'grand_total', 'status', 'docstatus']),
        )}`,
      ),
    ]);
    const list = extractList(poRes).filter((p) => Number(p.docstatus) !== 2);
    return {
      sheetName: 'Compras',
      title: 'Relación de Órdenes de Compra',
      subtitle: 'Órdenes de compra activas por proveedor',
      columns: [
        { header: 'Orden de Compra', key: 'name', format: 'text', minWidth: 22 },
        { header: 'Proveedor', key: 'supplier', format: 'text', minWidth: 28 },
        { header: 'Fecha', key: 'date', format: 'date', minWidth: 14 },
        { header: 'Estado', key: 'status', format: 'center', minWidth: 20 },
        { header: 'Monto Total COP', key: 'total', format: 'currency', minWidth: 20, sum: true },
      ],
      rows: list.map((p) => ({
        name: p.name,
        supplier: p.supplier_name || p.supplier || 'Proveedor',
        date: (p.transaction_date || '').slice(0, 10),
        status: p.status || 'Activa',
        total: Number(p.grand_total || 0),
      })),
      totalLabel: 'TOTAL COMPRAS',
    };
  };

  const fetchRoutesSheet = async (): Promise<ExcelSheetSpec> => {
    const [routes, assignments] = await Promise.all([
      deliveryRoutesService.listRoutes().catch(() => []),
      deliveryRoutesService.listAssignments().catch(() => []),
    ]);
    const rows =
      assignments.length > 0
        ? assignments.map((a) => ({
            despacho: a.stock_entry_id,
            ruta: a.route_name || a.route_code,
            fecha: a.dispatch_date || '—',
            salida: a.departure_time || '—',
            vehiculo: [a.vehicle_plate, a.vehicle_type].filter(Boolean).join(' · ') || '—',
            conductor: a.driver_name || '—',
            telefono: a.driver_phone || '—',
            destino: a.destination_module || '—',
          }))
        : routes.map((r) => ({
            despacho: r.code,
            ruta: r.name,
            fecha: 'Configuración base',
            salida: r.default_departure_time || '—',
            vehiculo: [r.default_vehicle_plate, r.default_vehicle_type].filter(Boolean).join(' · ') || 'Sin asignar',
            conductor: r.default_driver_name || 'Sin asignar',
            telefono: r.default_driver_phone || '—',
            destino: r.zone_description || '—',
          }));

    return {
      sheetName: 'Rutas de Entrega',
      title: 'Control de Rutas de Entrega y Reparto',
      subtitle: 'Vehículos, conductores y salidas a reparto',
      columns: [
        { header: 'Despacho / Código', key: 'despacho', format: 'text', minWidth: 22 },
        { header: 'Ruta', key: 'ruta', format: 'text', minWidth: 26 },
        { header: 'Fecha', key: 'fecha', format: 'date', minWidth: 16 },
        { header: 'Hora Salida', key: 'salida', format: 'center', minWidth: 14 },
        { header: 'Vehículo / Placa', key: 'vehiculo', format: 'text', minWidth: 24 },
        { header: 'Conductor', key: 'conductor', format: 'text', minWidth: 22 },
        { header: 'Teléfono', key: 'telefono', format: 'center', minWidth: 16 },
        { header: 'Destino / Zona', key: 'destino', format: 'text', minWidth: 28 },
      ],
      rows,
    };
  };

  const fetchBatchesSheet = async (): Promise<ExcelSheetSpec> => {
    const [bRes] = await Promise.allSettled([
      fetchClient<any>(
        `/api/resource/Batch?limit_page_length=200&fields=${encodeURIComponent(
          JSON.stringify(['name', 'batch_id', 'item', 'item_name', 'batch_qty', 'manufacturing_date', 'expiry_date', 'disabled']),
        )}`,
      ),
    ]);
    const list = extractList(bRes);
    return {
      sheetName: 'Lotes y FEFO',
      title: 'Control de Lotes, Vencimientos FEFO y Cuarentena',
      subtitle: 'Trazabilidad de materia prima, fabricados y comerciales',
      columns: [
        { header: 'ID Lote', key: 'id', format: 'text', minWidth: 24 },
        { header: 'Código', key: 'item', format: 'text', minWidth: 18 },
        { header: 'Producto', key: 'item_name', format: 'text', minWidth: 28 },
        { header: 'Cantidad', key: 'qty', format: 'number', minWidth: 14, sum: true },
        { header: 'Fabricación', key: 'mfg', format: 'date', minWidth: 14 },
        { header: 'Vencimiento', key: 'exp', format: 'date', minWidth: 14 },
        { header: 'Estado', key: 'estado', format: 'center', minWidth: 16 },
      ],
      rows: list.map((b) => {
        const d = diffDaysFromToday(b.expiry_date);
        const estado = b.disabled
          ? 'Cuarentena'
          : d !== null && d <= 0
            ? 'Vencido'
            : d !== null && d <= 30
              ? `Vence en ${d}d`
              : 'Vigente';
        return {
          id: b.batch_id || b.name,
          item: b.item || '',
          item_name: b.item_name || b.item || '',
          qty: Number(b.batch_qty || 0),
          mfg: b.manufacturing_date || '—',
          exp: b.expiry_date || '—',
          estado,
        };
      }),
      totalLabel: 'TOTAL UNIDADES EN LOTES',
    };
  };

  const fetchMovementsSheet = async (): Promise<ExcelSheetSpec> => {
    const res = await realtimeStockService.getMovementHistory({ limit: 200 });
    const list = Array.isArray(res?.data) ? res.data : [];
    return {
      sheetName: 'Historial Movimientos',
      title: 'Historial de Movimientos de Inventario',
      subtitle: 'Entradas, salidas, traslados y saldos',
      columns: [
        { header: 'Fecha', key: 'fecha', format: 'date', minWidth: 14 },
        { header: 'Tipo', key: 'tipo', format: 'center', minWidth: 14 },
        { header: 'Producto', key: 'item', format: 'text', minWidth: 24 },
        { header: 'Bodega', key: 'bodega', format: 'text', minWidth: 24 },
        { header: 'Cantidad', key: 'qty', format: 'number', minWidth: 14, sum: true },
        { header: 'Saldo Post.', key: 'saldo', format: 'number', minWidth: 14 },
        { header: 'Impacto COP', key: 'impacto', format: 'currency', minWidth: 18, sum: true },
        { header: 'Documento', key: 'doc', format: 'text', minWidth: 22 },
      ],
      rows: list.map((m: any) => ({
        fecha: m.posting_date || '—',
        tipo: m.movement_type || '—',
        item: m.item_code || '—',
        bodega: m.warehouse || '—',
        qty: Number(m.actual_qty ?? m.qty_display ?? 0),
        saldo: Number(m.qty_after_transaction ?? 0),
        impacto: Number(m.value_impact ?? 0),
        doc: m.voucher_no || '—',
      })),
      totalLabel: 'TOTALES MOVIMIENTOS',
    };
  };

  const fetchProductionSheet = async (): Promise<ExcelSheetSpec> => {
    const [woRes] = await Promise.allSettled([
      fetchClient<any>(
        `/api/resource/Work%20Order?limit_page_length=200&fields=${encodeURIComponent(
          JSON.stringify(['name', 'production_item', 'item_name', 'qty', 'produced_qty', 'status', 'planned_start_date']),
        )}`,
      ),
    ]);
    const list = extractList(woRes);
    return {
      sheetName: 'Producción',
      title: 'Órdenes de Producción en Planta',
      subtitle: 'Cantidades planificadas vs fabricadas',
      columns: [
        { header: 'Orden', key: 'name', format: 'text', minWidth: 22 },
        { header: 'Producto', key: 'item', format: 'text', minWidth: 28 },
        { header: 'Fecha Inicio', key: 'fecha', format: 'date', minWidth: 14 },
        { header: 'Cant. Planificada', key: 'qty', format: 'number', minWidth: 18, sum: true },
        { header: 'Cant. Fabricada', key: 'produced', format: 'number', minWidth: 18, sum: true },
        { header: 'Estado', key: 'status', format: 'center', minWidth: 16 },
      ],
      rows: list.map((w) => ({
        name: w.name,
        item: w.item_name || w.production_item || '',
        fecha: (w.planned_start_date || '').slice(0, 10) || '—',
        qty: Number(w.qty || 0),
        produced: Number(w.produced_qty || 0),
        status: w.status || '—',
      })),
      totalLabel: 'TOTAL PRODUCCIÓN',
    };
  };

  const handleExportFullExcel = async (vals: ExcelExportFilterValues) => {
    try {
      setExportingExcel(true);
      const appliedFilters = formatAppliedFiltersSummary(vals, {
        pointOfSaleLabel: 'Área / Punto',
      });
      const inRange = (rawDate: unknown) => {
        const d = String(rawDate || '').slice(0, 10);
        if (!d || d === '—') return true;
        if (vals.dateFrom && d < vals.dateFrom) return false;
        if (vals.dateTo && d > vals.dateTo) return false;
        return true;
      };
      const matchesQuery = (row: Record<string, any>) => {
        if (vals.product) {
          const q = vals.product.toLowerCase();
          const hay = Object.values(row).map((v) => String(v ?? '').toLowerCase()).join(' ');
          if (!hay.includes(q)) return false;
        }
        return true;
      };

      const sheets: ExcelSheetSpec[] = [];
      if (vals.includeSummary) {
        sheets.push({ ...buildSummarySheet(), appliedFilters });
      }
      const tasks: Array<Promise<ExcelSheetSpec>> = [];
      const scope = vals.pointOfSale;
      if (canVentas && (scope === 'ALL' || scope === 'COMERCIAL')) tasks.push(fetchSalesSheet());
      if (canInventario && (scope === 'ALL' || scope === 'INVENTARIO')) {
        tasks.push(fetchStockSheet());
        tasks.push(fetchRoutesSheet());
      }
      if (canCompras && (scope === 'ALL' || scope === 'COMPRAS')) tasks.push(fetchPurchasesSheet());
      if (canProduccion && (scope === 'ALL' || scope === 'PRODUCCION')) tasks.push(fetchProductionSheet());

      const built = await Promise.allSettled(tasks);
      for (const item of built) {
        if (item.status === 'fulfilled') {
          const filteredRows = item.value.rows.filter((r) => {
            const dateVal = r.date ?? r.fecha ?? r.posting_date ?? r.exp ?? '';
            return inRange(dateVal) && matchesQuery(r);
          });
          sheets.push({ ...item.value, appliedFilters, rows: filteredRows });
        }
      }

      await exportCorporateWorkbook({
        filename: buildArchiveExcelFilename('Reporte_Ejecutivo', {
          dateFrom: vals.dateFrom,
          dateTo: vals.dateTo,
          scopeLabel: scope !== 'ALL' ? scope : vals.product || undefined,
        }),
        issuedBy: activeRole?.name || 'Administración',
        signatureSlots: vals.signatureSlots,
        sheets,
      });
      toast.success(`Excel corporativo (${sheets.length} hojas) descargado correctamente.`);
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo generar el archivo Excel.');
    } finally {
      setExportingExcel(false);
    }
  };

  const handleExportSingleReport = async (report: ReportRowConfig) => {
    try {
      setExportingRowId(report.id);
      let sheet: ExcelSheetSpec;
      if (report.id === 'facturacion' || report.id === 'pos-caja' || report.id === 'ventas-listado') {
        sheet = await fetchSalesSheet();
      } else if (report.id === 'stock-actual') {
        sheet = await fetchStockSheet();
      } else if (report.id === 'rutas-entrega') {
        sheet = await fetchRoutesSheet();
      } else if (report.id === 'historial-movimientos') {
        sheet = await fetchMovementsSheet();
      } else if (report.id === 'lotes-fabricados' || report.id === 'lotes-comerciales') {
        sheet = await fetchBatchesSheet();
      } else if (report.id === 'ordenes-produccion') {
        sheet = await fetchProductionSheet();
      } else if (report.id === 'reportes-compras') {
        sheet = await fetchPurchasesSheet();
      } else {
        sheet = buildSummarySheet();
      }

      const stamp = new Date().toISOString().slice(0, 10);
      await exportCorporateWorkbook({
        filename: `${report.id}-manis-castle-${stamp}.xlsx`,
        issuedBy: activeRole?.name || 'Administración',
        sheets: [sheet],
      });
      toast.success(`Excel "${report.title}" descargado correctamente.`);
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo generar el Excel de este reporte.');
    } finally {
      setExportingRowId(null);
    }
  };

  return (
    <PageContainer
      scrollable={true}
      pageTitle='Centro de Reportes y Analítica'
      pageHeaderAction={
        <div className='flex w-full flex-wrap items-center gap-2 lg:w-auto print:hidden'>
          <Button
            type='button'
            size='sm'
            onClick={() => setExportDialogOpen(true)}
            disabled={loading || exportingExcel}
            className='h-9 gap-1.5 whitespace-nowrap bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-800'
          >
            <IconFileSpreadsheet className='h-4 w-4' />
            {exportingExcel ? 'Generando Excel...' : 'Exportar Excel (.xlsx)'}
          </Button>
          <Button
            type='button'
            variant='outline'
            size='sm'
            onClick={() => window.print()}
            disabled={loading}
            className='h-9 gap-1.5 whitespace-nowrap border-emerald-700/30 bg-white px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-50/70'
          >
            <IconPrinter className='h-4 w-4' />
            PDF Ejecutivo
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
                src='/logo-real.png'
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
          <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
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
          <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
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
                <TableHead className='w-[190px] text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500 print:hidden'>
                  Acciones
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
                        <div className='inline-flex items-center justify-end gap-1.5'>
                          <Button
                            type='button'
                            variant='outline'
                            size='sm'
                            disabled={exportingRowId === report.id}
                            onClick={() => handleExportSingleReport(report)}
                            title='Descargar este reporte en Excel (.xlsx)'
                            className='h-8 gap-1 border-emerald-700/30 bg-emerald-50/70 px-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100'
                          >
                            <IconFileSpreadsheet className='h-3.5 w-3.5' />
                            {exportingRowId === report.id ? '...' : 'Excel'}
                          </Button>
                          <Link href={report.href}>
                            <Button
                              variant='outline'
                              size='sm'
                              className='h-8 gap-1 border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50'
                            >
                              Abrir
                              <IconArrowRight className='h-3.5 w-3.5' />
                            </Button>
                          </Link>
                        </div>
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
      <ExcelExportDialog
        open={exportDialogOpen}
        onOpenChange={setExportDialogOpen}
        title='Configurar Reporte Ejecutivo (Excel)'
        showProductFilter
        pointOfSaleLabel='Área / Módulo'
        pointOfSaleOptions={[
          { value: 'COMERCIAL', label: 'Comercial y Ventas' },
          { value: 'INVENTARIO', label: 'Inventario y Rutas' },
          { value: 'COMPRAS', label: 'Compras y Proveedores' },
          { value: 'PRODUCCION', label: 'Producción' },
        ]}
        onExport={handleExportFullExcel}
      />
    </PageContainer>
  );
}
