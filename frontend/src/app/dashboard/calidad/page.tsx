'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import PageContainer from '@/components/layout/page-container';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { FilterToggleButton } from '@/components/ui/filter-toggle-button';
import { TablePagination } from '@/components/ui/table-pagination';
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
import {
  IconBan,
  IconCheck,
  IconDownload,
  IconEdit,
  IconEye,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconShieldCheck,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import productionManagementService from '@/features/produccion/services/production-management.service';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';
import { downloadCsv } from '@/lib/export-csv';

interface UnifiedQualityInspection {
  name: string;
  inspection_type?: string;
  reference_type?: string;
  reference_name?: string;
  item_code?: string;
  item_name?: string;
  batch_no?: string;
  sample_size?: number;
  status?: string;
  docstatus?: number;
  report_date?: string;
  inspected_by?: string;
  creation?: string;
  origin: 'MP' | 'PT';
}

const CANCEL_PRESET_REASONS = [
  'Error en mediciones de humedad, gramaje o parámetros',
  'Muestra o lote asignado incorrectamente',
  'Inspección registrada por duplicado',
  'Re-inspección requerida por dirección de calidad',
  'Documento de referencia vinculado fue anulado',
  'Otro motivo',
];

function isLeadershipRole(role?: { code: string; name: string } | null): boolean {
  if (!role) return false;
  const code = (role.code || '').toUpperCase();
  const name = (role.name || '').toLowerCase();
  return (
    code === 'ADMIN' ||
    code === 'CALIDAD' ||
    code === 'COMPRAS' ||
    code === 'PRODUCCION' ||
    code.includes('SUPERVISOR') ||
    code.includes('JEFE') ||
    name.includes('administrador') ||
    name.includes('jefe') ||
    name.includes('supervisor')
  );
}

function getStatusBadgeClass(status?: string, docstatus?: number): string {
  if (docstatus === 2 || status === 'Cancelled') {
    return 'bg-red-100 text-red-800 border-red-300 hover:bg-red-100';
  }
  if (docstatus === 0 || status === 'Draft') {
    return 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-50';
  }
  if (status === 'Accepted') {
    return 'bg-emerald-100 text-emerald-800 border-emerald-300 hover:bg-emerald-100';
  }
  if (status === 'Rejected') {
    return 'bg-rose-100 text-rose-800 border-rose-300 hover:bg-rose-100';
  }
  return 'bg-muted text-foreground';
}

function formatStatusLabel(status?: string, docstatus?: number, isEnglish = false): string {
  if (docstatus === 2 || status === 'Cancelled') return isEnglish ? 'Cancelled' : 'Anulada';
  if (docstatus === 0 || status === 'Draft') return isEnglish ? 'Draft' : 'Borrador';
  if (status === 'Accepted') return isEnglish ? 'Accepted' : 'Aprobada';
  if (status === 'Rejected') return isEnglish ? 'Rejected' : 'Rechazada';
  return status || '-';
}

function extractRows(res: any): any[] {
  if (res?.success && Array.isArray(res?.data?.data)) return res.data.data;
  if (Array.isArray(res?.data)) return res.data;
  if (Array.isArray(res)) return res;
  return [];
}

export default function ControlCalidadUnificadoPage() {
  const searchParams = useSearchParams();
  const { i18n } = useTranslation(['common', 'purchases', 'production']);
  const isEnglish = (i18n.language || 'es').toLowerCase().startsWith('en');
  const { activeRole, getPermissionForPath } = useDynamicMenu();

  const initialTabParam = (searchParams.get('tab') || '').toLowerCase();
  const initialTab: 'ALL' | 'MP' | 'PT' =
    initialTabParam === 'mp' ? 'MP' : initialTabParam === 'pt' ? 'PT' : 'ALL';

  const permUnified = getPermissionForPath('/dashboard/calidad');
  const permMp = getPermissionForPath('/dashboard/compras/calidad/listado');
  const permPt = getPermissionForPath('/dashboard/produccion/calidad/listado');

  const hasLeadership = isLeadershipRole(activeRole);
  const canCreate = Boolean(permUnified?.canCreate || permMp?.canCreate || permPt?.canCreate);
  const canEdit = Boolean(permUnified?.canEdit || permMp?.canEdit || permPt?.canEdit);
  const canCancel = Boolean(
    hasLeadership &&
      (permUnified?.canDelete ||
        permUnified?.canEdit ||
        permMp?.canDelete ||
        permPt?.canDelete),
  );
  const canDeleteDraft = Boolean(
    hasLeadership && (permUnified?.canDelete || permMp?.canDelete || permPt?.canDelete),
  );

  const [inspections, setInspections] = useState<UnifiedQualityInspection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'ALL' | 'MP' | 'PT'>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [showFilters, setShowFilters] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  // Modales de acción
  const [submitTarget, setSubmitTarget] = useState<UnifiedQualityInspection | null>(null);
  const [submittingDraft, setSubmittingDraft] = useState(false);

  const [cancelTarget, setCancelTarget] = useState<UnifiedQualityInspection | null>(null);
  const [cancelPreset, setCancelPreset] = useState(CANCEL_PRESET_REASONS[0]);
  const [cancelDetails, setCancelDetails] = useState('');
  const [cancelConfirmId, setCancelConfirmId] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelModalError, setCancelModalError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<UnifiedQualityInspection | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const tabParam = (searchParams.get('tab') || '').toLowerCase();
    if (tabParam === 'mp') setActiveTab('MP');
    else if (tabParam === 'pt') setActiveTab('PT');
  }, [searchParams]);

  const loadAllInspections = async () => {
    try {
      setLoading(true);
      setError(null);
      const [mpRes, ptRes] = await Promise.allSettled([
        purchaseManagementService.getQualityInspections({
          page: 1,
          page_size: 200,
          order_by: 'creation',
          order: 'desc',
        }),
        productionManagementService.getQualityInspectionsPT({
          page: 1,
          page_size: 200,
          order_by: 'creation',
          order: 'desc',
        }),
      ]);

      const merged = new Map<string, UnifiedQualityInspection>();

      if (mpRes.status === 'fulfilled') {
        for (const row of extractRows(mpRes.value)) {
          if (!row?.name) continue;
          const isIncoming = (row.inspection_type || 'Incoming') === 'Incoming';
          merged.set(row.name, {
            ...row,
            origin: isIncoming ? 'MP' : 'PT',
          });
        }
      }

      if (ptRes.status === 'fulfilled') {
        for (const row of extractRows(ptRes.value)) {
          if (!row?.name) continue;
          const isIncoming = row.inspection_type === 'Incoming';
          if (!merged.has(row.name)) {
            merged.set(row.name, {
              ...row,
              origin: isIncoming ? 'MP' : 'PT',
            });
          }
        }
      }

      const list = Array.from(merged.values()).sort((a, b) => {
        const da = new Date(a.creation || a.report_date || 0).getTime();
        const db = new Date(b.creation || b.report_date || 0).getTime();
        return db - da;
      });

      setInspections(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar inspecciones de calidad');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllInspections();
  }, []);

  const counts = useMemo(() => {
    let mp = 0;
    let pt = 0;
    let approved = 0;
    let draft = 0;
    let rejected = 0;
    for (const item of inspections) {
      if (item.origin === 'MP') mp += 1;
      else pt += 1;
      if (item.docstatus === 0 || item.status === 'Draft') draft += 1;
      else if (item.status === 'Accepted' && item.docstatus !== 2) approved += 1;
      else if (item.status === 'Rejected' && item.docstatus !== 2) rejected += 1;
    }
    return { total: inspections.length, mp, pt, approved, draft, rejected };
  }, [inspections]);

  const filteredInspections = useMemo(() => {
    return inspections.filter((item) => {
      if (activeTab === 'MP' && item.origin !== 'MP') return false;
      if (activeTab === 'PT' && item.origin !== 'PT') return false;

      if (statusFilter !== 'ALL') {
        if (statusFilter === 'Cancelled' && item.docstatus !== 2 && item.status !== 'Cancelled') {
          return false;
        }
        if (statusFilter === 'Draft' && item.docstatus !== 0 && item.status !== 'Draft') {
          return false;
        }
        if (
          statusFilter !== 'Cancelled' &&
          statusFilter !== 'Draft' &&
          (item.status !== statusFilter || item.docstatus === 2)
        ) {
          return false;
        }
      }

      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        item.name?.toLowerCase().includes(q) ||
        item.item_name?.toLowerCase().includes(q) ||
        item.item_code?.toLowerCase().includes(q) ||
        item.reference_name?.toLowerCase().includes(q) ||
        item.batch_no?.toLowerCase().includes(q) ||
        item.inspected_by?.toLowerCase().includes(q)
      );
    });
  }, [inspections, activeTab, statusFilter, searchQuery]);

  useEffect(() => {
    setCurrentPage(1);
  }, [activeTab, statusFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredInspections.length / pageSize));
  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredInspections.slice(start, start + pageSize);
  }, [filteredInspections, currentPage]);

  const effectiveCancelReason = useMemo(() => {
    const extra = cancelDetails.trim();
    if (cancelPreset === 'Otro motivo') return extra;
    return extra ? `${cancelPreset}: ${extra}` : cancelPreset;
  }, [cancelPreset, cancelDetails]);

  const handleConfirmSubmitDraft = async () => {
    if (!submitTarget) return;
    try {
      setSubmittingDraft(true);
      if (submitTarget.origin === 'MP') {
        await purchaseManagementService.submitQualityInspection(submitTarget.name);
      } else {
        await productionManagementService.submitQualityInspectionPT(submitTarget.name);
      }
      toast.success(
        isEnglish
          ? `Inspection ${submitTarget.name} submitted.`
          : `Inspección ${submitTarget.name} confirmada correctamente.`,
      );
      setSubmitTarget(null);
      await loadAllInspections();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo confirmar la inspección.');
    } finally {
      setSubmittingDraft(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    if (cancelConfirmId.trim() !== cancelTarget.name) {
      setCancelModalError(`Escribe el código exacto (${cancelTarget.name}) para confirmar.`);
      return;
    }
    if (!effectiveCancelReason.trim()) {
      setCancelModalError('Indica el motivo de anulación.');
      return;
    }
    try {
      setCancelling(true);
      setCancelModalError(null);
      if (cancelTarget.origin === 'MP') {
        await purchaseManagementService.cancelQualityInspection(
          cancelTarget.name,
          effectiveCancelReason,
        );
      } else {
        await productionManagementService.cancelQualityInspectionPT(
          cancelTarget.name,
          effectiveCancelReason,
        );
      }
      toast.success(`Inspección ${cancelTarget.name} anulada.`);
      setCancelTarget(null);
      await loadAllInspections();
    } catch (err) {
      setCancelModalError(err instanceof Error ? err.message : 'Error al anular inspección.');
    } finally {
      setCancelling(false);
    }
  };

  const handleConfirmDeleteDraft = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      if (deleteTarget.origin === 'MP') {
        await purchaseManagementService.deleteQualityInspection(deleteTarget.name);
      } else {
        await productionManagementService.deleteQualityInspectionPT(deleteTarget.name);
      }
      toast.success(`Borrador ${deleteTarget.name} eliminado.`);
      setDeleteTarget(null);
      await loadAllInspections();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo eliminar el borrador.');
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = () => {
    downloadCsv(
      `control-calidad-${activeTab.toLowerCase()}`,
      filteredInspections.map((i) => ({
        Codigo: i.name,
        Etapa: i.origin === 'MP' ? 'Entrada (Compras MP)' : 'Producto Terminado (PT)',
        Tipo: i.inspection_type || '-',
        Producto: i.item_name || i.item_code || '-',
        Referencia: i.reference_name || '-',
        Lote: i.batch_no || '-',
        Estado: formatStatusLabel(i.status, i.docstatus, isEnglish),
        Fecha: i.report_date || '-',
        Inspector: i.inspected_by || '-',
      })),
    );
  };

  const newHref =
    activeTab === 'PT'
      ? '/dashboard/calidad/nueva?tipo=pt'
      : '/dashboard/calidad/nueva?tipo=mp';

  return (
    <PageContainer scrollable>
      <div className="w-full min-w-0 space-y-4">
        {/* Encabezado corporativo */}
        <div className="flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70">
              <IconShieldCheck className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold tracking-tight text-foreground sm:text-lg">
                {isEnglish ? 'Quality Control' : 'Control de Calidad'}
              </h1>
              <p className="text-xs text-muted-foreground">
                {isEnglish
                  ? 'Unified inspection log for Incoming Raw Material (MP) and Finished Goods (PT).'
                  : 'Módulo unificado de inspecciones de Entrada (Compras MP) y Producto Terminado (Producción PT).'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="h-9 gap-1.5 bg-white text-xs"
              onClick={loadAllInspections}
              disabled={loading}
            >
              <IconRefresh className="h-4 w-4" />
              {isEnglish ? 'Refresh' : 'Actualizar'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-9 gap-1.5 bg-white text-xs"
              onClick={handleExport}
              disabled={filteredInspections.length === 0}
            >
              <IconDownload className="h-4 w-4" />
              Excel / CSV
            </Button>
            {canCreate && (
              <Link href={newHref}>
                <Button
                  size="sm"
                  className="h-9 gap-1.5 bg-emerald-700 text-xs text-white hover:bg-emerald-800"
                >
                  <IconPlus className="h-4 w-4" />
                  {isEnglish ? 'New Inspection' : 'Nueva Inspección'}
                </Button>
              </Link>
            )}
          </div>
        </div>

        {/* KPIs estandarizados */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card">
            <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              {isEnglish ? 'Total Inspections' : 'Total Inspecciones'}
            </span>
            <span className="mt-1 text-2xl font-bold tabular-nums text-foreground">
              {counts.total}
            </span>
          </div>
          <div className="flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card">
            <span className="text-[11px] font-medium uppercase tracking-wide text-emerald-700">
              {isEnglish ? 'Approved' : 'Aprobadas'}
            </span>
            <span className="mt-1 text-2xl font-bold tabular-nums text-emerald-700">
              {counts.approved}
            </span>
          </div>
          <div className="flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card">
            <span className="text-[11px] font-medium uppercase tracking-wide text-amber-700">
              {isEnglish ? 'Draft / Pending' : 'Borradores'}
            </span>
            <span className="mt-1 text-2xl font-bold tabular-nums text-amber-700">
              {counts.draft}
            </span>
          </div>
          <div className="flex min-h-[76px] flex-col justify-center rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card">
            <span className="text-[11px] font-medium uppercase tracking-wide text-rose-700">
              {isEnglish ? 'Rejected' : 'Rechazadas'}
            </span>
            <span className="mt-1 text-2xl font-bold tabular-nums text-rose-700">
              {counts.rejected}
            </span>
          </div>
        </div>

        {/* Pestañas unificadas + buscador y filtros */}
        <div className="rounded-xl border border-emerald-950/10 bg-white p-4 shadow-xs dark:bg-card space-y-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5 rounded-lg bg-slate-100/80 p-1">
              <button
                type="button"
                onClick={() => setActiveTab('ALL')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'ALL'
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-white'
                }`}
              >
                {isEnglish ? 'All' : 'Todas'} ({counts.total})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('MP')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'MP'
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-white'
                }`}
              >
                {isEnglish ? 'Incoming (MP)' : 'Entrada / Compras (MP)'} ({counts.mp})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('PT')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'PT'
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-white'
                }`}
              >
                {isEnglish ? 'Finished Goods (PT)' : 'Producto Terminado (PT)'} ({counts.pt})
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:w-64 sm:flex-initial">
                <IconSearch className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isEnglish ? 'Search code, item, batch...' : 'Buscar código, ítem, lote...'}
                  className="h-9 pl-8 pr-8 text-xs"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-2.5 text-muted-foreground hover:text-foreground"
                    aria-label="Limpiar búsqueda"
                  >
                    <IconX className="h-4 w-4" />
                  </button>
                )}
              </div>

              <FilterToggleButton
                isOpen={showFilters}
                onToggle={() => setShowFilters((v) => !v)}
                activeCount={statusFilter !== 'ALL' ? 1 : 0}
                onClear={() => {
                  setStatusFilter('ALL');
                  setSearchQuery('');
                }}
              />
            </div>
          </div>

          {showFilters && (
            <div className="flex flex-wrap items-center gap-2 border-t border-emerald-950/10 pt-3">
              <span className="text-xs font-medium text-muted-foreground">
                {isEnglish ? 'Status:' : 'Estado:'}
              </span>
              {(['ALL', 'Accepted', 'Draft', 'Rejected', 'Cancelled'] as const).map((st) => (
                <Button
                  key={st}
                  type="button"
                  size="sm"
                  variant={statusFilter === st ? 'default' : 'outline'}
                  className={`h-8 text-xs ${
                    statusFilter === st ? 'bg-emerald-700 text-white hover:bg-emerald-800' : 'bg-white'
                  }`}
                  onClick={() => setStatusFilter(st)}
                >
                  {st === 'ALL'
                    ? isEnglish
                      ? 'All'
                      : 'Todos'
                    : formatStatusLabel(st, st === 'Draft' ? 0 : st === 'Cancelled' ? 2 : 1, isEnglish)}
                </Button>
              ))}
            </div>
          )}

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Tabla unificada */}
          {loading ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              {isEnglish ? 'Loading quality inspections...' : 'Cargando inspecciones de calidad...'}
            </div>
          ) : paginatedRows.length === 0 ? (
            <div className="py-10 text-center text-sm text-muted-foreground">
              {isEnglish
                ? 'No quality inspections found with the selected filters.'
                : 'No se encontraron inspecciones de calidad con los filtros actuales.'}
            </div>
          ) : (
            <div className="rounded-lg border border-emerald-950/10">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>ID</TableHead>
                    <TableHead>{isEnglish ? 'Stage' : 'Etapa'}</TableHead>
                    <TableHead>{isEnglish ? 'Item' : 'Producto'}</TableHead>
                    <TableHead>{isEnglish ? 'Reference' : 'Referencia'}</TableHead>
                    <TableHead>{isEnglish ? 'Status' : 'Estado'}</TableHead>
                    <TableHead>{isEnglish ? 'Date' : 'Fecha'}</TableHead>
                    <TableHead className="text-right">{isEnglish ? 'Actions' : 'Acciones'}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginatedRows.map((item) => {
                    const isDraft = item.docstatus === 0 || item.status === 'Draft';
                    const isSubmitted = item.docstatus === 1;
                    const detailHref =
                      item.origin === 'MP'
                        ? `/dashboard/compras/calidad/detalle/${item.name}`
                        : `/dashboard/produccion/calidad/detalle/${item.name}`;
                    const editHref =
                      item.origin === 'MP'
                        ? `/dashboard/compras/calidad/editar/${item.name}`
                        : `/dashboard/produccion/calidad/actualizar/${item.name}`;

                    return (
                      <TableRow key={item.name}>
                        <TableCell className="font-mono text-xs font-semibold">
                          {item.name}
                        </TableCell>
                        <TableCell>
                          {item.origin === 'MP' ? (
                            <Badge
                              variant="outline"
                              className="border-sky-200 bg-sky-50 text-[11px] font-semibold text-sky-800"
                            >
                              {isEnglish ? 'Incoming (MP)' : 'Entrada (MP)'}
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="border-emerald-200 bg-emerald-50 text-[11px] font-semibold text-emerald-800"
                            >
                              {isEnglish ? 'Finished (PT)' : 'Prod. Terminado (PT)'}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="max-w-[220px] truncate text-xs font-medium">
                          {item.item_name || item.item_code || '-'}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {item.reference_name || '-'}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={`text-[11px] font-semibold ${getStatusBadgeClass(
                              item.status,
                              item.docstatus,
                            )}`}
                          >
                            {formatStatusLabel(item.status, item.docstatus, isEnglish)}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs tabular-nums text-muted-foreground">
                          {item.report_date || '-'}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Link href={detailHref}>
                              <Button variant="ghost" size="icon" className="h-8 w-8" title="Ver detalle">
                                <IconEye className="h-4 w-4" />
                              </Button>
                            </Link>
                            {canEdit && isDraft && (
                              <Link href={editHref}>
                                <Button variant="ghost" size="icon" className="h-8 w-8" title="Editar">
                                  <IconEdit className="h-4 w-4" />
                                </Button>
                              </Link>
                            )}
                            {canEdit && isDraft && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-emerald-700 hover:text-emerald-800"
                                title="Confirmar inspección"
                                onClick={() => setSubmitTarget(item)}
                              >
                                <IconCheck className="h-4 w-4" />
                              </Button>
                            )}
                            {canCancel && isSubmitted && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-rose-600 hover:text-rose-700"
                                title="Anular inspección"
                                onClick={() => {
                                  setCancelTarget(item);
                                  setCancelPreset(CANCEL_PRESET_REASONS[0]);
                                  setCancelDetails('');
                                  setCancelConfirmId('');
                                  setCancelModalError(null);
                                }}
                              >
                                <IconBan className="h-4 w-4" />
                              </Button>
                            )}
                            {canDeleteDraft && isDraft && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-rose-600 hover:text-rose-700"
                                title="Eliminar borrador"
                                onClick={() => setDeleteTarget(item)}
                              >
                                <IconTrash className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}

          {filteredInspections.length > 0 && (
            <TablePagination
              page={currentPage}
              totalPages={totalPages}
              totalItems={filteredInspections.length}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              loading={loading}
            />
          )}
        </div>
      </div>

      {/* Modal Confirmar Borrador */}
      <Dialog open={Boolean(submitTarget)} onOpenChange={(o) => !o && setSubmitTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmar Inspección de Calidad</DialogTitle>
            <DialogDescription>
              ¿Deseas confirmar definitivamente la inspección <strong>{submitTarget?.name}</strong>?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSubmitTarget(null)} disabled={submittingDraft}>
              Cancelar
            </Button>
            <Button
              className="bg-emerald-700 text-white hover:bg-emerald-800"
              onClick={handleConfirmSubmitDraft}
              disabled={submittingDraft}
            >
              {submittingDraft ? 'Confirmando...' : 'Confirmar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Anular */}
      <Dialog open={Boolean(cancelTarget)} onOpenChange={(o) => !o && setCancelTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Anular Inspección {cancelTarget?.name}</DialogTitle>
            <DialogDescription>
              Esta acción deja la inspección en estado Anulada. Selecciona el motivo y confirma el código.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            {cancelModalError && (
              <Alert variant="destructive">
                <AlertDescription>{cancelModalError}</AlertDescription>
              </Alert>
            )}
            <div className="space-y-1.5">
              <Label>Motivo</Label>
              <select
                value={cancelPreset}
                onChange={(e) => setCancelPreset(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
              >
                {CANCEL_PRESET_REASONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Detalle adicional (opcional)</Label>
              <Input
                value={cancelDetails}
                onChange={(e) => setCancelDetails(e.target.value)}
                placeholder="Observaciones..."
              />
            </div>
            <div className="space-y-1.5">
              <Label>Escribe {cancelTarget?.name} para confirmar</Label>
              <Input
                value={cancelConfirmId}
                onChange={(e) => setCancelConfirmId(e.target.value)}
                placeholder={cancelTarget?.name || ''}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelTarget(null)} disabled={cancelling}>
              Cerrar
            </Button>
            <Button variant="destructive" onClick={handleConfirmCancel} disabled={cancelling}>
              {cancelling ? 'Anulando...' : 'Anular Inspección'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Eliminar Borrador */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Eliminar Borrador</DialogTitle>
            <DialogDescription>
              ¿Eliminar el borrador <strong>{deleteTarget?.name}</strong>? Esta acción no se puede deshacer.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={deleting}>
              Cancelar
            </Button>
            <Button variant="destructive" onClick={handleConfirmDeleteDraft} disabled={deleting}>
              {deleting ? 'Eliminando...' : 'Eliminar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
  );
}
