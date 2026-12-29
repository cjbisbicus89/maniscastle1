'use client';

import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { FilterToggleButton } from '@/components/ui/filter-toggle-button';
import { TablePagination } from '@/components/ui/table-pagination';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  IconAlertTriangle,
  IconBan,
  IconBox,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconClock,
  IconEdit,
  IconEye,
  IconFileSpreadsheet,
  IconPackageImport,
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
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import inventoryManagementService from '@/features/inventario/services/inventory-management.service';
import { Batch } from '@/features/inventario/types/inventory.types';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';
import { QrScannerDialogButton } from '@/features/inventario/components/QrProductLabel';
import { exportCorporateWorkbook } from '@/lib/export-excel';
import CorporatePdfReport from '@/components/print/CorporatePdfReport';
import PrintWithSignaturesButton, { usePrintSignatures } from '@/components/print/PrintWithSignaturesButton';

type FefoStatus = 'EXPIRED' | 'EXPIRING_SOON' | 'VALID' | 'NO_DATE';

function isLeadershipRole(role?: { code: string; name: string } | null): boolean {
  if (!role) return false;
  const code = (role.code || '').toUpperCase();
  const name = (role.name || '').toLowerCase();
  return (
    code === 'ADMIN' ||
    code === 'INVENTARIO' ||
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
  if (diffDays <= 0) {
    return {
      status: 'EXPIRED',
      label: diffDays === 0 ? 'Vence hoy' : `Vencido (${Math.abs(diffDays)}d)`,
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

export default function LotesPTListadoPage() {
  const qc = useQueryClient();
  const { t } = useTranslation(['inventory', 'common']);
  const { activeRole, getPermissionForPath } = useDynamicMenu();

  const routePerm = getPermissionForPath('/dashboard/inventario/lotes-pt/listado');
  const hasLeadership = isLeadershipRole(activeRole);
  const canCreate = Boolean(routePerm?.canCreate);
  const canEdit = Boolean(routePerm?.canEdit);
  const canDelete = Boolean(hasLeadership && routePerm?.canDelete);

  const [batches, setBatches] = useState<Batch[]>([]);
  const [warehouses, setWarehouses] = useState<Array<{ name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(15);
  const [total, setTotal] = useState(0);

  // Filtros
  const [searchQuery, setSearchQuery] = useState('');
  const [fefoFilter, setFefoFilter] = useState<string>('ALL');
  const [availabilityFilter, setAvailabilityFilter] = useState<string>('ALL');
  const [showFilters, setShowFilters] = useState(false);
  const pdfSignatureLabels = useMemo<[string, string, string]>(
    () => ['Responsable Producción', 'Control de Calidad PT', 'Vo. Bo. Gerencia'],
    [],
  );
  const { slots: pdfSignatureSlots, setSlots: setPdfSignatureSlots } = usePrintSignatures(
    'INVENTARIO-LOTES-PT',
    pdfSignatureLabels,
  );

  // Toggle Cuarentena / Activar
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Modal Ingresar Stock al Lote
  const [stockTarget, setStockTarget] = useState<Batch | null>(null);
  const [stockWarehouse, setStockWarehouse] = useState('');
  const [stockQty, setStockQty] = useState('');
  const [stockRate, setStockRate] = useState('');
  const [savingStock, setSavingStock] = useState(false);

  // Modal Eliminar
  const [deleteTarget, setDeleteTarget] = useState<Batch | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteModalError, setDeleteModalError] = useState<string | null>(null);

  const loadBatches = async (page: number = currentPage) => {
    try {
      setLoading(true);
      setError(null);
      const response = await inventoryManagementService.getBatches({
        page,
        page_size: pageSize,
        order_by: 'creation',
        order: 'desc',
      });

      const list: Batch[] = Array.isArray(response?.data)
        ? response.data
        : Array.isArray(response?.data?.data)
          ? response.data.data
          : [];
      const totalCount =
        typeof response?.data?.total === 'number'
          ? response.data.total
          : typeof response?.total === 'number'
            ? response.total
            : list.length;

      setBatches(list);
      setTotal(totalCount);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common:error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBatches(1);
    inventoryManagementService
      .getItemsMeta()
      .then((res) => {
        if (res.data?.warehouses) setWarehouses(res.data.warehouses);
      })
      .catch(() => null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const stats = useMemo(() => {
    let valid = 0;
    let alertFefo = 0;
    let quarantine = 0;
    for (const b of batches) {
      if (b.disabled) {
        quarantine += 1;
        continue;
      }
      const fefo = getFefoInfo(b.expiry_date);
      if (fefo.status === 'EXPIRED' || fefo.status === 'EXPIRING_SOON') alertFefo += 1;
      else valid += 1;
    }
    return { total: total || batches.length, valid, alertFefo, quarantine };
  }, [batches, total]);

  const filteredBatches = useMemo(() => {
    return batches.filter((batch) => {
      const isDisabled = Boolean(batch.disabled);
      const fefo = getFefoInfo(batch.expiry_date);
      if (fefoFilter !== 'ALL' && fefo.status !== fefoFilter) return false;
      if (availabilityFilter === 'ACTIVE' && isDisabled) return false;
      if (availabilityFilter === 'DISABLED' && !isDisabled) return false;

      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        batch.name?.toLowerCase().includes(q) ||
        batch.batch_id?.toLowerCase().includes(q) ||
        batch.item?.toLowerCase().includes(q) ||
        batch.item_name?.toLowerCase().includes(q)
      );
    });
  }, [batches, searchQuery, fefoFilter, availabilityFilter]);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1) return;
    const maxPage = Math.ceil(total / pageSize);
    if (newPage > maxPage && maxPage > 0) return;
    setCurrentPage(newPage);
    loadBatches(newPage);
  };

  const handleToggleDisabled = async (batch: Batch) => {
    const currentlyDisabled = Boolean(batch.disabled);
    const nextDisabled = currentlyDisabled ? 0 : 1;
    setTogglingId(batch.name);
    setError(null);
    setSuccessMsg(null);
    try {
      await inventoryManagementService.updateBatch(batch.name, { disabled: nextDisabled });
      const msg =
        nextDisabled === 1
          ? `Lote ${batch.name} puesto en Cuarentena / Inactivo.`
          : `Lote ${batch.name} reactivado y disponible para ventas y despacho.`;
      setSuccessMsg(msg);
      toast.success(msg);
      await loadBatches(currentPage);
    } catch (err: any) {
      const msg = err?.message || 'No se pudo actualizar el estado del lote.';
      setError(msg);
      toast.error(msg);
    } finally {
      setTogglingId(null);
    }
  };

  const openStockModal = (batch: Batch) => {
    setStockTarget(batch);
    setStockQty('');
    setStockRate('');
    setStockWarehouse(
      warehouses.find((w) => w.name.toLowerCase().includes('sucursal'))?.name ||
        warehouses[0]?.name ||
        ''
    );
  };

  const handleConfirmStockEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockTarget) return;
    const qty = Number(stockQty);
    if (!qty || qty <= 0) {
      toast.error('Ingresa una cantidad mayor a 0');
      return;
    }
    if (!stockWarehouse) {
      toast.error('Selecciona una bodega destino');
      return;
    }
    setSavingStock(true);
    try {
      await inventoryManagementService.adjustItemStock(stockTarget.item, {
        warehouse: stockWarehouse,
        qty,
        rate: stockRate ? Number(stockRate) : undefined,
        batch_no: stockTarget.name,
        remarks: `Ingreso al lote ${stockTarget.name}`,
      });
      const msg = `Ingreso confirmado: +${qty} ${stockTarget.stock_uom || ''} al lote ${stockTarget.name} en ${stockWarehouse}.`;
      toast.success(msg);
      setSuccessMsg(msg);
      setStockTarget(null);
      qc.invalidateQueries({ queryKey: ['inventory', 'current-stock'] });
      await loadBatches(currentPage);
    } catch (err: any) {
      toast.error(err?.message || 'Error al ingresar stock al lote');
    } finally {
      setSavingStock(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    if (deleteConfirmId.trim() !== deleteTarget.name) return;

    setDeleting(true);
    setDeleteModalError(null);
    setSuccessMsg(null);
    try {
      await inventoryManagementService.deleteBatch(deleteTarget.name);
      const msg = `Lote ${deleteTarget.name} eliminado correctamente.`;
      setSuccessMsg(msg);
      toast.success(msg);
      setDeleteTarget(null);
      await loadBatches(currentPage);
    } catch (err: any) {
      setDeleteModalError(
        err?.message ||
          'No se puede eliminar este lote porque tiene movimientos vinculados en el sistema. Usa Cuarentena para bloquearlo.'
      );
    } finally {
      setDeleting(false);
    }
  };

  const [exportingExcel, setExportingExcel] = useState(false);

  const handleExportExcel = async () => {
    if (filteredBatches.length === 0 || exportingExcel) return;
    setExportingExcel(true);
    try {
      const stamp = new Date().toISOString().slice(0, 10);
      await exportCorporateWorkbook({
        filename: `lotes-producto-terminado-${stamp}.xlsx`,
        issuedBy: activeRole?.name || 'Inventario / Producción',
        sheets: [
          {
            sheetName: 'Lotes Fabricados PT',
            title: 'Control de Lotes Fabricados (Producto Terminado)',
            subtitle: `Página ${currentPage} · ${filteredBatches.length} lotes visibles · Control FEFO y Cuarentena`,
            columns: [
              { header: 'Código Lote', key: 'code', format: 'text', minWidth: 24 },
              { header: 'Código Ítem', key: 'item', format: 'text', minWidth: 18 },
              { header: 'Producto', key: 'itemName', format: 'text', minWidth: 30 },
              { header: 'Fabricación', key: 'mfgDate', format: 'date', minWidth: 15 },
              { header: 'Vencimiento', key: 'expDate', format: 'date', minWidth: 15 },
              { header: 'Cantidad', key: 'qty', format: 'number', minWidth: 14, sum: true },
              { header: 'UOM', key: 'uom', format: 'center', minWidth: 10 },
              { header: 'Estado FEFO', key: 'fefo', format: 'center', minWidth: 18 },
              { header: 'Disponibilidad', key: 'avail', format: 'center', minWidth: 18 },
            ],
            rows: filteredBatches.map((batch) => {
              const fefo = getFefoInfo(batch.expiry_date);
              return {
                code: batch.batch_id || batch.name,
                item: batch.item || '',
                itemName: batch.item_name || batch.item || '',
                mfgDate: batch.manufacturing_date || '',
                expDate: batch.expiry_date || '',
                qty: Number(batch.batch_qty ?? 0),
                uom: batch.stock_uom || 'Und',
                fefo: fefo.label,
                avail: batch.disabled ? 'En Cuarentena' : 'Disponible',
              };
            }),
            totalLabel: 'TOTAL UNIDADES EN LOTES PT',
          },
        ],
      });
    } finally {
      setExportingExcel(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <>
    <div className='space-y-5 p-3 sm:p-4 lg:p-6 print:hidden'>
      {/* Cabecera ejecutiva blanca */}
      <div className='flex flex-col justify-between gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card lg:flex-row lg:items-center'>
        <div className='flex min-w-0 items-center gap-2.5'>
          <span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
            <IconBox className='h-4 w-4' />
          </span>
          <h1 className='text-base leading-tight font-bold tracking-tight text-foreground sm:text-lg lg:text-xl'>
            Lotes de Producto Terminado
          </h1>
        </div>

        <div className='flex w-full flex-wrap items-center gap-2 lg:w-auto'>
          <QrScannerDialogButton
            onStockUpdated={() => {
              qc.invalidateQueries({ queryKey: ['inventory', 'current-stock'] });
              loadBatches(currentPage);
            }}
          />
          <PrintWithSignaturesButton
              documentCode='INVENTARIO-LOTES-PT'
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
            disabled={loading || exportingExcel || filteredBatches.length === 0}
            className='h-9 gap-1.5 whitespace-nowrap border-emerald-700/30 bg-white px-3 text-xs font-medium text-emerald-800 hover:bg-emerald-50/70'
          >
            <IconFileSpreadsheet className='h-4 w-4' />
            {exportingExcel ? 'Generando...' : 'Exportar Excel'}
          </Button>
          <Button
            onClick={() => loadBatches(currentPage)}
            variant='outline'
            size='sm'
            disabled={loading}
            className='h-9 gap-1.5 whitespace-nowrap border-emerald-950/15 bg-white px-3 text-xs font-medium hover:bg-emerald-50/70'
          >
            <IconRefresh className='h-4 w-4' /> Actualizar
          </Button>
          {canCreate && (
            <Link href='/dashboard/inventario/lotes-pt/nuevo'>
              <Button size='sm' className='h-9 gap-1.5 whitespace-nowrap bg-emerald-700 px-3.5 text-xs font-semibold text-white shadow-xs hover:bg-emerald-800'>
                <IconPlus className='h-4 w-4' /> Nuevo Lote PT
              </Button>
            </Link>
          )}
        </div>
      </div>

            {/* KPIs FEFO compactos */}
      <div className='grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4'>
        <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card'>
          <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>Total Lotes</p>
          <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-foreground'>{stats.total}</p>
        </div>
        <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
          <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-emerald-700'>Vigentes</p>
          <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-emerald-700'>{stats.valid}</p>
        </div>
        <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-amber-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
          <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-amber-700'>Alerta FEFO (≤30d)</p>
          <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-amber-700'>{stats.alertFefo}</p>
        </div>
        <div className='flex min-h-[76px] flex-col justify-center rounded-xl border border-rose-200/80 bg-white px-4 py-3 shadow-xs dark:bg-card'>
          <p className='truncate text-[11px] font-semibold uppercase tracking-wide text-rose-700'>En Cuarentena</p>
          <p className='mt-1 truncate text-2xl font-bold leading-none tabular-nums text-rose-700'>{stats.quarantine}</p>
        </div>
      </div>

      {/* Búsqueda y filtros FEFO desplegables */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setCurrentPage(1);
        }}
        className='flex flex-col gap-2.5 rounded-xl border border-emerald-950/10 bg-white p-3 shadow-xs dark:bg-card'
      >
        <div className='flex flex-wrap items-center justify-between gap-2'>
          <div className='flex w-full items-center gap-2 sm:w-auto sm:flex-1'>
            <div className='relative min-w-0 flex-1 sm:max-w-sm'>
              <IconSearch className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground' />
              <Input
                placeholder='Buscar por lote o producto...'
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className='h-9 bg-white pl-9 pr-8 text-xs'
              />
              {searchQuery && (
                <button
                  type='button'
                  onClick={() => setSearchQuery('')}
                  aria-label='Limpiar búsqueda'
                  className='absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground'
                >
                  <IconX className='h-3.5 w-3.5' />
                </button>
              )}
            </div>
            <Button
              type='submit'
              size='sm'
              className='h-9 shrink-0 gap-1.5 bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-800'
            >
              <IconSearch className='h-3.5 w-3.5' />
              Buscar
            </Button>
          </div>

          <FilterToggleButton
            open={showFilters}
            onToggle={() => setShowFilters((v) => !v)}
            hasSearch={Boolean(searchQuery.trim())}
            activeCount={(fefoFilter !== 'ALL' ? 1 : 0) + (availabilityFilter !== 'ALL' ? 1 : 0)}
            onClear={() => {
              setFefoFilter('ALL');
              setAvailabilityFilter('ALL');
            }}
          />
        </div>

        {showFilters && (
          <div className='grid grid-cols-1 gap-2.5 border-t border-emerald-950/10 pt-2.5 sm:grid-cols-2 lg:max-w-xl'>
            <div className='flex flex-col gap-1'>
              <span className='text-[11px] font-medium text-muted-foreground'>FEFO</span>
              <Select value={fefoFilter} onValueChange={setFefoFilter}>
                <SelectTrigger className='h-9 w-full bg-white text-xs'>
                  <SelectValue placeholder='FEFO' />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='ALL'>Todos</SelectItem>
                  <SelectItem value='EXPIRED'>Vencidos</SelectItem>
                  <SelectItem value='EXPIRING_SOON'>Próximos (≤30 días)</SelectItem>
                  <SelectItem value='VALID'>Vigentes</SelectItem>
                  <SelectItem value='NO_DATE'>Sin fecha</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className='flex flex-col gap-1'>
              <span className='text-[11px] font-medium text-muted-foreground'>Estado</span>
              <Select value={availabilityFilter} onValueChange={setAvailabilityFilter}>
                <SelectTrigger className='h-9 w-full bg-white text-xs'>
                  <SelectValue placeholder='Estado' />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='ALL'>Todos</SelectItem>
                  <SelectItem value='ACTIVE'>Activos</SelectItem>
                  <SelectItem value='DISABLED'>Cuarentena / Inactivos</SelectItem>
                </SelectContent>
              </Select>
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
        <div className='rounded-lg border py-12 text-center text-sm text-muted-foreground'>
          Cargando lotes desde el sistema...
        </div>
      ) : (
        <>
          <div className='overflow-x-auto rounded-lg border bg-card shadow-xs'>
            <Table>
              <TableHeader className='bg-muted/40'>
                <TableRow>
                  <TableHead className='w-[170px] text-xs uppercase'>ID Lote</TableHead>
                  <TableHead className='text-xs uppercase'>Producto</TableHead>
                  <TableHead className='text-right text-xs uppercase'>Stock Lote</TableHead>
                  <TableHead className='text-xs uppercase'>Fabricación</TableHead>
                  <TableHead className='text-xs uppercase'>Vencimiento</TableHead>
                  <TableHead className='text-xs uppercase'>FEFO</TableHead>
                  <TableHead className='text-xs uppercase'>Estado</TableHead>
                  <TableHead className='text-right text-xs uppercase'>Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredBatches.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className='h-32 text-center'>
                      <div className='flex flex-col items-center justify-center gap-2 text-sm text-muted-foreground'>
                        <IconBox className='h-8 w-8 opacity-40' />
                        <p>
                          {batches.length === 0
                            ? 'Aún no hay lotes registrados en el sistema.'
                            : 'No hay lotes que coincidan con los filtros seleccionados.'}
                        </p>
                        {batches.length === 0 && canCreate && (
                          <Link href='/dashboard/inventario/lotes-pt/nuevo'>
                            <Button size='sm' className='mt-1 bg-emerald-600 hover:bg-emerald-700'>
                              <IconPlus className='mr-1.5 h-4 w-4' /> Crear Primer Lote PT
                            </Button>
                          </Link>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredBatches.map((batch) => {
                    const isDisabled = Boolean(batch.disabled);
                    const fefo = getFefoInfo(batch.expiry_date);
                    const qty = Number(batch.batch_qty || 0);

                    return (
                      <TableRow key={batch.name} className={isDisabled ? 'opacity-65' : ''}>
                        <TableCell className='font-mono text-xs font-semibold'>
                          <Link
                            href={`/dashboard/inventario/lotes-pt/detalle/${encodeURIComponent(batch.name)}`}
                            className='text-blue-700 hover:underline'
                          >
                            {batch.name}
                          </Link>
                        </TableCell>
                        <TableCell>
                          <div className='font-medium'>{batch.item_name || batch.item}</div>
                          {batch.item && batch.item_name && (
                            <div className='font-mono text-[11px] text-muted-foreground'>
                              {batch.item}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className='text-right font-mono text-sm font-semibold'>
                          <span className={qty > 0 ? 'text-emerald-700' : 'text-muted-foreground'}>
                            {qty.toLocaleString('es-CO')} {batch.stock_uom || ''}
                          </span>
                        </TableCell>
                        <TableCell className='text-xs'>{batch.manufacturing_date || '-'}</TableCell>
                        <TableCell className='text-xs'>{batch.expiry_date || '-'}</TableCell>
                        <TableCell>
                          <Badge variant='outline' className={fefo.badgeClass}>
                            {fefo.label}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {isDisabled ? (
                            <Badge
                              variant='outline'
                              className='border-amber-300 bg-amber-100 text-amber-900'
                            >
                              Cuarentena
                            </Badge>
                          ) : (
                            <Badge
                              variant='outline'
                              className='border-emerald-300 bg-emerald-100 text-emerald-800'
                            >
                              Activo
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className='text-right whitespace-nowrap'>
                          <div className='inline-flex flex-nowrap items-center justify-end gap-1 whitespace-nowrap'>
                            {canCreate && !isDisabled && (
                              <Button
                                variant='outline'
                                size='sm'
                                className='h-8 px-2 text-xs text-emerald-700 hover:bg-emerald-50'
                                onClick={() => openStockModal(batch)}
                                title='Ingresar stock a este lote'
                              >
                                <IconPackageImport className='mr-1 h-3.5 w-3.5' />
                                + Stock
                              </Button>
                            )}
                            <Link
                              href={`/dashboard/inventario/lotes-pt/detalle/${encodeURIComponent(batch.name)}`}
                            >
                              <Button variant='outline' size='sm' className='h-8 px-2.5 text-xs'>
                                <IconEye className='mr-1 h-3.5 w-3.5' />
                                Ver
                              </Button>
                            </Link>

                            {canEdit && (
                              <>
                                <Link
                                  href={`/dashboard/inventario/lotes-pt/actualizar/${encodeURIComponent(batch.name)}`}
                                >
                                  <Button variant='outline' size='sm' className='h-8 px-2.5 text-xs'>
                                    <IconEdit className='mr-1 h-3.5 w-3.5' />
                                    Editar
                                  </Button>
                                </Link>
                                <Button
                                  variant='outline'
                                  size='sm'
                                  className='h-8 px-2.5 text-xs'
                                  disabled={togglingId === batch.name}
                                  onClick={() => handleToggleDisabled(batch)}
                                >
                                  {isDisabled ? (
                                    <>
                                      <IconPower className='mr-1 h-3.5 w-3.5 text-emerald-600' />
                                      Activar
                                    </>
                                  ) : (
                                    <>
                                      <IconBan className='mr-1 h-3.5 w-3.5 text-amber-600' />
                                      Cuarentena
                                    </>
                                  )}
                                </Button>
                              </>
                            )}

                            {canDelete && (
                              <Button
                                variant='destructive'
                                size='sm'
                                className='h-8 px-2 text-xs'
                                onClick={() => {
                                  setDeleteTarget(batch);
                                  setDeleteConfirmId('');
                                  setDeleteModalError(null);
                                }}
                                title='Eliminar lote sin movimientos'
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

          {total > pageSize && (
            <TablePagination
              page={currentPage}
              totalPages={totalPages}
              totalItems={total}
              pageSize={pageSize}
              onPageChange={handlePageChange}
              loading={loading}
            />
          )}
        </>
      )}

      {/* Modal Ingresar Stock al Lote */}
      <Dialog open={Boolean(stockTarget)} onOpenChange={(o) => !o && setStockTarget(null)}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle>Ingresar Stock al Lote</DialogTitle>
            <DialogDescription>
              Lote <strong className='font-mono'>{stockTarget?.name}</strong> ·{' '}
              {stockTarget?.item_name || stockTarget?.item}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleConfirmStockEntry} className='space-y-4'>
            <div className='space-y-1.5'>
              <Label>Bodega Destino *</Label>
              <Select value={stockWarehouse} onValueChange={setStockWarehouse}>
                <SelectTrigger>
                  <SelectValue placeholder='Seleccionar bodega' />
                </SelectTrigger>
                <SelectContent>
                  {warehouses.map((w) => (
                    <SelectItem key={w.name} value={w.name}>
                      {w.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className='grid grid-cols-2 gap-3'>
              <div className='space-y-1.5'>
                <Label>Cantidad ({stockTarget?.stock_uom || 'UOM'}) *</Label>
                <Input
                  type='number'
                  min='0.01'
                  step='0.01'
                  value={stockQty}
                  onChange={(e) => setStockQty(e.target.value)}
                  placeholder='Ej. 25'
                  required
                />
              </div>
              <div className='space-y-1.5'>
                <Label>Costo Unitario (COP)</Label>
                <Input
                  type='number'
                  min='0'
                  step='0.01'
                  value={stockRate}
                  onChange={(e) => setStockRate(e.target.value)}
                  placeholder='Opcional'
                />
              </div>
            </div>
            <DialogFooter>
              <Button type='button' variant='outline' onClick={() => setStockTarget(null)}>
                Cancelar
              </Button>
              <Button
                type='submit'
                disabled={savingStock}
                className='bg-emerald-600 hover:bg-emerald-700'
              >
                {savingStock ? 'Confirmando...' : 'Confirmar Ingreso'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Eliminar Lote */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-red-700'>
              <IconAlertTriangle className='h-5 w-5' />
              Eliminar Lote de Inventario
            </DialogTitle>
            <DialogDescription>
              Solo es posible eliminar lotes sin movimientos vinculados en el sistema. Si ya tiene
              historial, utiliza <strong>Cuarentena</strong>.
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
      title='Control Oficial de Lotes Fabricados — Producto Terminado (Tiempo Real)'
      subtitle='Trazabilidad FEFO y Cuarentena'
      kpis={[
        { label: 'Total Lotes PT', value: stats.total },
        { label: 'Vigentes', value: stats.valid },
        { label: 'Alerta FEFO (≤30d)', value: stats.alertFefo },
        { label: 'En Cuarentena', value: stats.quarantine },
      ]}
      columns={[
        { header: 'Código Lote', key: 'code' },
        { header: 'Código Ítem', key: 'item' },
        { header: 'Producto', key: 'itemName' },
        { header: 'Fabricación', key: 'mfg', align: 'center' },
        { header: 'Vencimiento', key: 'exp', align: 'center' },
        { header: 'Cantidad', key: 'qty', align: 'right' },
        { header: 'Estado FEFO', key: 'fefo', align: 'center' },
        { header: 'Disponibilidad', key: 'avail', align: 'center' },
      ]}
      rows={filteredBatches.map((b) => ({
        code: b.batch_id || b.name,
        item: b.item || '—',
        itemName: b.item_name || b.item || '—',
        mfg: b.manufacturing_date || '—',
        exp: b.expiry_date || 'Sin vencimiento',
        qty: `${Number(b.batch_qty || 0).toLocaleString('es-CO')} ${b.stock_uom || 'Und'}`,
        fefo: getFefoInfo(b.expiry_date).label,
        avail: b.disabled ? 'En Cuarentena' : 'Disponible',
      }))}
      signatureLabels={pdfSignatureLabels}
      signatureSlots={pdfSignatureSlots}
    />
    </>
  );
}
