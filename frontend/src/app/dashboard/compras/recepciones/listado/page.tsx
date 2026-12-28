'use client';

import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { FilterToggleButton } from '@/components/ui/filter-toggle-button';
import { TablePagination } from '@/components/ui/table-pagination';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  IconAlertTriangle,
  IconBan,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconClipboardCheck,
  IconDownload,
  IconEdit,
  IconEye,
  IconPlus,
  IconRefresh,
  IconSearch,
  IconShieldCheck,
  IconTrash,
  IconTruckDelivery,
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
import { PurchaseReceipt } from '@/features/compras/types/purchase.types';
import { useStatusTranslation } from '@/lib/utils/translation-utils';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';
import PageContainer from '@/components/layout/page-container';
import { downloadCsv } from '@/lib/export-csv';
import CorporatePdfReport from '@/components/print/CorporatePdfReport';
import PrintWithSignaturesButton, { usePrintSignatures } from '@/components/print/PrintWithSignaturesButton';

function parseQualityRequiredError(message: string): { isQualityRequired: boolean; itemCode?: string } {
  const match = message.match(/Quality Inspection is required for Item\s+([^\s.,;]+)/i);
  if (match) {
    return { isQualityRequired: true, itemCode: match[1] };
  }
  if (/Quality Inspection.*required/i.test(message)) {
    return { isQualityRequired: true };
  }
  return { isQualityRequired: false };
}

const RECEIPT_CANCEL_PRESET_REASONS = [
  'Error en cantidades recibidas o rechazadas',
  'Producto recibido no coincide con la orden de compra',
  'Recepción registrada por duplicado',
  'Rechazo total por control de calidad / inocuidad',
  'Error de bodega o proveedor asignado',
  'Otro motivo',
];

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

function getStatusBadgeClass(status?: string, docstatus?: number): string {
  if (docstatus === 2 || status === 'Cancelled') {
    return 'bg-red-100 text-red-800 border-red-300 hover:bg-red-100';
  }
  if (docstatus === 0 || status === 'Draft') {
    return 'bg-blue-50 text-blue-800 border-blue-300 hover:bg-blue-50';
  }
  if (status === 'Completed') {
    return 'bg-emerald-100 text-emerald-800 border-emerald-300 hover:bg-emerald-100';
  }
  if (status === 'To Bill') {
    return 'bg-blue-100 text-blue-800 border-blue-300 hover:bg-blue-100';
  }
  if (status === 'Return Issued' || status === 'Return') {
    return 'bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-100';
  }
  if (docstatus === 1 || status === 'Submitted') {
    return 'bg-emerald-100 text-emerald-800 border-emerald-300 hover:bg-emerald-100';
  }
  return 'bg-muted text-foreground';
}

export default function ListadoRecepcionesPage() {
  const { t } = useTranslation(['purchases', 'common']);
  const { translateStatus } = useStatusTranslation();
  const { activeRole, getPermissionForPath } = useDynamicMenu();

  const routePerm = getPermissionForPath('/dashboard/compras/recepciones/listado');
  const qualityPerm = getPermissionForPath('/dashboard/compras/calidad/listado');
  const hasLeadership = isLeadershipRole(activeRole);
  const canCreate = Boolean(routePerm?.canCreate);
  const canEdit = Boolean(routePerm?.canEdit);
  const canCancel = Boolean(hasLeadership && (routePerm?.canDelete || routePerm?.canEdit));
  const canDeleteDraft = Boolean(hasLeadership && routePerm?.canDelete);
  const canCreateQuality = Boolean(qualityPerm?.canCreate || qualityPerm?.canView);

  const [receipts, setReceipts] = useState<PurchaseReceipt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(10);
  const [total, setTotal] = useState(0);
  const [showFilters, setShowFilters] = useState(false);
  const pdfSignatureLabels = useMemo<[string, string, string]>(
    () => ['Recibido por (Bodega)', 'Revisado por (Calidad MP)', 'Aprobado por (Gerencia)'],
    [],
  );
  const { slots: pdfSignatureSlots, setSlots: setPdfSignatureSlots } = usePrintSignatures(
    'COMPRAS-RECEPCIONES-LISTADO',
    pdfSignatureLabels,
  );

  // Filtros locales rápidos
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Modal de Confirmación de Ingreso a Inventario (Submit Draft)
  const [submitTarget, setSubmitTarget] = useState<PurchaseReceipt | null>(null);
  const [submittingDraft, setSubmittingDraft] = useState(false);
  const [submitModalError, setSubmitModalError] = useState<{
    message: string;
    requiresQuality?: boolean;
    itemCode?: string;
  } | null>(null);

  // Modal Profesional de Anulación de Recepción
  const [cancelTarget, setCancelTarget] = useState<PurchaseReceipt | null>(null);
  const [cancelPreset, setCancelPreset] = useState(RECEIPT_CANCEL_PRESET_REASONS[0]);
  const [cancelDetails, setCancelDetails] = useState('');
  const [cancelConfirmId, setCancelConfirmId] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelModalError, setCancelModalError] = useState<string | null>(null);

  // Modal Eliminar Borrador
  const [deleteTarget, setDeleteTarget] = useState<PurchaseReceipt | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadReceipts = async (page: number = currentPage) => {
    try {
      setLoading(true);
      setError(null);
      const response = await purchaseManagementService.getPurchaseReceipts({
        page,
        page_size: pageSize,
        order_by: 'creation',
        order: 'desc',
      });

      if (response.success && response.data) {
        setReceipts(response.data.data || []);
        setTotal(response.data.total || 0);
      } else if (Array.isArray(response)) {
        setReceipts(response);
        setTotal(response.length);
      } else if (response.data && Array.isArray(response.data)) {
        setReceipts(response.data);
        setTotal(response.data.length);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common:error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReceipts(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredReceipts = useMemo(() => {
    return receipts.filter((receipt) => {
      if (statusFilter !== 'ALL') {
        if (statusFilter === 'Cancelled' && receipt.docstatus !== 2 && receipt.status !== 'Cancelled') {
          return false;
        }
        if (statusFilter === 'Draft' && receipt.docstatus !== 0 && receipt.status !== 'Draft') {
          return false;
        }
        if (
          statusFilter !== 'Cancelled' &&
          statusFilter !== 'Draft' &&
          receipt.status !== statusFilter
        ) {
          return false;
        }
      }
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        receipt.name?.toLowerCase().includes(q) ||
        receipt.supplier_name?.toLowerCase().includes(q) ||
        receipt.supplier?.toLowerCase().includes(q)
      );
    });
  }, [receipts, searchQuery, statusFilter]);

  const handlePageChange = (newPage: number) => {
    if (newPage < 1) return;
    const maxPage = Math.ceil(total / pageSize);
    if (newPage > maxPage && maxPage > 0) return;
    setCurrentPage(newPage);
    loadReceipts(newPage);
  };

  const openCancelModal = (receipt: PurchaseReceipt) => {
    setCancelTarget(receipt);
    setCancelPreset(RECEIPT_CANCEL_PRESET_REASONS[0]);
    setCancelDetails('');
    setCancelConfirmId('');
    setCancelModalError(null);
  };

  const effectiveCancelReason = useMemo(() => {
    const extra = cancelDetails.trim();
    if (cancelPreset === 'Otro motivo') return extra;
    return extra ? `${cancelPreset} — ${extra}` : cancelPreset;
  }, [cancelPreset, cancelDetails]);

  const handleConfirmSubmit = async () => {
    if (!submitTarget) return;
    setSubmittingDraft(true);
    setError(null);
    setSubmitModalError(null);
    setSuccessMsg(null);
    try {
      await purchaseManagementService.submitPurchaseReceipt(submitTarget.name);
      setSuccessMsg(
        `Recepción ${submitTarget.name} confirmada en inventario correctamente.`
      );
      setSubmitTarget(null);
      await loadReceipts(currentPage);
    } catch (err: any) {
      const rawMsg = err?.message || 'No se pudo confirmar la recepción en el sistema.';
      const qiCheck = parseQualityRequiredError(rawMsg);
      if (qiCheck.isQualityRequired) {
        setSubmitModalError({
          requiresQuality: true,
          itemCode: qiCheck.itemCode,
          message: qiCheck.itemCode
            ? `El producto ${qiCheck.itemCode} requiere Control de Calidad aprobado antes de ingresar a inventario.`
            : 'Esta recepción incluye productos que requieren Control de Calidad aprobado antes de ingresar a inventario.',
        });
      } else {
        setSubmitModalError({ message: rawMsg });
      }
    } finally {
      setSubmittingDraft(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    if (cancelConfirmId.trim() !== cancelTarget.name) return;
    if (effectiveCancelReason.trim().length < 6) {
      setCancelModalError('Indica un motivo de anulación (mínimo 6 caracteres).');
      return;
    }

    setCancelling(true);
    setCancelModalError(null);
    setSuccessMsg(null);
    try {
      await purchaseManagementService.cancelPurchaseReceipt(
        cancelTarget.name,
        effectiveCancelReason.trim()
      );
      setSuccessMsg(
        `Recepción ${cancelTarget.name} anulada correctamente. Motivo registrado: "${effectiveCancelReason.trim()}".`
      );
      setCancelTarget(null);
      await loadReceipts(currentPage);
    } catch (err: any) {
      setCancelModalError(
        err?.message || 'No se pudo anular la recepción de mercancía en el sistema.'
      );
    } finally {
      setCancelling(false);
    }
  };

  const handleConfirmDeleteDraft = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await purchaseManagementService.deletePurchaseReceipt(deleteTarget.name);
      setSuccessMsg(`Borrador de recepción ${deleteTarget.name} eliminado correctamente.`);
      setDeleteTarget(null);
      await loadReceipts(currentPage);
    } catch (err: any) {
      setError(err?.message || 'No se pudo eliminar el borrador de recepción.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const totalPages = Math.ceil(total / pageSize);

  const handleExportCsv = () => {
    downloadCsv(
      'recepciones-compra',
      ['ID Recepción', 'Proveedor', 'Fecha', 'Estado', 'Total General'],
      filteredReceipts.map((row) => [
        row.name,
        row.supplier_name || row.supplier || '',
        row.posting_date || '',
        translateStatus(String(row.status || '')),
        row.grand_total ?? 0,
      ]),
    );
  };

  return (
    <PageContainer scrollable>
      <div className='w-full min-w-0 space-y-4 print:hidden'>
        {/* Cabecera ejecutiva */}
        <div className='flex flex-col justify-between gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card lg:flex-row lg:items-center'>
          <div className='min-w-0'>
            <div className='flex w-full flex-wrap items-center gap-2 lg:w-auto'>
              <span className='flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
                <IconTruckDelivery className='h-4 w-4' />
              </span>
              <h1 className='text-lg font-bold tracking-tight text-foreground sm:text-xl'>
                {t('purchase_receipt.list_title')}
              </h1>
            </div>
          </div>

          <div className='flex w-full shrink-0 flex-wrap items-center gap-2 lg:w-auto'>
            <PrintWithSignaturesButton
              documentCode='COMPRAS-RECEPCIONES-LISTADO'
              signatureLabels={pdfSignatureLabels}
              slots={pdfSignatureSlots}
              onChangeSlots={setPdfSignatureSlots}
              buttonLabel='Exportar PDF'
              className='h-9 gap-1.5 border-emerald-700/30 bg-white text-xs font-semibold text-emerald-800 hover:bg-emerald-50 print:hidden'
            />
            <Button onClick={handleExportCsv} variant='outline' size='sm' className='h-9 gap-1.5'>
              <IconDownload className='h-4 w-4' />
              Exportar Excel
            </Button>
            <Button onClick={() => loadReceipts(currentPage)} variant='outline' size='sm' className='h-9 gap-1.5'>
              <IconRefresh className='h-4 w-4' />
              {t('common:refresh')}
            </Button>
            {canCreate && (
              <Link href='/dashboard/compras/recepciones/nueva'>
                <Button size='sm' className='h-9 gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800'>
                  <IconPlus className='h-4 w-4' />
                  Nueva Recepción
                </Button>
              </Link>
            )}
          </div>
        </div>

      {/* Barra blanca de búsqueda y filtros desplegables */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          loadReceipts(1);
        }}
        className='flex flex-col gap-2.5 rounded-xl border border-emerald-950/10 bg-white p-3 shadow-xs dark:bg-card'
      >
        <div className='flex flex-wrap items-center justify-between gap-2'>
          <div className='flex w-full items-center gap-2 sm:w-auto sm:flex-1'>
            <div className='relative min-w-0 flex-1 sm:max-w-sm'>
              <IconSearch className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground' />
              <Input
                type='search'
                placeholder='Buscar por ID de recepción o proveedor...'
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className='h-9 bg-white pl-9 pr-8 text-xs'
              />
              {searchQuery && (
                <button
                  type='button'
                  onClick={() => setSearchQuery('')}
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
              Buscar
            </Button>
          </div>

          <FilterToggleButton
            open={showFilters}
            onToggle={() => setShowFilters((v) => !v)}
            hasSearch={Boolean(searchQuery.trim())}
            activeCount={statusFilter !== 'ALL' ? 1 : 0}
            onClear={() => {
              setSearchQuery('');
              setStatusFilter('ALL');
            }}
          />
        </div>

        {showFilters && (
          <div className='grid grid-cols-1 gap-2.5 border-t border-emerald-950/10 pt-2.5 sm:max-w-xs'>
            <div className='flex flex-col gap-1'>
              <span className='text-[11px] font-medium text-muted-foreground'>Estado</span>
              <select
                className='flex h-9 w-full rounded-md border border-input bg-white px-2.5 py-1 text-xs font-medium'
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value='ALL'>Todos los estados</option>
                <option value='Draft'>Borrador</option>
                <option value='To Bill'>Por Facturar</option>
                <option value='Completed'>Completada</option>
                <option value='Cancelled'>Anulada</option>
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
                  <TableHead className='w-[155px] text-[11px] font-semibold uppercase tracking-wider text-slate-500'>{t('common:id')}</TableHead>
                  <TableHead className='text-[11px] font-semibold uppercase tracking-wider text-slate-500'>{t('purchase_receipt.supplier')}</TableHead>
                  <TableHead className='w-[105px] text-[11px] font-semibold uppercase tracking-wider text-slate-500'>{t('purchase_receipt.date')}</TableHead>
                  <TableHead className='w-[115px] text-[11px] font-semibold uppercase tracking-wider text-slate-500'>{t('purchase_receipt.status')}</TableHead>
                  <TableHead className='w-[110px] text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500'>{t('purchase_receipt.grand_total')}</TableHead>
                  <TableHead className='text-right text-[11px] font-semibold uppercase tracking-wider text-slate-500'>Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredReceipts.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className='py-8 text-center text-sm text-muted-foreground'>
                      No hay recepciones de mercancía con ese filtro en esta página.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredReceipts.map((receipt) => {
                    const isCancelled = receipt.docstatus === 2 || receipt.status === 'Cancelled';
                    const isDraft = receipt.docstatus === 0 || receipt.status === 'Draft';
                    const isSubmitted = !isCancelled && !isDraft;

                    return (
                      <TableRow key={receipt.name} className={isCancelled ? 'opacity-60' : ''}>
                        <TableCell className='font-mono text-xs font-semibold'>
                          {receipt.name}
                        </TableCell>
                        <TableCell>{receipt.supplier_name || receipt.supplier}</TableCell>
                        <TableCell>{receipt.posting_date || '-'}</TableCell>
                        <TableCell>
                          <Badge
                            variant='outline'
                            className={getStatusBadgeClass(receipt.status, receipt.docstatus)}
                          >
                            {isCancelled ? 'Anulada' : isDraft ? 'Iniciada' : translateStatus(receipt.status || '')}
                          </Badge>
                        </TableCell>
                        <FormattedTableCell value={receipt.grand_total} decimals={2} />
                        <TableCell className='text-right whitespace-nowrap'>
                          <div className='inline-flex flex-nowrap items-center justify-end gap-1 whitespace-nowrap'>
                            <Link href={`/dashboard/compras/recepciones/detalle/${encodeURIComponent(receipt.name)}`}>
                              <Button variant='outline' size='sm' className='h-7 px-2 text-xs'>
                                <IconEye className='mr-1 h-3.5 w-3.5' />
                                {t('common:view')}
                              </Button>
                            </Link>

                            {canEdit && isDraft && (
                              <>
                                <Link href={`/dashboard/compras/recepciones/actualizar/${encodeURIComponent(receipt.name)}`}>
                                  <Button variant='outline' size='sm' className='h-7 px-2 text-xs'>
                                    <IconEdit className='mr-1 h-3.5 w-3.5' />
                                    {t('common:edit')}
                                  </Button>
                                </Link>
                                <Button
                                  size='sm'
                                  className='h-7 bg-emerald-700 px-2 text-xs text-white hover:bg-emerald-800'
                                  onClick={() => {
                                    setSubmitModalError(null);
                                    setSubmitTarget(receipt);
                                  }}
                                  title='Confirmar ingreso de mercancía a inventario'
                                >
                                  <IconCheck className='mr-1 h-3.5 w-3.5' />
                                  Confirmar
                                </Button>
                              </>
                            )}

                            {!isCancelled && canCreateQuality && (
                              <Link
                                href={`/dashboard/compras/calidad/nueva?from_pr=${encodeURIComponent(receipt.name)}`}
                              >
                                <Button
                                  variant='outline'
                                  size='sm'
                                  className='h-7 border-emerald-500/40 px-2 text-xs text-emerald-700 hover:bg-emerald-50'
                                  title={
                                    isDraft
                                      ? 'Crear Inspección de Calidad antes de confirmar el ingreso'
                                      : 'Crear Control de Calidad MP para esta recepción'
                                  }
                                >
                                  <IconClipboardCheck className='mr-1 h-3.5 w-3.5' />
                                  Calidad
                                </Button>
                              </Link>
                            )}

                            {canCancel && isSubmitted && (
                              <Button
                                variant='outline'
                                size='sm'
                                className='h-7 border-red-300 px-2 text-xs text-red-700 hover:bg-red-50'
                                onClick={() => openCancelModal(receipt)}
                                title='Anular recepción de mercancía (requiere motivo y confirmación)'
                              >
                                <IconBan className='mr-1 h-3.5 w-3.5' />
                                Anular
                              </Button>
                            )}

                            {canDeleteDraft && isDraft && (
                              <Button
                                variant='outline'
                                size='sm'
                                className='h-7 border-red-300 px-2 text-xs text-red-700 hover:bg-red-50'
                                onClick={() => setDeleteTarget(receipt)}
                                title='Eliminar borrador de recepción'
                              >
                                <IconTrash className='mr-1 h-3.5 w-3.5' />
                                Eliminar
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

          {total > 0 && (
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

      {/* Modal Confirmar Ingreso a Inventario (Submit Draft) */}
      <Dialog
        open={Boolean(submitTarget)}
        onOpenChange={(open) => {
          if (!open) {
            setSubmitTarget(null);
            setSubmitModalError(null);
          }
        }}
      >
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-emerald-700'>
              <IconCheck className='h-5 w-5' />
              Confirmar Ingreso a Inventario
            </DialogTitle>
            <DialogDescription>
              Al confirmar la recepción <strong>{submitTarget?.name}</strong> (proveedor{' '}
              <strong>{submitTarget?.supplier_name || submitTarget?.supplier}</strong>), el sistema
              registrará el ingreso físico de la materia prima en bodega (<code>docstatus = 1</code>).
            </DialogDescription>
          </DialogHeader>

          {submitModalError && (
            <Alert
              variant={submitModalError.requiresQuality ? 'default' : 'destructive'}
              className={
                submitModalError.requiresQuality
                  ? 'border-amber-300 bg-amber-50 text-amber-950'
                  : undefined
              }
            >
              <IconAlertTriangle className='h-4 w-4 text-amber-600' />
              <AlertDescription className='space-y-2.5 text-xs'>
                <p className='font-medium'>{submitModalError.message}</p>
                {submitModalError.requiresQuality && submitTarget && (
                  <div className='space-y-2'>
                    <p className='text-amber-900/90'>
                      <strong>Pasos rápidos:</strong> 1) Crea y aprueba la Inspección de Calidad
                      para esta recepción. 2) Regresa aquí y pulsa <strong>Confirmar</strong>.
                    </p>
                    <Link
                      href={`/dashboard/compras/calidad/nueva?from_pr=${encodeURIComponent(submitTarget.name)}`}
                      onClick={() => setSubmitTarget(null)}
                    >
                      <Button
                        size='sm'
                        className='h-8 w-full gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800'
                      >
                        <IconClipboardCheck className='h-4 w-4' />
                        Ir a Control de Calidad ({submitTarget.name})
                      </Button>
                    </Link>
                  </div>
                )}
              </AlertDescription>
            </Alert>
          )}

          <DialogFooter className='gap-2 sm:gap-0'>
            <Button
              variant='outline'
              onClick={() => {
                setSubmitTarget(null);
                setSubmitModalError(null);
              }}
              disabled={submittingDraft}
            >
              Cancelar
            </Button>
            <Button
              onClick={handleConfirmSubmit}
              disabled={submittingDraft}
              className='bg-emerald-700 text-white hover:bg-emerald-800'
            >
              <IconCheck className='mr-1.5 h-4 w-4' />
              {submittingDraft ? 'Confirmando...' : 'Confirmar Inventario'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Profesional de Anulación de Recepción */}
      <Dialog open={Boolean(cancelTarget)} onOpenChange={(open) => !open && setCancelTarget(null)}>
        <DialogContent className='sm:max-w-lg'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-red-700'>
              <IconAlertTriangle className='h-5 w-5' />
              Anular Recepción de Mercancía
            </DialogTitle>
            <DialogDescription>
              Esta acción cambiará la recepción a estado <strong>Anulada (docstatus = 2)</strong> en
              el sistema, revertirá el movimiento de inventario y quedará auditada bajo el rol{' '}
              <strong>{activeRole?.name}</strong>.
            </DialogDescription>
          </DialogHeader>

          {cancelTarget && (
            <div className='space-y-4 py-1'>
              <div className='grid grid-cols-2 gap-2 rounded-lg border bg-muted/40 p-3 text-xs'>
                <div>
                  <span className='text-muted-foreground'>Recepción:</span>
                  <p className='font-mono font-bold'>{cancelTarget.name}</p>
                </div>
                <div>
                  <span className='text-muted-foreground'>Proveedor:</span>
                  <p className='font-semibold'>
                    {cancelTarget.supplier_name || cancelTarget.supplier}
                  </p>
                </div>
                <div>
                  <span className='text-muted-foreground'>Fecha:</span>
                  <p>{cancelTarget.posting_date || '-'}</p>
                </div>
                <div>
                  <span className='text-muted-foreground'>Estado actual:</span>
                  <p>{translateStatus(cancelTarget.status || '')}</p>
                </div>
              </div>

              <div className='space-y-1.5'>
                <Label htmlFor='receipt-cancel-preset'>Motivo principal de anulación *</Label>
                <select
                  id='receipt-cancel-preset'
                  className='flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm'
                  value={cancelPreset}
                  onChange={(e) => setCancelPreset(e.target.value)}
                >
                  {RECEIPT_CANCEL_PRESET_REASONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div className='space-y-1.5'>
                <Label htmlFor='receipt-cancel-details'>
                  Observación / detalle{' '}
                  {cancelPreset === 'Otro motivo' ? '(obligatorio)' : '(opcional)'}
                </Label>
                <Input
                  id='receipt-cancel-details'
                  placeholder='Ej: Lote recibido con humedad fuera de especificación...'
                  value={cancelDetails}
                  onChange={(e) => setCancelDetails(e.target.value)}
                />
              </div>

              <div className='space-y-1.5'>
                <div className='rounded-md border border-red-200 bg-red-50/70 p-2.5 text-xs text-red-900'>
                  Para confirmar, escribe exactamente el ID de la recepción:{' '}
                  <span className='select-all font-mono font-bold'>{cancelTarget.name}</span>
                </div>
                <Input
                  placeholder={cancelTarget.name}
                  value={cancelConfirmId}
                  onChange={(e) => setCancelConfirmId(e.target.value)}
                  autoComplete='off'
                />
              </div>

              {cancelModalError && (
                <Alert variant='destructive'>
                  <AlertDescription className='text-xs'>{cancelModalError}</AlertDescription>
                </Alert>
              )}
            </div>
          )}

          <DialogFooter className='gap-2 sm:gap-0'>
            <Button
              type='button'
              variant='outline'
              onClick={() => setCancelTarget(null)}
              disabled={cancelling}
            >
              Volver
            </Button>
            <Button
              type='button'
              variant='destructive'
              onClick={handleConfirmCancel}
              disabled={
                cancelling ||
                !cancelTarget ||
                cancelConfirmId.trim() !== cancelTarget.name ||
                effectiveCancelReason.trim().length < 6
              }
            >
              <IconBan className='mr-1.5 h-4 w-4' />
              {cancelling ? 'Anulando recepción...' : 'Confirmar Anulación'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Eliminar Borrador */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className='sm:max-w-md'>
          <DialogHeader>
            <DialogTitle className='text-red-700'>Eliminar Borrador de Recepción</DialogTitle>
            <DialogDescription>
              ¿Deseas eliminar el borrador <strong>{deleteTarget?.name}</strong>? Esta acción no se
              puede deshacer.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className='gap-2 sm:gap-0'>
            <Button variant='outline' onClick={() => setDeleteTarget(null)} disabled={deleting}>
              Cancelar
            </Button>
            <Button variant='destructive' onClick={handleConfirmDeleteDraft} disabled={deleting}>
              <IconTrash className='mr-1.5 h-4 w-4' />
              {deleting ? 'Eliminando...' : 'Eliminar Borrador'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </div>
      <CorporatePdfReport
        title='Acta Oficial de Recepciones de Mercancía (Tiempo Real)'
        subtitle='Control de Ingreso de Materia Prima e Insumos'
        kpis={[
          { label: 'Total Recepciones', value: total },
          { label: 'Registros Visibles', value: filteredReceipts.length },
          { label: 'Confirmadas', value: filteredReceipts.filter((r) => r.docstatus === 1).length },
          { label: 'Iniciadas / Borrador', value: filteredReceipts.filter((r) => r.docstatus === 0).length },
        ]}
        columns={[
          { header: 'Código Recepción', key: 'code' },
          { header: 'Proveedor', key: 'supplier' },
          { header: 'Fecha', key: 'date', align: 'center' },
          { header: 'Total COP', key: 'total', align: 'right' },
          { header: 'Estado', key: 'status', align: 'center' },
        ]}
        rows={filteredReceipts.map((r) => ({
          code: r.name,
          supplier: r.supplier_name || r.supplier || '—',
          date: r.posting_date || '—',
          total: `$${Math.round(Number(r.grand_total || 0)).toLocaleString('es-CO')}`,
          status: translateStatus(r.status || (r.docstatus === 0 ? 'Draft' : r.docstatus === 2 ? 'Cancelled' : '')),
        }))}
        totalsRow={{
          code: 'TOTAL RECEPCIONES',
          total: `$${Math.round(filteredReceipts.filter((r) => r.docstatus !== 2).reduce((a, r) => a + Number(r.grand_total || 0), 0)).toLocaleString('es-CO')}`,
        }}
        signatureLabels={pdfSignatureLabels}
        signatureSlots={pdfSignatureSlots}
      />
    </PageContainer>
  );
}
