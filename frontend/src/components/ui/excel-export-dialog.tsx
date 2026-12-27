'use client';

import React, { useEffect, useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  IconCalendar,
  IconFileSpreadsheet,
  IconFilter,
  IconInfoCircle,
  IconPencil,
  IconSignature,
} from '@tabler/icons-react';
import SignaturePadCanvas from '@/components/print/SignaturePadCanvas';
import {
  createDefaultSignatureSlots,
  formatSignatureTimestamp,
  generateVerificationCode,
  loadSavedSignatureProfile,
  saveSignatureProfile,
  type SignatureMode,
  type SignatureSlotData,
} from '@/components/print/signature-types';

export type ExportPeriodPreset = 'TODAY' | 'WEEK' | 'FORTNIGHT' | 'MONTH' | 'ALL' | 'CUSTOM';

export interface ExcelExportFilterValues {
  preset: ExportPeriodPreset;
  dateFrom: string;
  dateTo: string;
  product: string;
  pointOfSale: string;
  party: string;
  status: string;
  includeSummary: boolean;
  signatureSlots: [SignatureSlotData, SignatureSlotData, SignatureSlotData];
}

export interface ExcelExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  showProductFilter?: boolean;
  productPlaceholder?: string;
  pointOfSaleLabel?: string;
  pointOfSaleOptions?: Array<{ value: string; label: string }>;
  partyLabel?: string;
  partyPlaceholder?: string;
  statusOptions?: Array<{ value: string; label: string }>;
  showSummaryToggle?: boolean;
  initialValues?: Partial<ExcelExportFilterValues>;
  onExport: (values: ExcelExportFilterValues) => Promise<void>;
}

function toIsoDate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function computeDateRangeForPreset(preset: ExportPeriodPreset): {
  dateFrom: string;
  dateTo: string;
} {
  const now = new Date();
  const today = toIsoDate(now);
  if (preset === 'TODAY') {
    return { dateFrom: today, dateTo: today };
  }
  if (preset === 'WEEK') {
    const start = new Date(now);
    const day = start.getDay();
    const diff = day === 0 ? 6 : day - 1;
    start.setDate(start.getDate() - diff);
    return { dateFrom: toIsoDate(start), dateTo: today };
  }
  if (preset === 'FORTNIGHT') {
    const start = new Date(now);
    start.setDate(now.getDate() <= 15 ? 1 : 16);
    return { dateFrom: toIsoDate(start), dateTo: today };
  }
  if (preset === 'MONTH') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return { dateFrom: toIsoDate(start), dateTo: today };
  }
  return { dateFrom: '', dateTo: '' };
}

export function formatAppliedFiltersSummary(values: ExcelExportFilterValues, labels?: {
  pointOfSaleLabel?: string;
  partyLabel?: string;
}): string {
  const parts: string[] = [];
  if (values.dateFrom && values.dateTo) {
    parts.push(
      values.dateFrom === values.dateTo
        ? `Fecha: ${values.dateFrom}`
        : `Período: ${values.dateFrom} a ${values.dateTo}`,
    );
  } else if (values.dateFrom) {
    parts.push(`Desde: ${values.dateFrom}`);
  } else if (values.dateTo) {
    parts.push(`Hasta: ${values.dateTo}`);
  } else {
    parts.push('Período: Histórico completo');
  }
  if (values.pointOfSale && values.pointOfSale !== 'ALL') {
    parts.push(`${labels?.pointOfSaleLabel || 'Punto de Venta'}: ${values.pointOfSale}`);
  }
  if (values.product.trim()) {
    parts.push(`Producto: ${values.product.trim()}`);
  }
  if (values.party.trim()) {
    parts.push(`${labels?.partyLabel || 'Tercero'}: ${values.party.trim()}`);
  }
  if (values.status && values.status !== 'ALL') {
    parts.push(`Estado: ${values.status}`);
  }
  return parts.join(' · ');
}

const PRESETS: Array<{ id: ExportPeriodPreset; label: string }> = [
  { id: 'TODAY', label: 'Hoy' },
  { id: 'WEEK', label: 'Esta Semana' },
  { id: 'FORTNIGHT', label: 'Quincena' },
  { id: 'MONTH', label: 'Este Mes' },
  { id: 'ALL', label: 'Todo' },
];

export function ExcelExportDialog({
  open,
  onOpenChange,
  title,
  description,
  showProductFilter = false,
  productPlaceholder = 'Código o nombre (ej. ALM-001)',
  pointOfSaleLabel = 'Punto de Venta / Bodega',
  pointOfSaleOptions,
  partyLabel,
  partyPlaceholder,
  statusOptions,
  showSummaryToggle = true,
  initialValues,
  onExport,
}: ExcelExportDialogProps) {
  const [preset, setPreset] = useState<ExportPeriodPreset>('MONTH');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [product, setProduct] = useState('');
  const [pointOfSale, setPointOfSale] = useState('ALL');
  const [party, setParty] = useState('');
  const [status, setStatus] = useState('ALL');
  const [includeSummary, setIncludeSummary] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [sigMode, setSigMode] = useState<SignatureMode>('manual');
  const [activeSigIdx, setActiveSigIdx] = useState<0 | 1 | 2>(0);
  const [sigSlots, setSigSlots] = useState<[SignatureSlotData, SignatureSlotData, SignatureSlotData]>(
    () => createDefaultSignatureSlots(['Elaborado por', 'Revisado por', 'Vo. Bo. Gerencia']),
  );

  useEffect(() => {
    if (!open) return;
    const nextPreset: ExportPeriodPreset = initialValues?.preset || 'MONTH';
    const range =
      initialValues?.dateFrom || initialValues?.dateTo
        ? { dateFrom: initialValues.dateFrom || '', dateTo: initialValues.dateTo || '' }
        : computeDateRangeForPreset(nextPreset);
    setPreset(initialValues?.dateFrom || initialValues?.dateTo ? 'CUSTOM' : nextPreset);
    setDateFrom(range.dateFrom);
    setDateTo(range.dateTo);
    setProduct(initialValues?.product || '');
    setPointOfSale(initialValues?.pointOfSale || 'ALL');
    setParty(initialValues?.party || '');
    setStatus(initialValues?.status || 'ALL');
    setIncludeSummary(initialValues?.includeSummary ?? true);
    setSigMode('manual');
    setActiveSigIdx(0);
    setSigSlots(createDefaultSignatureSlots(['Elaborado por', 'Revisado por', 'Vo. Bo. Gerencia']));
  }, [open, initialValues]);

  const handleToggleSigMode = (mode: SignatureMode) => {
    setSigMode(mode);
    if (mode === 'manual') {
      setSigSlots((prev) =>
        prev.map((s) => ({ ...s, mode: 'manual' })) as [
          SignatureSlotData,
          SignatureSlotData,
          SignatureSlotData,
        ],
      );
    } else {
      const saved = loadSavedSignatureProfile();
      setSigSlots((prev) => {
        const next = [...prev] as [SignatureSlotData, SignatureSlotData, SignatureSlotData];
        next[0] = {
          ...next[0],
          mode: 'electronic',
          signerName: next[0].signerName || saved?.signerName || '',
          signerRole: next[0].signerRole || saved?.signerRole || '',
          style: saved?.style || 'draw',
          drawnDataUrl: next[0].drawnDataUrl || saved?.drawnDataUrl,
        };
        return next;
      });
    }
  };

  const updateSigSlot = (idx: 0 | 1 | 2, patch: Partial<SignatureSlotData>) => {
    setSigSlots((prev) => {
      const next = [...prev] as [SignatureSlotData, SignatureSlotData, SignatureSlotData];
      next[idx] = { ...next[idx], ...patch };
      return next;
    });
  };

  const handleSelectPreset = (next: ExportPeriodPreset) => {
    setPreset(next);
    const range = computeDateRangeForPreset(next);
    setDateFrom(range.dateFrom);
    setDateTo(range.dateTo);
  };

  const handleConfirm = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const nowStamp = formatSignatureTimestamp();
      const finalizedSlots = sigSlots.map((slot, idx) => {
        if (slot.mode === 'electronic' && (slot.signerName.trim() || slot.drawnDataUrl)) {
          saveSignatureProfile({
            signerName: slot.signerName.trim(),
            signerRole: slot.signerRole.trim(),
            style: slot.style,
            drawnDataUrl: slot.drawnDataUrl,
          });
          return {
            ...slot,
            signedAt: slot.signedAt || nowStamp,
            verificationCode:
              slot.verificationCode ||
              generateVerificationCode(title, idx, slot.signerName || 'FIRMANTE', nowStamp),
          };
        }
        return slot;
      }) as [SignatureSlotData, SignatureSlotData, SignatureSlotData];

      await onExport({
        preset,
        dateFrom,
        dateTo,
        product: product.trim(),
        pointOfSale,
        party: party.trim(),
        status,
        includeSummary,
        signatureSlots: finalizedSlots,
      });
      onOpenChange(false);
    } finally {
      setExporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='max-h-[90vh] max-w-lg overflow-y-auto bg-white'>
        <DialogHeader>
          <DialogTitle className='flex items-center gap-2 text-emerald-900'>
            <span className='flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'>
              <IconFileSpreadsheet className='h-4 w-4' />
            </span>
            {title}
          </DialogTitle>
          <DialogDescription className='text-xs'>
            {description ||
              'Selecciona el período y filtros para descargar el libro Excel corporativo (.xlsx) con logo, NIT, totales dinámicos SUBTOTAL y firmas.'}
          </DialogDescription>
        </DialogHeader>

        <div className='space-y-4 py-1'>
          {/* Período rápido */}
          <div className='space-y-1.5'>
            <Label className='flex items-center gap-1.5 text-xs font-semibold text-slate-700'>
              <IconCalendar className='h-3.5 w-3.5 text-emerald-700' />
              Período de corte
            </Label>
            <div className='grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap'>
              {PRESETS.map((p) => (
                <Button
                  key={p.id}
                  type='button'
                  size='sm'
                  variant={preset === p.id ? 'default' : 'outline'}
                  onClick={() => handleSelectPreset(p.id)}
                  className={
                    preset === p.id
                      ? 'h-8 bg-emerald-700 px-3 text-xs text-white hover:bg-emerald-800'
                      : 'h-8 border-emerald-950/15 bg-white px-3 text-xs text-slate-700 hover:bg-emerald-50'
                  }
                >
                  {p.label}
                </Button>
              ))}
            </div>
          </div>

          {/* Fechas personalizadas */}
          <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
            <div className='space-y-1'>
              <Label className='text-xs text-slate-600'>Fecha Desde</Label>
              <Input
                type='date'
                value={dateFrom}
                onChange={(e) => {
                  setDateFrom(e.target.value);
                  setPreset('CUSTOM');
                }}
                className='h-9 bg-white text-xs'
              />
            </div>
            <div className='space-y-1'>
              <Label className='text-xs text-slate-600'>Fecha Hasta</Label>
              <Input
                type='date'
                value={dateTo}
                onChange={(e) => {
                  setDateTo(e.target.value);
                  setPreset('CUSTOM');
                }}
                className='h-9 bg-white text-xs'
              />
            </div>
          </div>

          {/* Filtros adicionales */}
          {(showProductFilter || pointOfSaleOptions || partyLabel || statusOptions) && (
            <div className='grid grid-cols-1 gap-3 rounded-lg border border-emerald-950/10 bg-slate-50/60 p-3 sm:grid-cols-2'>
              {pointOfSaleOptions && pointOfSaleOptions.length > 0 && (
                <div className='space-y-1'>
                  <Label className='flex items-center gap-1 text-xs text-slate-700'>
                    <IconFilter className='h-3 w-3 text-emerald-700' />
                    {pointOfSaleLabel}
                  </Label>
                  <Select value={pointOfSale} onValueChange={setPointOfSale}>
                    <SelectTrigger className='h-9 bg-white text-xs'>
                      <SelectValue placeholder='Todos' />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value='ALL'>Todos</SelectItem>
                      {pointOfSaleOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {showProductFilter && (
                <div className='space-y-1'>
                  <Label className='text-xs text-slate-700'>Producto</Label>
                  <Input
                    value={product}
                    onChange={(e) => setProduct(e.target.value)}
                    placeholder={productPlaceholder}
                    className='h-9 bg-white text-xs'
                  />
                </div>
              )}

              {partyLabel && (
                <div className='space-y-1'>
                  <Label className='text-xs text-slate-700'>{partyLabel}</Label>
                  <Input
                    value={party}
                    onChange={(e) => setParty(e.target.value)}
                    placeholder={partyPlaceholder || `Buscar ${partyLabel.toLowerCase()}...`}
                    className='h-9 bg-white text-xs'
                  />
                </div>
              )}

              {statusOptions && statusOptions.length > 0 && (
                <div className='space-y-1'>
                  <Label className='text-xs text-slate-700'>Estado</Label>
                  <Select value={status} onValueChange={setStatus}>
                    <SelectTrigger className='h-9 bg-white text-xs'>
                      <SelectValue placeholder='Todos' />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value='ALL'>Todos los estados</SelectItem>
                      {statusOptions.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          )}

          {/* Hoja de resumen agrupado */}
          {showSummaryToggle && (
            <label className='flex cursor-pointer items-start gap-2.5 rounded-lg border border-emerald-200/80 bg-emerald-50/40 px-3 py-2.5 text-xs text-slate-700'>
              <input
                type='checkbox'
                checked={includeSummary}
                onChange={(e) => setIncludeSummary(e.target.checked)}
                className='mt-0.5 h-4 w-4 accent-emerald-700'
              />
              <span>
                <strong className='text-emerald-900'>Incluir hoja de Resumen Ejecutivo agrupado</strong>
                <span className='block text-[11px] text-slate-500'>
                  Agrega una Hoja 1 con totales consolidados (ideal para revisar 1.000+ filas) y Hoja 2 con el detalle completo.
                </span>
              </span>
            </label>
          )}

          {/* Firmas del Excel (Firma Manual / Firma Digital) */}
          <div className='space-y-2.5 rounded-lg border border-emerald-950/15 bg-white p-3'>
            <div className='flex flex-wrap items-center justify-between gap-2'>
              <Label className='flex items-center gap-1.5 text-xs font-semibold text-slate-800'>
                <IconSignature className='h-4 w-4 text-emerald-700' />
                Firmas en el Excel (Digital / Manual)
              </Label>
              <div className='grid w-full grid-cols-2 gap-1.5 sm:flex sm:w-auto sm:items-center'>
                <Button
                  type='button'
                  size='sm'
                  variant={sigMode === 'manual' ? 'default' : 'outline'}
                  onClick={() => handleToggleSigMode('manual')}
                  className={
                    sigMode === 'manual'
                      ? 'h-7 bg-emerald-700 px-2.5 text-[11px] text-white hover:bg-emerald-800'
                      : 'h-7 px-2.5 text-[11px]'
                  }
                >
                  <IconPencil className='mr-1 h-3 w-3' />
                  Firma Manual
                </Button>
                <Button
                  type='button'
                  size='sm'
                  variant={sigMode === 'electronic' ? 'default' : 'outline'}
                  onClick={() => handleToggleSigMode('electronic')}
                  className={
                    sigMode === 'electronic'
                      ? 'h-7 bg-emerald-700 px-2.5 text-[11px] text-white hover:bg-emerald-800'
                      : 'h-7 px-2.5 text-[11px]'
                  }
                >
                  <IconSignature className='mr-1 h-3 w-3' />
                  Firma Digital
                </Button>
              </div>
            </div>

            {sigMode === 'electronic' && (
              <div className='space-y-2.5 border-t border-slate-100 pt-2.5'>
                <div className='grid grid-cols-1 gap-1.5 sm:grid-cols-3'>
                  {([0, 1, 2] as const).map((idx) => (
                    <Button
                      key={idx}
                      type='button'
                      size='sm'
                      variant={activeSigIdx === idx ? 'secondary' : 'outline'}
                      onClick={() => {
                        setActiveSigIdx(idx);
                        if (sigSlots[idx].mode !== 'electronic') {
                          updateSigSlot(idx, { mode: 'electronic' });
                        }
                      }}
                      className='h-7 px-2.5 text-[11px]'
                    >
                      {sigSlots[idx].label}
                    </Button>
                  ))}
                </div>
                <div className='grid grid-cols-1 gap-2 sm:grid-cols-2'>
                  <Input
                    value={sigSlots[activeSigIdx].signerName}
                    onChange={(e) =>
                      updateSigSlot(activeSigIdx, { mode: 'electronic', signerName: e.target.value })
                    }
                    placeholder='Nombre del firmante'
                    className='h-8 bg-white text-xs'
                  />
                  <Input
                    value={sigSlots[activeSigIdx].signerRole}
                    onChange={(e) =>
                      updateSigSlot(activeSigIdx, { mode: 'electronic', signerRole: e.target.value })
                    }
                    placeholder='Cargo (ej. Jefe de Operaciones)'
                    className='h-8 bg-white text-xs'
                  />
                </div>
                <div className='grid grid-cols-2 gap-2 sm:flex sm:items-center'>
                  <Button
                    type='button'
                    size='sm'
                    variant={sigSlots[activeSigIdx].style === 'draw' ? 'secondary' : 'outline'}
                    onClick={() => updateSigSlot(activeSigIdx, { style: 'draw' })}
                    className='h-7 px-2.5 text-[11px]'
                  >
                    Dibujar firma
                  </Button>
                  <Button
                    type='button'
                    size='sm'
                    variant={sigSlots[activeSigIdx].style === 'typed' ? 'secondary' : 'outline'}
                    onClick={() => updateSigSlot(activeSigIdx, { style: 'typed' })}
                    className='h-7 px-2.5 text-[11px]'
                  >
                    Firma tipográfica
                  </Button>
                </div>
                {sigSlots[activeSigIdx].style === 'draw' && (
                  <SignaturePadCanvas
                    value={sigSlots[activeSigIdx].drawnDataUrl}
                    onChange={(url) =>
                      updateSigSlot(activeSigIdx, { mode: 'electronic', drawnDataUrl: url })
                    }
                  />
                )}
              </div>
            )}
          </div>

          <div className='flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-600'>
            <IconInfoCircle className='mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700' />
            <span>
              Consulta todos los registros del rango seleccionado (sin limitarse a 10 filas). Usa filtros de Excel y totales dinámicos{' '}
              <code className='rounded bg-white px-1 font-mono text-[10px] text-emerald-800'>=SUBTOTAL(9,...)</code>.
            </span>
          </div>
        </div>

        <DialogFooter className='gap-2'>
          <Button
            type='button'
            variant='outline'
            size='sm'
            onClick={() => onOpenChange(false)}
            disabled={exporting}
            className='w-full sm:w-auto'
          >
            Cancelar
          </Button>
          <Button
            type='button'
            size='sm'
            onClick={handleConfirm}
            disabled={exporting}
            className='w-full gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800 sm:w-auto'
          >
            <IconFileSpreadsheet className='h-4 w-4' />
            {exporting ? 'Generando Excel...' : 'Descargar Excel (.xlsx)'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
