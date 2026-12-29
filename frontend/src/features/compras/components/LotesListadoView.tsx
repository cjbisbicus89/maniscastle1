'use client';

import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { FilterToggleButton } from '@/components/ui/filter-toggle-button';
import { TablePagination } from '@/components/ui/table-pagination';
import { Input } from '@/components/ui/input';
import {
  IconAlertTriangle,
  IconBan,
  IconBuildingFactory,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconDownload,
  IconEdit,
  IconEye,
  IconFileSpreadsheet,
  IconKey,
  IconPackage,
  IconPlus,
  IconPower,
  IconRefresh,
  IconSearch,
  IconShieldCheck,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import Link from 'next/link';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { FormattedTableCell } from '@/components/ui/formatted-table-cell';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import { Batch } from '@/features/compras/types/purchase.types';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';
import PageContainer from '@/components/layout/page-container';
import { QrScannerDialogButton } from '@/features/inventario/components/QrProductLabel';
import { exportCorporateWorkbook } from '@/lib/export-excel';
import CorporatePdfReport from '@/components/print/CorporatePdfReport';
import PrintWithSignaturesButton, { usePrintSignatures } from '@/components/print/PrintWithSignaturesButton';
import { getBatchDestination } from '@/features/compras/utils/batch-destination';

type FefoStatus = 'EXPIRED' | 'EXPIRING_SOON' | 'VALID' | 'NO_DATE';
type PerishabilityLevel = 'HIGH' | 'MEDIUM' | 'LOW';
type BatchSortMode =
  | 'FEFO_URGENT'
  | 'OLDEST_FIRST'
  | 'NEWEST_FIRST'
  | 'MOST_PERISHABLE'
  | 'MOST_DURABLE';

function getPerishabilityInfo(
  batch: Batch,
  isEnglish: boolean,
): {
  level: PerishabilityLevel;
  shelfLifeDays: number;
  label: string;
  hint: string;
  badgeClass: string;
} {
  let shelfLifeDays: number | null = null;

  if (batch.manufacturing_date && batch.expiry_date) {
    const mfg = new Date(`${batch.manufacturing_date.slice(0, 10)}T00:00:00`);
    const exp = new Date(`${batch.expiry_date.slice(0, 10)}T00:00:00`);
    if (!Number.isNaN(mfg.getTime()) && !Number.isNaN(exp.getTime())) {
      shelfLifeDays = Math.max(1, Math.ceil((exp.getTime() - mfg.getTime()) / 86400000));
    }
  } else if (batch.expiry_date) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const exp = new Date(`${batch.expiry_date.slice(0, 10)}T00:00:00`);
    if (!Number.isNaN(exp.getTime())) {
      shelfLifeDays = Math.max(0, Math.ceil((exp.getTime() - today.getTime()) / 86400000));
    }
  }

  if (shelfLifeDays === null) {
    const text = `${batch.item_name || ''} ${batch.item || ''}`.toLowerCase();
    if (/platano|plátano|papa|banan|frito|fresc|crema|leche|queso/.test(text)) {
      shelfLifeDays = 45;
    } else if (/empaque|bolsa|caja|tarro|etiqueta|sal|azucar|azúcar|miel/.test(text)) {
      shelfLifeDays = 365;
    } else {
      shelfLifeDays = 150;
    }
  }

  if (shelfLifeDays <= 60) {
    return {
      level: 'HIGH',
      shelfLifeDays,
      label: isEnglish ? 'Perishes Fast' : 'Se daña rápido',
      hint: isEnglish ? `~${shelfLifeDays}d shelf life` : `Vida útil ~${shelfLifeDays}d`,
      badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
    };
  }
  if (shelfLifeDays <= 180) {
    return {
      level: 'MEDIUM',
      shelfLifeDays,
      label: isEnglish ? 'Medium Life' : 'Duración media',
      hint: isEnglish ? `~${shelfLifeDays}d shelf life` : `Vida útil ~${shelfLifeDays}d`,
      badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    };
  }
  return {
    level: 'LOW',
    shelfLifeDays,
    label: isEnglish ? 'Long Lasting' : 'Perdura más',
    hint: isEnglish ? `~${shelfLifeDays}d shelf life` : `Vida útil ~${shelfLifeDays}d`,
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  };
}

function isLeadershipRole(role?: { code: string; name: string } | null): boolean {
  if (!role) return false;
  const code = (role.code || '').toUpperCase();
  const name = (role.name || '').toLowerCase();
  return (
    code === 'ADMIN' ||
    code === 'COMPRAS' ||
    code === 'PRODUCCION' ||
    code.includes('SUPERVISOR') ||
    code.includes('JEFE') ||
    name.includes('administrador') ||
    name.includes('jefe') ||
    name.includes('supervisor')
  );
}

function getFefoInfo(expiryDate?: string): {
  status: FefoStatus;
  label: string;
  badgeClass: string;
} {
  if (!expiryDate) {
    return {
      status: 'NO_DATE',
      label: 'Sin vencimiento',
      badgeClass: 'bg-slate-100 text-slate-600 border-slate-300',
    };
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(`${expiryDate.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(exp.getTime())) {
    return {
      status: 'NO_DATE',
      label: 'Fecha inválida',
      badgeClass: 'bg-slate-100 text-slate-600 border-slate-300',
    };
  }
  const diffDays = Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) {
    return {
      status: 'EXPIRED',
      label: `Vencido (${Math.abs(diffDays)}d)`,
      badgeClass: 'bg-red-100 text-red-800 border-red-300',
    };
  }
  if (diffDays === 0) {
    return {
      status: 'EXPIRED',
      label: 'Vence hoy',
      badgeClass: 'bg-red-100 text-red-800 border-red-300',
    };
  }
  if (diffDays <= 30) {
    return {
      status: 'EXPIRING_SOON',
      label: `Vence en ${diffDays}d`,
      badgeClass: 'bg-amber-100 text-amber-900 border-amber-300',
    };
  }
  return {
    status: 'VALID',
    label: 'Vigente',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  };
}

export function LotesListadoView({
  defaultDestino = 'PROCESO',
}: {
  defaultDestino?: 'PROCESO' | 'DIRECTO' | 'ALL';
}) {
  const { t, i18n } = useTranslation(['purchases', 'common']);
  const isEnglish = (i18n.language || 'es').toLowerCase().startsWith('en');
  const { activeRole, getPermissionForPath } = useDynamicMenu();

  const routePerm = getPermissionForPath(
    defaultDestino === 'DIRECTO'
      ? '/dashboard/compras/lotes-directos'
      : '/dashboard/compras/lotes/listado',
  );
  const hasLeadership = isLeadershipRole(activeRole);
  const canCreate = Boolean(routePerm?.canCreate);
  const canEdit = Boolean(routePerm?.canEdit);
  const canDelete = Boolean(hasLeadership && routePerm?.canDelete);

  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(10);
  const [total, setTotal] = useState(0);

  // Filtros y ordenamiento operativo FEFO / Antigüedad / Perecibilidad / Destino
  const [destinoFilter, setDestinoFilter] = useState<'ALL' | 'PROCESO' | 'DIRECTO'>(defaultDestino);
  const [searchQuery, setSearchQuery] = useState('');
  const [fefoFilter, setFefoFilter] = useState<string>('ALL');
  const [availabilityFilter, setAvailabilityFilter] = useState<string>('ALL');
  const [perishabilityFilter, setPerishabilityFilter] = useState<string>('ALL');
  const [sortMode, setSortMode] = useState<BatchSortMode>('FEFO_URGENT');
  const [showFilters, setShowFilters] = useState(false);
  const pdfSignatureLabels = useMemo<[string, string, string]>(
    () => ['Responsable de Lotes', 'Control de Calidad', 'Vo. Bo. Gerencia'],
    [],
  );
  const { slots: pdfSignatureSlots, setSlots: setPdfSignatureSlots } = usePrintSignatures(
    'LOTES-CONTROL-FEFO',
    pdfSignatureLabels,
  );

  // Toggle Activo / Cuarentena
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Modal Eliminar Lote con doble confirmación
  const [deleteTarget, setDeleteTarget] = useState<Batch | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteModalError, setDeleteModalError] = useState<string | null>(null);

  const loadBatches = async () => {
    try {
      setLoading(true);
      setError(null);
      // Cargamos hasta 200 lotes para que el orden FEFO, Antigüedad y Perecibilidad sea real en todo el inventario
      const response = await purchaseManagementService.getBatches({
        page: 1,
        page_size: 200,
        order_by: 'creation',
        order: 'desc',
      });

      if (response.success && response.data) {
        const list = response.data.data || [];
        setBatches(list);
        setTotal(list.length);
      } else if (Array.isArray(response)) {
        setBatches(response);
        setTotal(response.length);
      } else if (response.data && Array.isArray(response.data)) {
        setBatches(response.data);
        setTotal(response.data.length);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common:error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBatches();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const destinoCounts = useMemo(() => {
    let proceso = 0;
    let directo = 0;
    for (const b of batches) {
      if (getBatchDestination(b) === 'DIRECTO') directo++;
      else proceso++;
    }
    return { proceso, directo, all: batches.length };
  }, [batches]);

  const filteredBatches = useMemo(() => {
    const filtered = batches.filter((batch) => {
      const isDisabled = Boolean(batch.disabled);
      const fefo = getFefoInfo(batch.expiry_date);
      const perish = getPerishabilityInfo(batch, isEnglish);
      const dest = getBatchDestination(batch);

      if (destinoFilter !== 'ALL' && dest !== destinoFilter) {
        return false;
      }
      if (fefoFilter !== 'ALL' && fefo.status !== fefoFilter) {
        return false;
      }
      if (perishabilityFilter !== 'ALL' && perish.level !== perishabilityFilter) {
        return false;
      }
      if (availabilityFilter === 'ACTIVE' && isDisabled) return false;
      if (availabilityFilter === 'DISABLED' && !isDisabled) return false;
      if (availabilityFilter === 'IN_STOCK' && Number(batch.batch_qty || 0) <= 0) return false;

      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        batch.name?.toLowerCase().includes(q) ||
        batch.batch_id?.toLowerCase().includes(q) ||
        batch.item?.toLowerCase().includes(q) ||
        batch.item_name?.toLowerCase().includes(q) ||
        batch.supplier?.toLowerCase().includes(q)
      );
    });

    const getDateTs = (dateStr?: string, fallback?: string): number => {
      const raw = dateStr || fallback;
      if (!raw) return Number.MAX_SAFE_INTEGER;
      const ts = new Date(raw).getTime();
      return Number.isNaN(ts) ? Number.MAX_SAFE_INTEGER : ts;
    };

    return [...filtered].sort((a, b) => {
      if (sortMode === 'FEFO_URGENT') {
        const expA = getDateTs(a.expiry_date);
        const expB = getDateTs(b.expiry_date);
        if (expA !== expB) return expA - expB;
        return Number(b.batch_qty || 0) - Number(a.batch_qty || 0);
      }
      if (sortMode === 'OLDEST_FIRST') {
        const tsA = getDateTs(a.manufacturing_date, a.creation);
        const tsB = getDateTs(b.manufacturing_date, b.creation);
        return tsA - tsB;
      }
      if (sortMode === 'NEWEST_FIRST') {
        const tsA = getDateTs(a.manufacturing_date, a.creation);
        const tsB = getDateTs(b.manufacturing_date, b.creation);
        const normA = tsA === Number.MAX_SAFE_INTEGER ? 0 : tsA;
        const normB = tsB === Number.MAX_SAFE_INTEGER ? 0 : tsB;
        return normB - normA;
      }
      if (sortMode === 'MOST_PERISHABLE') {
        const pA = getPerishabilityInfo(a, isEnglish).shelfLifeDays;
        const pB = getPerishabilityInfo(b, isEnglish).shelfLifeDays;
        return pA - pB;
      }
      if (sortMode === 'MOST_DURABLE') {
        const pA = getPerishabilityInfo(a, isEnglish).shelfLifeDays;
        const pB = getPerishabilityInfo(b, isEnglish).shelfLifeDays;
        return pB - pA;
      }
      return 0;
    });
  }, [batches, destinoFilter, searchQuery, fefoFilter, availabilityFilter, perishabilityFilter, sortMode, isEnglish]);

  const kpiStats = useMemo(() => {
    const scoped =
      destinoFilter === 'ALL'
        ? batches
        : batches.filter((b) => getBatchDestination(b) === destinoFilter);
    let expiringSoonWithStock = 0;
    let fastPerish = 0;
    let longLasting = 0;
    for (const b of scoped) {
      const fefo = getFefoInfo(b.expiry_date);
      const perish = getPerishabilityInfo(b, isEnglish);
      if ((fefo.status === 'EXPIRING_SOON' || fefo.status === 'EXPIRED') && Number(b.batch_qty || 0) > 0 && !b.disabled) {
        expiringSoonWithStock++;
      }
      if (perish.level === 'HIGH') fastPerish++;
      if (perish.level === 'LOW') longLasting++;
    }
    return {
      total: scoped.length,
      expiringSoonWithStock,
      fastPerish,
      longLasting,
    };
  }, [batches, destinoFilter, isEnglish]);

  const totalPages = Math.max(1, Math.ceil(filteredBatches.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedBatches = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredBatches.slice(start, start + pageSize);
  }, [filteredBatches, safePage, pageSize]);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > totalPages) return;
    setCurrentPage(newPage);
  };

  const handleToggleDisabled = async (batch: Batch) => {
    const currentlyDisabled = Boolean(batch.disabled);
    const nextDisabled = currentlyDisabled ? 0 : 1;
    setTogglingId(batch.name);
    setError(null);
    setSuccessMsg(null);
    try {
      await purchaseManagementService.updateBatch(batch.name, { disabled: nextDisabled });
      setSuccessMsg(
        nextDisabled === 1
          ? `Lote ${batch.name} puesto en Cuarentena / Inactivo.`
          : `Lote ${batch.name} reactivado y disponible para consumo.`
      );
      await loadBatches();
    } catch (err: any) {
      setError(err?.message || 'No se pudo cambiar el estado del lote.');
    } finally {
      setTogglingId(null);
    }
  };

  const openDeleteModal = (batch: Batch) => {
    setDeleteTarget(batch);
    setDeleteConfirmId('');
    setDeleteModalError(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    if (deleteConfirmId.trim() !== deleteTarget.name) return;

    setDeleting(true);
    setDeleteModalError(null);
    setSuccessMsg(null);
    try {
      await purchaseManagementService.deleteBatch(deleteTarget.name);
      setSuccessMsg(`Lote ${deleteTarget.name} eliminado correctamente.`);
      setDeleteTarget(null);
      await loadBatches();
    } catch (err: any) {
      setDeleteModalError(
        err?.message ||
          'No se puede eliminar este lote porque tiene movimientos o existencias vinculadas en el sistema. Usa la opción Cuarentena / Desactivar en su lugar.'
      );
    } finally {
      setDeleting(false);
    }
  };

  const handleExportExcel = async () => {
    const stamp = new Date().toISOString().slice(0, 10);
    const isDirecto = destinoFilter === 'DIRECTO';
    await exportCorporateWorkbook({
      filename: `${isDirecto ? 'lotes-comerciales' : 'lotes-para-proceso-mp'}-${stamp}.xlsx`,
      issuedBy: activeRole?.name || 'Compras / Inventario',
      sheets: [
        {
          sheetName: isDirecto ? 'Lotes Comerciales' : 'Lotes Para Proceso',
          title: isDirecto
            ? 'Listado de Lotes Comerciales (Ingreso Directo)'
            : 'Listado de Lotes para Proceso (Empaque y Sellos)',
          subtitle: 'Control FEFO, durabilidad y cuarentena',
          columns: [
            { header: 'ID Lote', key: 'id', format: 'text', minWidth: 24 },
            { header: 'Destino', key: 'destino', format: 'center', minWidth: 22 },
            { header: 'Código', key: 'item', format: 'text', minWidth: 16 },
            { header: 'Producto', key: 'item_name', format: 'text', minWidth: 28 },
            { header: 'Cantidad', key: 'qty', format: 'number', minWidth: 14, sum: true },
            { header: 'Fabricación', key: 'mfg', format: 'date', minWidth: 14 },
            { header: 'Vencimiento', key: 'exp', format: 'date', minWidth: 14 },
            { header: 'Durabilidad', key: 'durability', format: 'center', minWidth: 16 },
            { header: 'Estado', key: 'status', format: 'center', minWidth: 14 },
          ],
          rows: filteredBatches.map((b) => ({
            id: b.batch_id || b.name,
            destino:
              getBatchDestination(b) === 'DIRECTO'
                ? 'Lote Comercial (Directo)'
                : 'Para Proceso / Empaque',
            item: b.item || '',
            item_name: b.item_name || b.item || '',
            qty: Number(b.batch_qty ?? 0),
            mfg: b.manufacturing_date || '—',
            exp: b.expiry_date || 'Sin vencimiento',
            durability: getPerishabilityInfo(b, isEnglish).label,
            status: b.disabled ? 'Cuarentena' : 'Activo',
          })),
          totalLabel: 'TOTAL UNIDADES EN LOTES',
        },
      ],
    });
  };

  return (
    <PageContainer scrollable>
      <div className='w-full min-w-0 space-y-4 print:hidden'>
        {/* Cabecera ejecutiva */}
        <div className='flex flex-col justify-between gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card lg:flex-row lg:items-center'>
          <div className='min-w-0'>
            <div className='flex w-full flex-wrap items-center gap-2 lg:w-auto'>
              <span
                className={
                  destinoFilter === 'DIRECTO'
                    ? 'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700 ring-1 ring-blue-200/70'
                    : 'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'
                }
              >
                {destinoFilter === 'DIRECTO' ? (
                  <IconPackage className='h-4 w-4' />
                ) : (
                  <IconBuildingFactory className='h-4 w-4' />
                )}
              </span>
              <div className='min-w-0'>
                <h1 className='text-lg font-bold tracking-tight text-foreground sm:text-xl'>
                  {destinoFilter === 'DIRECTO'
                    ? 'Lotes Directos a Inventario (Reventa)'
                    : destinoFilter === 'PROCESO'
                      ? 'Lotes para Proceso (Empaque y Sellos)'
                      : t('batch.list_title')}
                </h1>
              </div>
            </div>
          </div>

          <div className='flex w-full shrink-0 flex-wrap items-center gap-2 lg:w-auto'>
            <QrScannerDialogButton onStockUpdated={() => loadBatches()} />
            <PrintWithSignaturesButton
              documentCode='LOTES-CONTROL-FEFO'
              signatureLabels={pdfSignatureLabels}
              slots={pdfSignatureSlots}
              onChangeSlots={setPdfSignatureSlots}
              buttonLabel='Exportar PDF'
              className='h-9 gap-1.5 border-emerald-700/30 bg-white text-xs font-semibold text-emerald-800 hover:bg-emerald-50 print:hidden'
            />
            <Button
              onClick={handleExportExcel}
              variant='outline'
              size='sm'
              className='h-9 gap-1.5 border-emerald-700/30 bg-emerald-50/60 font-semibold text-emerald-800 hover:bg-emerald-100'
            >
              <IconFileSpreadsheet className='h-4 w-4' />
              {isEnglish ? 'Export Excel' : 'Exportar Excel'}
            </Button>
            <Button
              onClick={() => loadBatches()}
              variant='outline'
              size='sm'
              className='h-9 gap-1.5'
            >
              <IconRefresh className='h-4 w-4' />
              {t('common:refresh')}
            </Button>
            {canCreate && (
              <Link
                href={
                  destinoFilter === 'DIRECTO'
                    ? '/dashboard/compras/lotes/nuevo?destino=DIRECTO'
                    : '/dashboard/compras/lotes/nuevo?destino=PROCESO'
                }
              >
                <Button
                  size='sm'
                  className={
                    destinoFilter === 'DIRECTO'
                      ? 'h-9 gap-1.5 bg-blue-700 text-white hover:bg-blue-800'
                      : 'h-9 gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800'
                  }
                >
                  <IconPlus className='h-4 w-4' />
                  {destinoFilter === 'DIRECTO' ? 'Nuevo Lote Directo' : 'Nuevo Lote para Proceso'}
                </Button>
              </Link>
            )}
          </div>
        </div>

        {/* Selector de tipo de Lote: Proceso vs Directo a Inventario */}
        <div className='flex flex-wrap items-center gap-2 rounded-xl border border-emerald-950/10 bg-white p-2 shadow-xs dark:bg-card'>
          <Button
            type='button'
            size='sm'
            variant={destinoFilter === 'PROCESO' ? 'default' : 'ghost'}
            onClick={() => {
              setDestinoFilter('PROCESO');
              setCurrentPage(1);
            }}
            className={
              destinoFilter === 'PROCESO'
                ? 'h-8 gap-1.5 bg-emerald-700 text-xs font-semibold text-white hover:bg-emerald-800'
                : 'h-8 gap-1.5 text-xs text-slate-700 hover:bg-emerald-50'
            }
          >
            <IconBuildingFactory className='h-3.5 w-3.5' />
            Para Proceso / Empaque ({destinoCounts.proceso})
          </Button>
          <Button
            type='button'
            size='sm'
            variant={destinoFilter === 'DIRECTO' ? 'default' : 'ghost'}
            onClick={() => {
              setDestinoFilter('DIRECTO');
              setCurrentPage(1);
            }}
            className={
              destinoFilter === 'DIRECTO'
                ? 'h-8 gap-1.5 bg-blue-700 text-xs font-semibold text-white hover:bg-blue-800'
                : 'h-8 gap-1.5 text-xs text-slate-700 hover:bg-blue-50'
            }
          >
            <IconPackage className='h-3.5 w-3.5' />
            Directo a Inventario / Reventa ({destinoCounts.directo})
          </Button>
          <Button
            type='button'
            size='sm'
            variant={destinoFilter === 'ALL' ? 'default' : 'ghost'}
            onClick={() => {
              setDestinoFilter('ALL');
              setCurrentPage(1);
            }}
            className={
              destinoFilter === 'ALL'
                ? 'h-8 gap-1.5 bg-slate-800 text-xs font-semibold text-white hover:bg-slate-900'
                : 'h-8 gap-1.5 text-xs text-slate-600 hover:bg-slate-100'
            }
          >
            Todos ({destinoCounts.all})
          </Button>
        </div>

        {/* Franja de 4 KPIs operativos de Lotes y Perecibilidad */}
        <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
              {isEnglish ? 'Total Batches' : 'Total Lotes'}
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-foreground'>{kpiStats.total}</p>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-amber-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-amber-800/80'>
              {isEnglish ? 'FEFO Priority (≤30d + Stock)' : 'Prioridad FEFO (≤30d con Stock)'}
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-amber-700'>{kpiStats.expiringSoonWithStock}</p>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-rose-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-rose-800/80'>
              {isEnglish ? 'Perishes Fast (≤60d)' : 'Se Dañan Más Rápido (≤60d)'}
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-rose-700'>{kpiStats.fastPerish}</p>
          </div>
          <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
            <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-emerald-800/80'>
              {isEnglish ? 'Long Lasting (>180d)' : 'Perduran Más (>180d)'}
            </p>
            <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-emerald-700'>{kpiStats.longLasting}</p>
          </div>
        </div>

      {/* Barra blanca de búsqueda y filtros desplegables */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setCurrentPage(1);
          loadBatches();
        }}
        className='flex flex-col gap-2.5 rounded-xl border border-emerald-950/10 bg-white p-3 shadow-xs dark:bg-card'
      >
        <div className='flex flex-wrap items-center justify-between gap-2'>
          <div className='flex w-full items-center gap-2 sm:w-auto sm:flex-1'>
            <div className='relative min-w-0 flex-1 sm:max-w-sm'>
              <IconSearch className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground' />
              <Input
                type='search'
                placeholder={
                  isEnglish
                    ? 'Search batch, product or supplier...'
                    : 'Buscar por lote, producto o proveedor...'
                }
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                className='h-9 bg-white pl-9 pr-8 text-xs'
              />
              {searchQuery && (
                <button
                  type='button'
                  onClick={() => {
                    setSearchQuery('');
                    setCurrentPage(1);
                  }}
                  title='Limpiar búsqueda'
                  className='absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground'
                >
                  <IconX className='h-3.5 w-3.5' />
                </button>
              )}
            </div>
            <Button
              type='submit'
              size='sm'
              className='h-9 shrink-0 gap-1.5 bg-emerald-700 px-3.5 text-xs text-white hover:bg-emerald-800'
              disabled={loading}
            >
              <IconSearch className='h-3.5 w-3.5' />
              {isEnglish ? 'Search' : 'Buscar'}
            </Button>
          </div>

          <FilterToggleButton
            open={showFilters}
            onToggle={() => setShowFilters((v) => !v)}
            label={isEnglish ? 'Filters' : 'Filtros'}
            clearLabel={isEnglish ? 'Clear' : 'Limpiar'}
            hasSearch={Boolean(searchQuery.trim())}
            activeCount={
              (sortMode !== 'FEFO_URGENT' ? 1 : 0) +
              (perishabilityFilter !== 'ALL' ? 1 : 0) +
              (fefoFilter !== 'ALL' ? 1 : 0) +
              (availabilityFilter !== 'ALL' ? 1 : 0)
            }
            onClear={() => {
              setSearchQuery('');
              setSortMode('FEFO_URGENT');
              setPerishabilityFilter('ALL');
              setFefoFilter('ALL');
              setAvailabilityFilter('ALL');
              setCurrentPage(1);
            }}
          />
        </div>

        {showFilters && (
          <div className='grid grid-cols-1 gap-2.5 border-t border-emerald-950/10 pt-2.5 sm:grid-cols-2 lg:grid-cols-4'>
            <div className='flex flex-col gap-1'>
              <span className='text-[11px] font-medium text-muted-foreground'>
                {isEnglish ? 'Sort' : 'Ordenar'}
              </span>
              <select
                className='flex h-9 w-full rounded-md border border-input bg-white px-2.5 py-1 text-xs font-medium'
                value={sortMode}
                onChange={(e) => {
                  setSortMode(e.target.value as BatchSortMode);
                  setCurrentPage(1);
                }}
              >
                <option value='FEFO_URGENT'>
                  {isEnglish ? 'FEFO Priority (Expiring First)' : 'Prioridad FEFO (Próximos a vencer)'}
                </option>
                <option value='OLDEST_FIRST'>
                  {isEnglish ? 'Oldest to Newest (FIFO)' : 'Más antiguos a más recientes'}
                </option>
                <option value='NEWEST_FIRST'>
                  {isEnglish ? 'Newest to Oldest' : 'Más recientes a más antiguos'}
                </option>
                <option value='MOST_PERISHABLE'>
                  {isEnglish ? 'Most Perishable First' : 'Se dañan más rápido primero'}
                </option>
                <option value='MOST_DURABLE'>
                  {isEnglish ? 'Longest Lasting First' : 'Perduran más primero'}
                </option>
              </select>
            </div>

            <div className='flex flex-col gap-1'>
              <span className='text-[11px] font-medium text-muted-foreground'>
                {isEnglish ? 'Shelf Life' : 'Durabilidad'}
              </span>
              <select
                className='flex h-9 w-full rounded-md border border-input bg-white px-2.5 py-1 text-xs'
                value={perishabilityFilter}
                onChange={(e) => {
                  setPerishabilityFilter(e.target.value);
                  setCurrentPage(1);
                }}
              >
                <option value='ALL'>{isEnglish ? 'All' : 'Todas'}</option>
                <option value='HIGH'>{isEnglish ? 'Perishes Fast (≤60d)' : 'Se daña rápido (≤60d)'}</option>
                <option value='MEDIUM'>{isEnglish ? 'Medium (61-180d)' : 'Duración media (61-180d)'}</option>
                <option value='LOW'>{isEnglish ? 'Long Lasting (>180d)' : 'Perdura más (>180d)'}</option>
              </select>
            </div>

            <div className='flex flex-col gap-1'>
              <span className='text-[11px] font-medium text-muted-foreground'>FEFO</span>
              <select
                className='flex h-9 w-full rounded-md border border-input bg-white px-2.5 py-1 text-xs'
                value={fefoFilter}
                onChange={(e) => {
                  setFefoFilter(e.target.value);
                  setCurrentPage(1);
                }}
              >
                <option value='ALL'>{isEnglish ? 'All' : 'Todos'}</option>
                <option value='EXPIRED'>{isEnglish ? 'Expired' : 'Vencidos'}</option>
                <option value='EXPIRING_SOON'>{isEnglish ? 'Expiring (≤30d)' : 'Próximos (≤30d)'}</option>
                <option value='VALID'>{isEnglish ? 'Valid' : 'Vigentes'}</option>
                <option value='NO_DATE'>{isEnglish ? 'No Date' : 'Sin fecha'}</option>
              </select>
            </div>

            <div className='flex flex-col gap-1'>
              <span className='text-[11px] font-medium text-muted-foreground'>
                {isEnglish ? 'Status' : 'Estado'}
              </span>
              <select
                className='flex h-9 w-full rounded-md border border-input bg-white px-2.5 py-1 text-xs'
                value={availabilityFilter}
                onChange={(e) => {
                  setAvailabilityFilter(e.target.value);
                  setCurrentPage(1);
                }}
              >
                <option value='ALL'>{isEnglish ? 'All' : 'Todos'}</option>
                <option value='ACTIVE'>{isEnglish ? 'Active' : 'Activos'}</option>
                <option value='DISABLED'>{isEnglish ? 'Quarantine' : 'Cuarentena'}</option>
                <option value='IN_STOCK'>{isEnglish ? 'In Stock (>0)' : 'Con Stock (>0)'}</option>
              </select>
            </div>
          </div>
        )}
      </form>

      {successMsg && (
        <Alert className='border-emerald-300 bg-emerald-50 text-emerald-900'>
          <IconCheck className='h-4 w-4 text-emerald-600' />
          <AlertDescription className='flex items-center justify-between gap-2'>
            <span>{successMsg}</span>
            <button type='button' onClick={() => setSuccessMsg(null)}>
              <IconX className='h-4 w-4' />
            </button>
          </AlertDescription>
        </Alert>
      )}

      {error && (
        <Alert variant='destructive'>
          <AlertDescription className='flex items-center justify-between gap-2'>
            <span>{error}</span>
            <button type='button' onClick={() => setError(null)}>
              <IconX className='h-4 w-4' />
            </button>
          </AlertDescription>
        </Alert>
      )}

      {loading ? (
        <div className='py-8 text-center text-sm text-muted-foreground'>{t('common:loading')}</div>
      ) : (
        <>
          <div className='overflow-x-auto rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
            <Table>
              <TableHeader>
                <TableRow className='bg-slate-50/80'>
                  <TableHead className='w-[155px] text-[11px] font-semibold uppercase tracking-wider text-slate-500'>{t('batch.batch_id')}</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>{t('batch.item_name')}</TableHead>
                  <TableHead className='w-[80px] text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500'>{isEnglish ? 'Qty' : 'Cant.'}</TableHead>
                  <TableHead className='w-[110px] text-[11px] font-semibold uppercase tracking-wider text-slate-500'>{isEnglish ? 'Expiry' : 'Vencimiento'}</TableHead>
                  <TableHead className='w-[115px] text-[11px] font-semibold uppercase tracking-wider text-slate-500'>FEFO</TableHead>
                  <TableHead className='w-[125px] text-[11px] font-semibold uppercase tracking-wider text-slate-500'>{isEnglish ? 'Shelf Life' : 'Durabilidad'}</TableHead>
                  <TableHead className='w-[90px] text-[11px] font-semibold uppercase tracking-wider text-slate-500'>{isEnglish ? 'Status' : 'Estado'}</TableHead>
                  <TableHead className='text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500'>Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedBatches.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className='py-8 text-center text-sm text-muted-foreground'>
                      {isEnglish
                        ? 'No raw material batches match this filter.'
                        : 'No hay lotes de materia prima con ese filtro.'}
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedBatches.map((batch) => {
                    const isDisabled = Boolean(batch.disabled);
                    const fefo = getFefoInfo(batch.expiry_date);
                    const perish = getPerishabilityInfo(batch, isEnglish);

                    return (
                      <TableRow key={batch.name} className={isDisabled ? 'opacity-65' : ''}>
                        <TableCell className='font-mono text-xs font-semibold'>
                          <div className='truncate max-w-[155px]' title={batch.batch_id || batch.name}>
                            {batch.batch_id || batch.name}
                          </div>
                          <div className='mt-0.5 flex flex-wrap items-center gap-1'>
                            <span
                              className={
                                getBatchDestination(batch) === 'DIRECTO'
                                  ? 'inline-flex rounded bg-blue-50 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-blue-800 ring-1 ring-blue-200'
                                  : 'inline-flex rounded bg-emerald-50 px-1.5 py-0.5 font-sans text-[10px] font-semibold text-emerald-800 ring-1 ring-emerald-200'
                              }
                            >
                              {getBatchDestination(batch) === 'DIRECTO' ? 'Directo a Inv.' : 'Para Proceso'}
                            </span>
                            {batch.manufacturing_date && (
                              <span className='text-[10px] font-normal text-muted-foreground'>
                                {isEnglish ? 'Mfg:' : 'Fab:'} {batch.manufacturing_date}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className='text-xs font-semibold text-foreground'>
                            {batch.item_name || batch.item}
                          </div>
                          {batch.item && batch.item_name && (
                            <div className='font-mono text-[10px] text-muted-foreground'>
                              {batch.item}
                            </div>
                          )}
                        </TableCell>
                        <FormattedTableCell value={batch.batch_qty} decimals={2} />
                        <TableCell className='text-xs font-medium whitespace-nowrap'>
                          {batch.expiry_date || '—'}
                        </TableCell>
                        <TableCell className='whitespace-nowrap'>
                          <Badge variant='outline' className={`text-[11px] ${fefo.badgeClass}`}>
                            {fefo.label}
                          </Badge>
                        </TableCell>
                        <TableCell className='whitespace-nowrap'>
                          <Badge
                            variant='outline'
                            className={`text-[11px] ${perish.badgeClass}`}
                            title={perish.hint}
                          >
                            {perish.label}
                          </Badge>
                        </TableCell>
                        <TableCell className='whitespace-nowrap'>
                          {isDisabled ? (
                            <Badge
                              variant='outline'
                              className='border-amber-300 bg-amber-100 text-[11px] text-amber-900'
                            >
                              {isEnglish ? 'Quarantine' : 'Cuarentena'}
                            </Badge>
                          ) : (
                            <Badge
                              variant='outline'
                              className='border-emerald-300 bg-emerald-100 text-[11px] text-emerald-800'
                            >
                              {isEnglish ? 'Active' : 'Activo'}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className='text-right whitespace-nowrap'>
                          <div className='inline-flex items-center justify-end gap-1'>
                            <Link
                              href={`/dashboard/compras/lotes/detalle/${encodeURIComponent(batch.name)}`}
                            >
                              <Button variant='outline' size='sm' className='h-7 px-2 text-xs'>
                                <IconEye className='mr-1 h-3.5 w-3.5' />
                                {t('common:view')}
                              </Button>
                            </Link>

                            {canEdit && (
                              <>
                                <Link
                                  href={`/dashboard/compras/lotes/actualizar/${encodeURIComponent(batch.name)}`}
                                >
                                  <Button variant='outline' size='sm' className='h-7 px-2 text-xs'>
                                    <IconEdit className='mr-1 h-3.5 w-3.5' />
                                    {t('common:edit')}
                                  </Button>
                                </Link>
                                <Button
                                  variant='outline'
                                  size='sm'
                                  className={
                                    isDisabled
                                      ? 'h-7 border-emerald-300 px-2 text-xs text-emerald-700 hover:bg-emerald-50'
                                      : 'h-7 border-amber-300 px-2 text-xs text-amber-800 hover:bg-amber-50'
                                  }
                                  disabled={togglingId === batch.name}
                                  onClick={() => handleToggleDisabled(batch)}
                                  title={
                                    isDisabled
                                      ? 'Reactivar lote para uso'
                                      : 'Poner lote en cuarentena / inactivo'
                                  }
                                >
                                  {isDisabled ? (
                                    <>
                                      <IconPower className='mr-1 h-3.5 w-3.5' />
                                      {isEnglish ? 'Activate' : 'Activar'}
                                    </>
                                  ) : (
                                    <>
                                      <IconBan className='mr-1 h-3.5 w-3.5' />
                                      {isEnglish ? 'Quarantine' : 'Cuarentena'}
                                    </>
                                  )}
                                </Button>
                              </>
                            )}

                            {canDelete && (
                              <Button
                                variant='outline'
                                size='sm'
                                className='h-7 border-red-300 px-2 text-xs text-red-700 hover:bg-red-50'
                                onClick={() => openDeleteModal(batch)}
                                title='Eliminar lote sin movimientos vinculados (requiere confirmación)'
                              >
                                <IconTrash className='h-3.5 w-3.5' />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {filteredBatches.length > 0 && (
            <TablePagination
              page={safePage}
              totalPages={totalPages}
              totalItems={filteredBatches.length}
              pageSize={pageSize}
              onPageChange={handlePageChange}
              loading={loading}
              itemLabel={isEnglish ? 'batches' : 'lotes'}
            />
          )}
        </>
      )}

      {/* Modal Doble Confirmación para Eliminar Lote */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-red-700'>
              <IconAlertTriangle className='h-5 w-5' />
              Eliminar Lote de Materia Prima
            </DialogTitle>
            <DialogDescription>
              Solo es posible eliminar lotes que no tengan movimientos de inventario ni inspecciones
              vinculadas en el sistema. Si el lote ya tiene historial, utiliza{' '}
              <strong>Cuarentena</strong>.
            </DialogDescription>
          </DialogHeader>

          {deleteTarget && (
            <div className='space-y-3 py-1'>
              <div className='rounded-md border border-red-200 bg-red-50/70 p-2.5 text-xs text-red-900'>
                Para confirmar, escribe exactamente el ID del lote:{' '}
                <span className='select-all font-mono font-bold'>{deleteTarget.name}</span>
              </div>
              <Input
                placeholder={deleteTarget.name}
                value={deleteConfirmId}
                onChange={(e) => setDeleteConfirmId(e.target.value)}
                autoComplete='off'
              />
              {deleteModalError && (
                <Alert variant='destructive'>
                  <AlertDescription className='text-xs'>{deleteModalError}</AlertDescription>
                </Alert>
              )}
            </div>
          )}

          <DialogFooter className='gap-2 sm:gap-0'>
            <Button variant='outline' onClick={() => setDeleteTarget(null)} disabled={deleting}>
              Cancelar
            </Button>
            <Button
              variant='destructive'
              onClick={handleConfirmDelete}
              disabled={deleting || !deleteTarget || deleteConfirmId.trim() !== deleteTarget.name}
            >
              <IconTrash className='mr-1.5 h-4 w-4' />
              {deleting ? 'Eliminando...' : 'Confirmar Eliminación'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </div>
      <CorporatePdfReport
        title={destinoFilter === 'DIRECTO' ? 'Control Oficial de Lotes Comerciales (Tiempo Real)' : 'Control Oficial de Lotes para Proceso MP (Tiempo Real)'}
        subtitle='Trazabilidad FEFO, Durabilidad y Cuarentena'
        kpis={[
          { label: 'Total Lotes', value: filteredBatches.length },
          { label: 'Activos', value: filteredBatches.filter((b) => !b.disabled).length },
          { label: 'En Cuarentena', value: filteredBatches.filter((b) => b.disabled).length },
          { label: 'Unidades Totales', value: filteredBatches.reduce((a, b) => a + Number(b.batch_qty || 0), 0).toLocaleString('es-CO') },
        ]}
        columns={[
          { header: 'ID Lote', key: 'id' },
          { header: 'Código', key: 'item' },
          { header: 'Producto', key: 'itemName' },
          { header: 'Cantidad', key: 'qty', align: 'right' },
          { header: 'Fabricación', key: 'mfg', align: 'center' },
          { header: 'Vencimiento', key: 'exp', align: 'center' },
          { header: 'Estado', key: 'status', align: 'center' },
        ]}
        rows={filteredBatches.map((b) => ({
          id: b.batch_id || b.name,
          item: b.item || '—',
          itemName: b.item_name || b.item || '—',
          qty: Number(b.batch_qty || 0).toLocaleString('es-CO'),
          mfg: b.manufacturing_date || '—',
          exp: b.expiry_date || 'Sin vencimiento',
          status: b.disabled ? 'Cuarentena' : 'Activo',
        }))}
        totalsRow={{
          id: 'TOTAL UNIDADES',
          qty: filteredBatches.reduce((a, b) => a + Number(b.batch_qty || 0), 0).toLocaleString('es-CO'),
        }}
        signatureLabels={pdfSignatureLabels}
        signatureSlots={pdfSignatureSlots}
      />
    </PageContainer>
  );
}
