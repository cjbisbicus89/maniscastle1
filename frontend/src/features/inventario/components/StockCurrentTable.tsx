'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useCurrentStock } from '../hooks/useRealtimeStock';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import inventoryManagementService from '@/features/inventario/services/inventory-management.service';
import type { Batch } from '@/features/compras/types/purchase.types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table';
import { TablePagination } from '@/components/ui/table-pagination';
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Eye,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  XCircle
} from 'lucide-react';
import type { StockCurrentFilters } from '../types/realtime-stock.types';

interface StockBinRow {
  name: string;
  item_code: string;
  warehouse: string;
  actual_qty: number;
  reserved_qty: number;
  ordered_qty: number;
  projected_qty: number;
  stock_value: number;
  valuation_rate: number;
  stock_uom: string;
}

const fmt = (n: number, max = 2) =>
  new Intl.NumberFormat('es-CO', {
    minimumFractionDigits: 0,
    maximumFractionDigits: max
  }).format(n);

const PAGE_SIZE = 20;

const WRITE_OFF_REASONS = [
  'Producto vencido (FEFO)',
  'Daño / Humedad / Contaminación',
  'Merma de proceso / empaque',
  'Rechazo de Control de Calidad',
  'Ajuste por conteo físico',
  'Otro motivo'
];

type RotationFilter = 'ALL' | 'EXPIRING_SOON' | 'EXPIRED' | 'QUARANTINE';
type StockFlowFilter = 'ALL' | 'DIRECTO' | 'PROCESO' | 'FABRICADO';

interface StockFlowBadgeInfo {
  type: 'DIRECTO' | 'PROCESO' | 'FABRICADO';
  label: string;
  hint: string;
  badgeClass: string;
}

function classifyStockFlow(
  bin: StockBinRow,
  itemMeta?: { item_name?: string; item_group?: string; description?: string },
  fefo?: ItemFefoSummary,
): StockFlowBadgeInfo {
  const codeUp = String(bin.item_code || '').toUpperCase();
  const whUp = String(bin.warehouse || '').toUpperCase();
  const groupUp = String(itemMeta?.item_group || '').toUpperCase();
  const descUp = String(itemMeta?.description || '').toUpperCase();
  const batchList = fefo?.allBatches || [];

  const hasDirectoBatch = batchList.some((b) => {
    const bid = String(b.batch_id || b.name || '').toUpperCase();
    const bdesc = String(b.description || '').toUpperCase();
    return bid.startsWith('INV-') || bdesc.includes('DIRECTO_INVENTARIO') || bdesc.includes('DIRECTO A INVENTARIO');
  });
  const hasMpBatch = batchList.some((b) => {
    const bid = String(b.batch_id || b.name || '').toUpperCase();
    const bdesc = String(b.description || '').toUpperCase();
    return bid.startsWith('MP-') || bdesc.includes('[DESTINO:PROCESO]');
  });

  if (
    hasDirectoBatch ||
    descUp.includes('DIRECTO') ||
    descUp.includes('REVENTA') ||
    groupUp.includes('COMERCIAL') ||
    groupUp.includes('REVENTA') ||
    (whUp.includes('SUCURSALES') && !codeUp.startsWith('MP-'))
  ) {
    return {
      type: 'DIRECTO',
      label: 'Directo · Ya Procesado',
      hint: 'Comprado listo para venta (no requiere empaque ni transformación)',
      badgeClass: 'border-emerald-300 bg-emerald-50 text-emerald-800',
    };
  }

  if (
    codeUp.startsWith('MP-') ||
    whUp.includes('BODEGA MP') ||
    hasMpBatch ||
    groupUp.includes('MATERIA') ||
    groupUp.includes('INSUMO') ||
    groupUp.includes('EMPAQUE')
  ) {
    return {
      type: 'PROCESO',
      label: 'Para Proceso / Empaque (MP)',
      hint: 'Requiere transformación en máquina, receta o sellado',
      badgeClass: 'border-amber-300 bg-amber-50 text-amber-900',
    };
  }

  return {
    type: 'FABRICADO',
    label: 'Fabricado en Planta (PT)',
    hint: 'Producto terminado procesado en planta listo para despacho',
    badgeClass: 'border-sky-300 bg-sky-50 text-sky-800',
  };
}
type ActionTab = 'ISSUE' | 'TRANSFER' | 'QUARANTINE';

interface ItemFefoSummary {
  status: 'EXPIRED' | 'EXPIRING_SOON' | 'VALID' | 'NO_BATCH';
  daysLeft: number | null;
  urgentBatch: Batch | null;
  expiredCount: number;
  expiringSoonCount: number;
  quarantineCount: number;
  quarantineBatches: Batch[];
  activeBatchesCount: number;
  allBatches: Batch[];
}

function getDaysUntil(expiryDate?: string): number | null {
  if (!expiryDate) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(`${expiryDate.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(exp.getTime())) return null;
  return Math.ceil((exp.getTime() - today.getTime()) / 86400000);
}

export function StockCurrentTable({ filters = {} }: { filters?: StockCurrentFilters }) {
  const router = useRouter();
  const qc = useQueryClient();
  const { data, isLoading, error } = useCurrentStock(filters);
  const rows = data?.data || [];

  // Consultar lotes vía BFF para cruzar alertas FEFO y Cuarentena
  const { data: batchesRaw } = useQuery({
    queryKey: ['inventory', 'current-stock', 'batches-fefo'],
    queryFn: async (): Promise<Batch[]> => {
      try {
        const res = await purchaseManagementService.getBatches({
          page: 1,
          page_size: 300,
          order_by: 'expiry_date',
          order: 'asc'
        });
        const list =
          res?.data?.data || (Array.isArray(res?.data) ? (res.data as unknown as Batch[]) : []);
        return Array.isArray(list) ? list : [];
      } catch {
        return [];
      }
    },
    staleTime: 30_000
  });

  // Bodegas para traslados
  const { data: warehousesRaw } = useQuery({
    queryKey: ['inventory', 'warehouses-active'],
    queryFn: async (): Promise<Array<{ name: string; warehouse_name?: string }>> => {
      try {
        const res = await inventoryManagementService.getWarehouses();
        return res.success && Array.isArray(res.data) ? res.data : [];
      } catch {
        return [];
      }
    },
    staleTime: 60_000
  });

  // Catálogo descriptivo de ítems (nombre completo y categoría)
  const { data: catalogRaw } = useQuery({
    queryKey: ['inventory', 'items-catalog-descriptive'],
    queryFn: async (): Promise<Array<{ item_code: string; item_name?: string; item_group?: string; description?: string }>> => {
      try {
        const res = await inventoryManagementService.getItemsCatalog({ limit: 500 });
        return Array.isArray(res?.data) ? res.data : [];
      } catch {
        return [];
      }
    },
    staleTime: 60_000,
  });

  const itemMetaMap = useMemo(() => {
    const map = new Map<string, { item_name?: string; item_group?: string; description?: string }>();
    for (const it of catalogRaw || []) {
      if (it?.item_code) map.set(it.item_code, it);
    }
    return map;
  }, [catalogRaw]);

  const batches = batchesRaw || [];
  const warehouses = warehousesRaw || [];

  const [rotationFilter, setRotationFilter] = useState<RotationFilter>('ALL');
  const [flowFilter, setFlowFilter] = useState<StockFlowFilter>('ALL');
  const [togglingBatch, setTogglingBatch] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);

  // Estado del modal Gestionar Stock (Dar de Baja / Trasladar / Cuarentena)
  const [actionBin, setActionBin] = useState<StockBinRow | null>(null);
  const [actionTab, setActionTab] = useState<ActionTab>('ISSUE');
  const [actionQty, setActionQty] = useState<string>('1');
  const [actionBatch, setActionBatch] = useState<string>('');
  const [actionReason, setActionReason] = useState<string>(WRITE_OFF_REASONS[0]);
  const [actionNote, setActionNote] = useState<string>('');
  const [targetWarehouse, setTargetWarehouse] = useState<string>('');
  const [submittingAction, setSubmittingAction] = useState(false);

  const fefoByItem = useMemo(() => {
    const map = new Map<string, ItemFefoSummary>();
    const grouped = new Map<string, Batch[]>();

    for (const b of batches) {
      const code = String(b.item || '').trim();
      if (!code) continue;
      if (!grouped.has(code)) grouped.set(code, []);
      grouped.get(code)!.push(b);
    }

    for (const [itemCode, itemBatches] of grouped.entries()) {
      const quarantineBatches = itemBatches.filter((b) => Boolean(b.disabled));
      const activeBatches = itemBatches.filter((b) => !b.disabled);

      let expiredCount = 0;
      let expiringSoonCount = 0;
      let urgentBatch: Batch | null = null;
      let minDays: number | null = null;

      for (const b of activeBatches) {
        const d = getDaysUntil(b.expiry_date);
        if (d !== null) {
          if (d <= 0) expiredCount++;
          else if (d <= 30) expiringSoonCount++;
          if (minDays === null || d < minDays) {
            minDays = d;
            urgentBatch = b;
          }
        }
      }

      let status: ItemFefoSummary['status'] = 'NO_BATCH';
      if (expiredCount > 0) status = 'EXPIRED';
      else if (expiringSoonCount > 0) status = 'EXPIRING_SOON';
      else if (activeBatches.length > 0) status = 'VALID';

      map.set(itemCode, {
        status,
        daysLeft: minDays,
        urgentBatch,
        expiredCount,
        expiringSoonCount,
        quarantineCount: quarantineBatches.length,
        quarantineBatches,
        activeBatchesCount: activeBatches.length,
        allBatches: itemBatches
      });
    }

    return map;
  }, [batches]);

  const rotationCounts = useMemo(() => {
    let expiringSoon = 0;
    let expired = 0;
    let quarantine = 0;
    for (const r of rows) {
      const info = fefoByItem.get(r.item_code);
      if (!info) continue;
      if (info.status === 'EXPIRING_SOON') expiringSoon++;
      if (info.status === 'EXPIRED') expired++;
      if (info.quarantineCount > 0) quarantine++;
    }
    return {
      all: rows.length,
      expiringSoon,
      expired,
      quarantine
    };
  }, [rows, fefoByItem]);

  const filteredRows = useMemo(() => {
    const list = rows.filter((bin) => {
      if (flowFilter !== 'ALL') {
        const fl = classifyStockFlow(bin, itemMetaMap.get(bin.item_code), fefoByItem.get(bin.item_code));
        if (fl.type !== flowFilter) return false;
      }
      const info = fefoByItem.get(bin.item_code);
      if (rotationFilter === 'EXPIRING_SOON') return info?.status === 'EXPIRING_SOON';
      if (rotationFilter === 'EXPIRED') return info?.status === 'EXPIRED';
      if (rotationFilter === 'QUARANTINE') return Boolean(info && info.quarantineCount > 0);
      return true;
    });

    const rank = (itemCode: string) => {
      const info = fefoByItem.get(itemCode);
      if (!info) return 4;
      if (info.status === 'EXPIRED') return 0;
      if (info.status === 'EXPIRING_SOON') return 1;
      if (info.quarantineCount > 0) return 2;
      return 3;
    };

    return [...list].sort((a, b) => {
      const ra = rank(a.item_code);
      const rb = rank(b.item_code);
      if (ra !== rb) return ra - rb;
      const da = fefoByItem.get(a.item_code)?.daysLeft ?? 99999;
      const db = fefoByItem.get(b.item_code)?.daysLeft ?? 99999;
      if (da !== db) return da - db;
      return a.item_code.localeCompare(b.item_code);
    });
  }, [rows, fefoByItem, rotationFilter, flowFilter, itemMetaMap]);

  useEffect(() => {
    setCurrentPage(1);
  }, [filters, rotationFilter, rows.length]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = useMemo(
    () => filteredRows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filteredRows, safePage]
  );

  const handleView = (item_code: string, warehouse: string) => {
    router.push(
      `/dashboard/inventario/stock/${encodeURIComponent(item_code)}/${encodeURIComponent(warehouse)}`
    );
  };

  const openManageModal = (bin: StockBinRow, initialTab: ActionTab = 'ISSUE') => {
    const info = fefoByItem.get(bin.item_code);
    setActionBin(bin);
    setActionTab(initialTab);
    setActionQty(String(bin.actual_qty > 0 ? bin.actual_qty : 1));
    const defaultBatch =
      info?.urgentBatch?.name ||
      info?.quarantineBatches?.[0]?.name ||
      info?.allBatches?.[0]?.name ||
      '';
    setActionBatch(defaultBatch);
    setActionReason(
      info?.status === 'EXPIRED' ? 'Producto vencido (FEFO)' : 'Merma de proceso / empaque'
    );
    setActionNote('');
    const otherWh = warehouses.find((w) => w.name !== bin.warehouse)?.name || '';
    setTargetWarehouse(otherWh);
  };

  const handleToggleQuarantine = async (batch: Batch) => {
    const nextDisabled = batch.disabled ? 0 : 1;
    try {
      setTogglingBatch(batch.name);
      await purchaseManagementService.updateBatch(batch.name, { disabled: nextDisabled });
      toast.success(
        nextDisabled === 1
          ? `Lote ${batch.batch_id || batch.name} enviado a Cuarentena.`
          : `Lote ${batch.batch_id || batch.name} liberado de Cuarentena y reactivado.`
      );
      await qc.invalidateQueries({ queryKey: ['inventory', 'current-stock'] });
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo cambiar el estado de cuarentena.');
    } finally {
      setTogglingBatch(null);
    }
  };

  const handleExecuteStockAction = async () => {
    if (!actionBin) return;
    const qty = Number(actionQty);
    if (!Number.isFinite(qty) || qty <= 0) {
      toast.error('Ingresa una cantidad válida mayor a 0.');
      return;
    }
    if (qty > actionBin.actual_qty) {
      toast.error(
        `La cantidad (${qty}) supera el stock disponible (${actionBin.actual_qty} ${actionBin.stock_uom}).`
      );
      return;
    }
    if (actionTab === 'TRANSFER' && (!targetWarehouse || targetWarehouse === actionBin.warehouse)) {
      toast.error('Selecciona una bodega de destino diferente a la bodega actual.');
      return;
    }

    const selectedBatchObj = actionBatch
      ? fefoByItem.get(actionBin.item_code)?.allBatches.find((b) => b.name === actionBatch)
      : undefined;
    const wasDisabled = Boolean(selectedBatchObj?.disabled);

    setSubmittingAction(true);
    try {
      // Si el lote está en cuarentena (disabled=1) y se va a dar de baja o trasladar,
      // ERPNext requiere habilitarlo brevemente para procesar el Stock Entry y luego restaurar su estado.
      if (selectedBatchObj && wasDisabled) {
        await purchaseManagementService.updateBatch(selectedBatchObj.name, { disabled: 0 });
      }

      const today = new Date().toISOString().split('T')[0];
      const isIssue = actionTab === 'ISSUE';
      const detailText = isIssue
        ? `BAJA / MERMA: ${actionReason}${actionNote.trim() ? ` — ${actionNote.trim()}` : ''}`
        : `TRASLADO: ${actionBin.warehouse} → ${targetWarehouse}${actionNote.trim() ? ` — ${actionNote.trim()}` : ''}`;

      const createRes = await inventoryManagementService.createStockEntry({
        stock_entry_type: isIssue ? 'Material Issue' : 'Material Transfer',
        purpose: isIssue ? 'Material Issue' : 'Material Transfer',
        posting_date: today,
        company: "Mani's Castle",
        items: [
          {
            item_code: actionBin.item_code,
            qty,
            uom: actionBin.stock_uom || 'Kg',
            s_warehouse: actionBin.warehouse,
            t_warehouse: isIssue ? undefined : targetWarehouse,
            batch_no: actionBatch || undefined,
            description: detailText
          }
        ]
      });

      const seName = (createRes as any)?.data?.name;
      if (seName) {
        await inventoryManagementService.submitStockEntry(seName);
      }

      if (selectedBatchObj && wasDisabled) {
        await purchaseManagementService.updateBatch(selectedBatchObj.name, { disabled: 1 }).catch(() => null);
      }

      toast.success(
        isIssue
          ? `Baja registrada (${seName || 'OK'}): se retiraron ${qty} ${actionBin.stock_uom} de ${actionBin.item_code}.`
          : `Traslado confirmado (${seName || 'OK'}): ${qty} ${actionBin.stock_uom} enviados a ${targetWarehouse}.`
      );
      setActionBin(null);
      await qc.invalidateQueries({ queryKey: ['inventory'] });
    } catch (err: any) {
      if (selectedBatchObj && wasDisabled) {
        await purchaseManagementService.updateBatch(selectedBatchObj.name, { disabled: 1 }).catch(() => null);
      }
      toast.error(err?.message || 'No se pudo procesar el movimiento en el sistema.');
    } finally {
      setSubmittingAction(false);
    }
  };

  if (isLoading) return <TableSkeleton />;
  if (error) {
    return (
      <div className='rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-700'>
        Error cargando stock: {String(error)}
      </div>
    );
  }

  if (!rows.length) {
    return (
      <div className='rounded-xl border border-emerald-950/10 bg-white p-8 text-center text-sm text-muted-foreground shadow-xs dark:bg-card'>
        No hay stock disponible con los filtros actuales.
      </div>
    );
  }

  const activeModalBatches = actionBin ? fefoByItem.get(actionBin.item_code)?.allBatches || [] : [];

  return (
    <div className='space-y-4'>
      {/* 4 KPIs ejecutivos de Stock, Rotación FEFO y Cuarentena */}
      <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
        <button
          type='button'
          onClick={() => setRotationFilter('ALL')}
          className={`flex min-h-[76px] flex-col justify-center rounded-xl border bg-white px-4 py-3 text-left shadow-xs transition dark:bg-card ${
            rotationFilter === 'ALL'
              ? 'border-emerald-600 ring-1 ring-emerald-600/20'
              : 'border-emerald-950/10 hover:border-emerald-400'
          }`}
        >
          <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
            Registros en Stock
          </p>
          <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-foreground'>
            {rotationCounts.all}
          </p>
        </button>

        <button
          type='button'
          onClick={() =>
            setRotationFilter((cur) => (cur === 'EXPIRING_SOON' ? 'ALL' : 'EXPIRING_SOON'))
          }
          className={`flex min-h-[76px] flex-col justify-center rounded-xl border bg-white px-4 py-3 text-left shadow-xs transition dark:bg-card ${
            rotationFilter === 'EXPIRING_SOON'
              ? 'border-amber-600 ring-1 ring-amber-600/25'
              : 'border-amber-200/80 hover:border-amber-400'
          }`}
        >
          <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-amber-800'>
            Por Vencer (≤30d · Rotar)
          </p>
          <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-amber-700'>
            {rotationCounts.expiringSoon}
          </p>
        </button>

        <button
          type='button'
          onClick={() => setRotationFilter((cur) => (cur === 'EXPIRED' ? 'ALL' : 'EXPIRED'))}
          className={`flex min-h-[76px] flex-col justify-center rounded-xl border bg-white px-4 py-3 text-left shadow-xs transition dark:bg-card ${
            rotationFilter === 'EXPIRED'
              ? 'border-rose-600 ring-1 ring-rose-600/25'
              : 'border-rose-200/80 hover:border-rose-400'
          }`}
        >
          <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-rose-800'>
            Lotes Vencidos
          </p>
          <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-rose-700'>
            {rotationCounts.expired}
          </p>
        </button>

        <button
          type='button'
          onClick={() => setRotationFilter((cur) => (cur === 'QUARANTINE' ? 'ALL' : 'QUARANTINE'))}
          className={`flex min-h-[76px] flex-col justify-center rounded-xl border bg-white px-4 py-3 text-left shadow-xs transition dark:bg-card ${
            rotationFilter === 'QUARANTINE'
              ? 'border-purple-600 ring-1 ring-purple-600/25'
              : 'border-purple-200/80 hover:border-purple-400'
          }`}
        >
          <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-purple-800'>
            En Cuarentena
          </p>
          <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-purple-700'>
            {rotationCounts.quarantine}
          </p>
        </button>
      </div>

      {/* Filtros rápidos de Rotación FEFO y Cuarentena */}
      <div className='flex flex-wrap items-center gap-2 rounded-xl border border-emerald-950/10 bg-white p-2 shadow-xs dark:bg-card print:hidden'>
        <Button
          type='button'
          size='sm'
          variant={rotationFilter === 'ALL' ? 'default' : 'ghost'}
          onClick={() => setRotationFilter('ALL')}
          className={
            rotationFilter === 'ALL'
              ? 'h-8 bg-emerald-700 text-xs font-semibold text-white hover:bg-emerald-800'
              : 'h-8 text-xs text-slate-700 hover:bg-emerald-50'
          }
        >
          Todos ({rotationCounts.all})
        </Button>
        <Button
          type='button'
          size='sm'
          variant={rotationFilter === 'EXPIRING_SOON' ? 'default' : 'ghost'}
          onClick={() => setRotationFilter('EXPIRING_SOON')}
          className={
            rotationFilter === 'EXPIRING_SOON'
              ? 'h-8 gap-1.5 bg-amber-600 text-xs font-semibold text-white hover:bg-amber-700'
              : 'h-8 gap-1.5 text-xs text-amber-800 hover:bg-amber-50'
          }
        >
          <AlertTriangle className='h-3.5 w-3.5' />
          Por Vencer ≤30d ({rotationCounts.expiringSoon})
        </Button>
        <Button
          type='button'
          size='sm'
          variant={rotationFilter === 'EXPIRED' ? 'default' : 'ghost'}
          onClick={() => setRotationFilter('EXPIRED')}
          className={
            rotationFilter === 'EXPIRED'
              ? 'h-8 gap-1.5 bg-rose-600 text-xs font-semibold text-white hover:bg-rose-700'
              : 'h-8 gap-1.5 text-xs text-rose-700 hover:bg-rose-50'
          }
        >
          <XCircle className='h-3.5 w-3.5' />
          Vencidos ({rotationCounts.expired})
        </Button>
        <Button
          type='button'
          size='sm'
          variant={rotationFilter === 'QUARANTINE' ? 'default' : 'ghost'}
          onClick={() => setRotationFilter('QUARANTINE')}
          className={
            rotationFilter === 'QUARANTINE'
              ? 'h-8 gap-1.5 bg-purple-700 text-xs font-semibold text-white hover:bg-purple-800'
              : 'h-8 gap-1.5 text-xs text-purple-800 hover:bg-purple-50'
          }
        >
          <ShieldAlert className='h-3.5 w-3.5' />
          En Cuarentena ({rotationCounts.quarantine})
        </Button>

        <span className='mx-1 hidden h-5 w-px bg-slate-200 sm:inline-block' />

        {([
          { id: 'ALL', label: 'Todos los orígenes' },
          { id: 'DIRECTO', label: 'Directo · Ya Procesado' },
          { id: 'PROCESO', label: 'Para Proceso (MP)' },
          { id: 'FABRICADO', label: 'Fabricado (PT)' },
        ] as const).map((opt) => (
          <Button
            key={opt.id}
            type='button'
            size='sm'
            variant={flowFilter === opt.id ? 'default' : 'outline'}
            onClick={() => {
              setFlowFilter(opt.id);
              setCurrentPage(1);
            }}
            className={
              flowFilter === opt.id
                ? 'h-8 bg-slate-800 text-xs font-semibold text-white hover:bg-slate-900'
                : 'h-8 border-slate-200 bg-white text-xs text-slate-700 hover:bg-slate-50'
            }
          >
            {opt.label}
          </Button>
        ))}
      </div>

      <div className='overflow-hidden rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
        <Table>
          <TableHeader className='bg-slate-50/80 dark:bg-muted/40'>
            <TableRow>
              <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                Producto
              </TableHead>
              <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                Bodega
              </TableHead>
              <TableHead className='min-w-[175px] text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                Rotación FEFO / Cuarentena
              </TableHead>
              <TableHead className='text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                Stock Actual
              </TableHead>
              <TableHead className='text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                Por Recibir
              </TableHead>
              <TableHead className='text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                Proyectado
              </TableHead>
              <TableHead className='text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500'>
                Valor COP
              </TableHead>
              <TableHead className='text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500 print:hidden'>
                Acciones
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedRows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className='py-8 text-center text-sm text-muted-foreground'>
                  No hay productos en stock con este filtro de vencimiento o cuarentena.
                </TableCell>
              </TableRow>
            ) : (
              paginatedRows.map((bin) => {
                const fefo = fefoByItem.get(bin.item_code);
                const isExpired = fefo?.status === 'EXPIRED';
                const isExpiringSoon = fefo?.status === 'EXPIRING_SOON';
                const hasQuarantine = Boolean(fefo && fefo.quarantineCount > 0);

                return (
                  <TableRow
                    key={bin.name}
                    className={
                      isExpired
                        ? 'bg-rose-50/40 hover:bg-rose-50/70'
                        : isExpiringSoon
                          ? 'bg-amber-50/35 hover:bg-amber-50/65'
                          : 'hover:bg-emerald-50/30'
                    }
                  >
                    <TableCell className='align-top'>
                      {(() => {
                        const meta = itemMetaMap.get(bin.item_code);
                        const flow = classifyStockFlow(bin, meta, fefo);
                        const displayName =
                          meta?.item_name && meta.item_name !== bin.item_code
                            ? meta.item_name
                            : bin.item_code;
                        return (
                          <div className='space-y-1'>
                            <div className='text-xs font-semibold text-foreground leading-snug'>
                              {displayName}
                            </div>
                            <div className='flex flex-wrap items-center gap-1.5'>
                              <span className='font-mono text-[10.5px] text-muted-foreground'>
                                {bin.item_code}
                              </span>
                              <Badge
                                variant='outline'
                                title={flow.hint}
                                className={`px-1.5 py-0 text-[10px] font-medium ${flow.badgeClass}`}
                              >
                                {flow.label}
                              </Badge>
                            </div>
                            <div className='text-[11px] text-muted-foreground'>
                              Costo unit.: ${fmt(bin.valuation_rate, 2)}
                              {meta?.item_group ? ` · ${meta.item_group}` : ''}
                            </div>
                          </div>
                        );
                      })()}
                    </TableCell>

                    <TableCell className='align-top text-xs text-muted-foreground'>
                      {bin.warehouse}
                    </TableCell>

                    <TableCell className='align-top'>
                      <div className='flex flex-col gap-1'>
                        {isExpired && fefo?.urgentBatch && (
                          <div className='flex flex-wrap items-center gap-1'>
                            <Badge
                              variant='outline'
                              className='border-rose-300 bg-rose-100 text-[10px] font-semibold text-rose-800'
                            >
                              <XCircle className='mr-1 h-3 w-3' />
                              Vencido ({Math.abs(fefo.daysLeft ?? 0)}d)
                            </Badge>
                            <span className='font-mono text-[10px] text-rose-700'>
                              {fefo.urgentBatch.batch_id || fefo.urgentBatch.name}
                            </span>
                          </div>
                        )}

                        {!isExpired && isExpiringSoon && fefo?.urgentBatch && (
                          <div className='flex flex-wrap items-center gap-1'>
                            <Badge
                              variant='outline'
                              className='border-amber-300 bg-amber-100 text-[10px] font-semibold text-amber-900'
                            >
                              <AlertTriangle className='mr-1 h-3 w-3' />
                              Rotar · vence en {fefo.daysLeft}d
                            </Badge>
                            <span className='font-mono text-[10px] text-amber-800'>
                              {fefo.urgentBatch.batch_id || fefo.urgentBatch.name}
                            </span>
                          </div>
                        )}

                        {!isExpired && !isExpiringSoon && fefo?.status === 'VALID' && (
                          <Badge
                            variant='outline'
                            className='w-fit border-emerald-200 bg-emerald-50 text-[10px] font-medium text-emerald-800'
                          >
                            <CheckCircle2 className='mr-1 h-3 w-3' />
                            {fefo.daysLeft !== null ? `Vigente (${fefo.daysLeft}d)` : 'Vigente'}
                          </Badge>
                        )}

                        {(!fefo || fefo.status === 'NO_BATCH') && !hasQuarantine && (
                          <span className='text-[11px] text-muted-foreground'>Sin lote con fecha</span>
                        )}

                        {hasQuarantine && fefo && (
                          <Badge
                            variant='outline'
                            className='w-fit border-purple-300 bg-purple-100 text-[10px] font-semibold text-purple-900'
                            title={fefo.quarantineBatches
                              .map((b) => b.batch_id || b.name)
                              .join(', ')}
                          >
                            <ShieldAlert className='mr-1 h-3 w-3' />
                            Cuarentena ({fefo.quarantineCount}{' '}
                            {fefo.quarantineCount === 1 ? 'lote' : 'lotes'})
                          </Badge>
                        )}
                      </div>
                    </TableCell>

                    <TableCell className='whitespace-nowrap align-top text-right tabular-nums'>
                      <div className='font-bold text-emerald-700'>
                        {fmt(bin.actual_qty)}{' '}
                        <span className='text-[11px] font-medium text-muted-foreground'>
                          {bin.stock_uom}
                        </span>
                      </div>
                      {bin.reserved_qty > 0 && (
                        <div className='text-[10px] text-orange-600'>
                          Res.: {fmt(bin.reserved_qty)}
                        </div>
                      )}
                    </TableCell>

                    <TableCell className='whitespace-nowrap align-top text-right tabular-nums text-amber-600'>
                      {fmt(bin.ordered_qty)}
                    </TableCell>

                    <TableCell className='whitespace-nowrap align-top text-right font-medium tabular-nums text-blue-600'>
                      {fmt(bin.projected_qty)}
                    </TableCell>

                    <TableCell className='whitespace-nowrap align-top text-right font-mono text-xs font-semibold tabular-nums'>
                      ${fmt(bin.stock_value, 0)}
                    </TableCell>

                    <TableCell className='whitespace-nowrap align-top text-right print:hidden'>
                      <div className='inline-flex items-center justify-end gap-1'>
                        <Button
                          size='sm'
                          variant='outline'
                          className='h-7 px-2.5 text-xs'
                          onClick={() => handleView(bin.item_code, bin.warehouse)}
                        >
                          <Eye className='mr-1 h-3.5 w-3.5' />
                          Ver
                        </Button>
                        <Button
                          size='sm'
                          variant='outline'
                          onClick={() =>
                            openManageModal(
                              bin,
                              isExpired ? 'ISSUE' : hasQuarantine ? 'QUARANTINE' : 'TRANSFER'
                            )
                          }
                          title='Dar de baja por vencimiento/merma, trasladar de bodega o gestionar cuarentena'
                          className={
                            isExpired
                              ? 'h-7 border-rose-300 bg-rose-50 px-2.5 text-xs font-semibold text-rose-800 hover:bg-rose-100'
                              : hasQuarantine
                                ? 'h-7 border-purple-300 bg-purple-50 px-2.5 text-xs font-semibold text-purple-800 hover:bg-purple-100'
                                : 'h-7 border-emerald-300 bg-emerald-50/70 px-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100'
                          }
                        >
                          <ArrowRightLeft className='mr-1 h-3.5 w-3.5' />
                          Mover / Baja
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
          <TableFooter className='border-t bg-slate-50/80 dark:bg-muted/30'>
            <TableRow>
              <TableCell className='text-xs font-semibold' colSpan={3}>
                Total mostrado: {filteredRows.length} registros
              </TableCell>
              <TableCell className='text-right font-bold tabular-nums text-emerald-700'>
                {fmt(filteredRows.reduce((s, r) => s + r.actual_qty, 0))}
              </TableCell>
              <TableCell colSpan={2} />
              <TableCell className='text-right font-mono text-xs font-bold tabular-nums'>
                ${fmt(filteredRows.reduce((s, r) => s + r.stock_value, 0), 0)}
              </TableCell>
              <TableCell className='print:hidden' />
            </TableRow>
          </TableFooter>
        </Table>
      </div>

      <TablePagination
        page={safePage}
        totalPages={totalPages}
        totalItems={filteredRows.length}
        pageSize={PAGE_SIZE}
        currentCount={paginatedRows.length}
        onPageChange={setCurrentPage}
        itemLabel='registros'
      />

      {/* Modal Gestionar Stock: Dar de Baja / Trasladar / Control de Cuarentena */}
      <Dialog open={Boolean(actionBin)} onOpenChange={(open) => !open && setActionBin(null)}>
        <DialogContent className='max-h-[85dvh] overflow-y-auto sm:max-w-lg'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-base font-bold'>
              <ArrowRightLeft className='h-4 w-4 text-emerald-700' />
              Gestionar Stock: {actionBin?.item_code}
            </DialogTitle>
            <DialogDescription className='text-xs'>
              Bodega actual: <strong>{actionBin?.warehouse}</strong> · Disponible:{' '}
              <strong>
                {fmt(actionBin?.actual_qty ?? 0)} {actionBin?.stock_uom}
              </strong>
            </DialogDescription>
          </DialogHeader>

          {/* 3 pestañas de acción */}
          <div className='grid grid-cols-1 gap-1.5 rounded-lg bg-slate-100 p-1 sm:grid-cols-3'>
            <button
              type='button'
              onClick={() => setActionTab('ISSUE')}
              className={`flex items-center justify-center gap-1 rounded-md px-2 py-1.5 text-xs font-semibold transition ${
                actionTab === 'ISSUE'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              <Trash2 className='h-3.5 w-3.5' />
              Dar de Baja
            </button>
            <button
              type='button'
              onClick={() => setActionTab('TRANSFER')}
              className={`flex items-center justify-center gap-1 rounded-md px-2 py-1.5 text-xs font-semibold transition ${
                actionTab === 'TRANSFER'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              <ArrowRightLeft className='h-3.5 w-3.5' />
              Trasladar
            </button>
            <button
              type='button'
              onClick={() => setActionTab('QUARANTINE')}
              className={`flex items-center justify-center gap-1 rounded-md px-2 py-1.5 text-xs font-semibold transition ${
                actionTab === 'QUARANTINE'
                  ? 'bg-purple-700 text-white shadow-xs'
                  : 'text-slate-700 hover:bg-white'
              }`}
            >
              <ShieldAlert className='h-3.5 w-3.5' />
              Cuarentena ({activeModalBatches.length})
            </button>
          </div>

          {actionTab === 'ISSUE' && (
            <div className='space-y-3 pt-1'>
              <div className='rounded-lg border border-rose-200 bg-rose-50/70 p-2.5 text-xs text-rose-900'>
                Registra una <strong>Salida de Inventario (Material Issue)</strong> oficial en el sistema
                para retirar producto vencido, dañado o merma. Queda trazado en el Kardex.
              </div>

              <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
                <div className='space-y-1'>
                  <Label className='text-xs font-semibold'>
                    Cantidad a retirar ({actionBin?.stock_uom})
                  </Label>
                  <Input
                    type='number'
                    min={0.01}
                    max={actionBin?.actual_qty}
                    step='any'
                    value={actionQty}
                    onChange={(e) => setActionQty(e.target.value)}
                    className='h-9 bg-white text-xs'
                  />
                </div>

                <div className='space-y-1'>
                  <Label className='text-xs font-semibold'>Lote (si aplica)</Label>
                  <select
                    value={actionBatch}
                    onChange={(e) => setActionBatch(e.target.value)}
                    className='h-9 w-full rounded-md border border-input bg-white px-2.5 text-xs'
                  >
                    <option value=''>Sin lote específico</option>
                    {activeModalBatches.map((b) => (
                      <option key={b.name} value={b.name}>
                        {b.batch_id || b.name}
                        {b.disabled ? ' [CUARENTENA]' : ''}
                        {b.expiry_date ? ` · Vence ${b.expiry_date}` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className='space-y-1'>
                <Label className='text-xs font-semibold'>Motivo de la baja</Label>
                <select
                  value={actionReason}
                  onChange={(e) => setActionReason(e.target.value)}
                  className='h-9 w-full rounded-md border border-input bg-white px-2.5 text-xs'
                >
                  {WRITE_OFF_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div className='space-y-1'>
                <Label className='text-xs font-semibold'>Observación adicional (opcional)</Label>
                <Input
                  value={actionNote}
                  onChange={(e) => setActionNote(e.target.value)}
                  placeholder='Ej: Retiro por control de calidad o vencimiento...'
                  className='h-9 bg-white text-xs'
                />
              </div>
            </div>
          )}

          {actionTab === 'TRANSFER' && (
            <div className='space-y-3 pt-1'>
              <div className='rounded-lg border border-emerald-200 bg-emerald-50/70 p-2.5 text-xs text-emerald-900'>
                Traslada stock desde <strong>{actionBin?.warehouse}</strong> hacia otra bodega
                manteniendo su lote y registro en el Kardex.
              </div>

              <div className='space-y-1'>
                <Label className='text-xs font-semibold'>Bodega de destino</Label>
                <select
                  value={targetWarehouse}
                  onChange={(e) => setTargetWarehouse(e.target.value)}
                  className='h-9 w-full rounded-md border border-input bg-white px-2.5 text-xs'
                >
                  <option value=''>Seleccionar bodega destino...</option>
                  {warehouses
                    .filter((w) => w.name !== actionBin?.warehouse)
                    .map((w) => (
                      <option key={w.name} value={w.name}>
                        {w.warehouse_name || w.name}
                      </option>
                    ))}
                </select>
              </div>

              <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
                <div className='space-y-1'>
                  <Label className='text-xs font-semibold'>
                    Cantidad a trasladar ({actionBin?.stock_uom})
                  </Label>
                  <Input
                    type='number'
                    min={0.01}
                    max={actionBin?.actual_qty}
                    step='any'
                    value={actionQty}
                    onChange={(e) => setActionQty(e.target.value)}
                    className='h-9 bg-white text-xs'
                  />
                </div>

                <div className='space-y-1'>
                  <Label className='text-xs font-semibold'>Lote (si aplica)</Label>
                  <select
                    value={actionBatch}
                    onChange={(e) => setActionBatch(e.target.value)}
                    className='h-9 w-full rounded-md border border-input bg-white px-2.5 text-xs'
                  >
                    <option value=''>Sin lote específico</option>
                    {activeModalBatches.map((b) => (
                      <option key={b.name} value={b.name}>
                        {b.batch_id || b.name}
                        {b.disabled ? ' [CUARENTENA]' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className='space-y-1'>
                <Label className='text-xs font-semibold'>Nota del traslado (opcional)</Label>
                <Input
                  value={actionNote}
                  onChange={(e) => setActionNote(e.target.value)}
                  placeholder='Ej: Rotación hacia planta o punto de venta...'
                  className='h-9 bg-white text-xs'
                />
              </div>
            </div>
          )}

          {actionTab === 'QUARANTINE' && (
            <div className='space-y-2.5 pt-1'>
              {activeModalBatches.length === 0 ? (
                <div className='rounded-lg border border-slate-200 bg-slate-50 p-4 text-center text-xs text-muted-foreground'>
                  Este producto no tiene lotes registrados todavía.
                </div>
              ) : (
                activeModalBatches.map((b) => {
                  const d = getDaysUntil(b.expiry_date);
                  const isDisabled = Boolean(b.disabled);
                  return (
                    <div
                      key={b.name}
                      className='flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white p-2.5'
                    >
                      <div className='min-w-0'>
                        <div className='font-mono text-xs font-semibold text-foreground'>
                          {b.batch_id || b.name}
                        </div>
                        <div className='mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground'>
                          <span>Cant.: {fmt(b.batch_qty ?? 0)}</span>
                          <span>·</span>
                          <span>
                            {b.expiry_date
                              ? d !== null && d <= 0
                                ? `Vencido (${Math.abs(d)}d)`
                                : `Vence ${b.expiry_date}`
                              : 'Sin fecha'}
                          </span>
                        </div>
                      </div>

                      <Button
                        type='button'
                        size='sm'
                        variant='outline'
                        disabled={togglingBatch === b.name}
                        onClick={() => handleToggleQuarantine(b)}
                        className={
                          isDisabled
                            ? 'h-7 gap-1 border-emerald-300 bg-emerald-50 px-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100'
                            : 'h-7 gap-1 border-purple-300 bg-purple-50 px-2.5 text-xs font-semibold text-purple-800 hover:bg-purple-100'
                        }
                      >
                        {isDisabled ? (
                          <>
                            <ShieldCheck className='h-3.5 w-3.5' />
                            Liberar
                          </>
                        ) : (
                          <>
                            <ShieldAlert className='h-3.5 w-3.5' />
                            Enviar a Cuarentena
                          </>
                        )}
                      </Button>
                    </div>
                  );
                })
              )}
            </div>
          )}

          <DialogFooter className='gap-2 pt-2'>
            <Button
              type='button'
              variant='outline'
              size='sm'
              onClick={() => setActionBin(null)}
              disabled={submittingAction}
            >
              Cerrar
            </Button>
            {actionTab !== 'QUARANTINE' && (
              <Button
                type='button'
                size='sm'
                disabled={submittingAction}
                onClick={handleExecuteStockAction}
                className={
                  actionTab === 'ISSUE'
                    ? 'gap-1.5 bg-rose-600 text-white hover:bg-rose-700'
                    : 'gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800'
                }
              >
                {submittingAction && <Loader2 className='h-3.5 w-3.5 animate-spin' />}
                {actionTab === 'ISSUE' ? 'Confirmar Baja / Salida' : 'Confirmar Traslado'}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function TableSkeleton() {
  return (
    <div className='overflow-hidden rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
      <Table>
        <TableHeader className='bg-slate-50/80'>
          <TableRow>
            {[...Array(8)].map((_, i) => (
              <TableHead key={i}>
                <Skeleton className='h-4 w-full' />
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {[...Array(6)].map((_, i) => (
            <TableRow key={i}>
              {[...Array(8)].map((_, j) => (
                <TableCell key={j}>
                  <Skeleton className='h-4 w-full' />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
