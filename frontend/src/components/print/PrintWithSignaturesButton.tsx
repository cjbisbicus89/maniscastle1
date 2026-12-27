'use client';

import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  IconCheck,
  IconEdit,
  IconPencil,
  IconPrinter,
  IconSignature,
  IconSparkles,
  IconWritingSign,
} from '@tabler/icons-react';
import SignaturePadCanvas from './SignaturePadCanvas';
import {
  formatSignatureTimestamp,
  generateVerificationCode,
  loadDocumentSignatures,
  loadSavedSignatureProfile,
  saveDocumentSignatures,
  saveSignatureProfile,
  type SignatureMode,
  type SignatureSlotData,
} from './signature-types';

interface PrintWithSignaturesButtonProps {
  documentCode: string;
  signatureLabels: [string, string, string];
  slots: [SignatureSlotData, SignatureSlotData, SignatureSlotData];
  onChangeSlots: (slots: [SignatureSlotData, SignatureSlotData, SignatureSlotData]) => void;
  buttonLabel?: string;
  className?: string;
}

export function usePrintSignatures(
  documentCode: string,
  signatureLabels: [string, string, string],
) {
  const [slots, setSlots] = useState<[SignatureSlotData, SignatureSlotData, SignatureSlotData]>(
    () => loadDocumentSignatures(documentCode, signatureLabels),
  );

  useEffect(() => {
    if (!documentCode) return;
    setSlots(loadDocumentSignatures(documentCode, signatureLabels));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documentCode, signatureLabels[0], signatureLabels[1], signatureLabels[2]]);

  return { slots, setSlots };
}

export default function PrintWithSignaturesButton({
  documentCode,
  signatureLabels,
  slots,
  onChangeSlots,
  buttonLabel = 'Imprimir',
  className = 'h-9 gap-1.5',
}: PrintWithSignaturesButtonProps) {
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState<0 | 1 | 2>(0);
  const [draft, setDraft] =
    useState<[SignatureSlotData, SignatureSlotData, SignatureSlotData]>(slots);
  const [globalMode, setGlobalMode] = useState<SignatureMode>('manual');
  const [rememberSignature, setRememberSignature] = useState(true);
  const [hasSavedProfile, setHasSavedProfile] = useState(false);

  const electronicCount = slots.filter(
    (s) => s.mode === 'electronic' && (s.signerName.trim() || s.drawnDataUrl),
  ).length;

  const handleOpen = () => {
    setDraft(slots);
    const anyElectronic = slots.some((s) => s.mode === 'electronic');
    setGlobalMode(anyElectronic ? 'electronic' : 'manual');
    setHasSavedProfile(Boolean(loadSavedSignatureProfile()));
    setActiveIdx(0);
    setOpen(true);
  };

  const updateSlot = (idx: 0 | 1 | 2, patch: Partial<SignatureSlotData>) => {
    setDraft((prev) => {
      const next = [...prev] as [SignatureSlotData, SignatureSlotData, SignatureSlotData];
      next[idx] = { ...next[idx], ...patch };
      return next;
    });
  };

  const handleSelectGlobalMode = (mode: SignatureMode) => {
    setGlobalMode(mode);
    if (mode === 'manual') {
      setDraft((prev) =>
        prev.map((s) => ({ ...s, mode: 'manual' })) as [
          SignatureSlotData,
          SignatureSlotData,
          SignatureSlotData,
        ],
      );
    } else {
      // Activa el primer espacio en modo electrónico automáticamente para agilizar
      setDraft((prev) => {
        const next = [...prev] as [SignatureSlotData, SignatureSlotData, SignatureSlotData];
        if (!next.some((s) => s.mode === 'electronic')) {
          const saved = loadSavedSignatureProfile();
          next[0] = {
            ...next[0],
            mode: 'electronic',
            signerName: next[0].signerName || saved?.signerName || '',
            signerRole: next[0].signerRole || saved?.signerRole || '',
            style: saved?.style || next[0].style || 'draw',
            drawnDataUrl: next[0].drawnDataUrl || saved?.drawnDataUrl,
          };
        }
        return next;
      });
    }
  };

  const applySavedProfileToSlot = (idx: 0 | 1 | 2) => {
    const saved = loadSavedSignatureProfile();
    if (!saved) return;
    updateSlot(idx, {
      mode: 'electronic',
      signerName: saved.signerName,
      signerRole: saved.signerRole,
      style: saved.style,
      drawnDataUrl: saved.drawnDataUrl,
    });
  };

  const triggerPrint = (
    finalSlots: [SignatureSlotData, SignatureSlotData, SignatureSlotData],
  ) => {
    onChangeSlots(finalSlots);
    saveDocumentSignatures(documentCode, finalSlots);
    setOpen(false);
    // Esperar a que termine la animación de cierre de Radix Dialog (200ms)
    // y se libere el bloqueo de scroll del body antes de abrir la vista de impresión.
    setTimeout(() => {
      window.requestAnimationFrame(() => {
        window.print();
      });
    }, 380);
  };

  const handleConfirmPrint = () => {
    const nowStr = formatSignatureTimestamp();
    const stamped = draft.map((slot, idx) => {
      if (slot.mode === 'electronic' && (slot.signerName.trim() || slot.drawnDataUrl)) {
        const signedAt = slot.signedAt || nowStr;
        const verificationCode =
          slot.verificationCode ||
          generateVerificationCode(documentCode, idx, slot.signerName || slot.label, signedAt);
        return {
          ...slot,
          signedAt,
          verificationCode,
        };
      }
      return {
        ...slot,
        mode: 'manual' as SignatureMode,
      };
    }) as [SignatureSlotData, SignatureSlotData, SignatureSlotData];

    if (rememberSignature) {
      const current = stamped[activeIdx];
      if (current.mode === 'electronic' && (current.signerName.trim() || current.drawnDataUrl)) {
        saveSignatureProfile({
          signerName: current.signerName,
          signerRole: current.signerRole,
          style: current.style,
          drawnDataUrl: current.drawnDataUrl,
        });
      }
    }

    triggerPrint(stamped);
  };

  const activeSlot = draft[activeIdx];

  return (
    <>
      <Button variant='outline' size='sm' onClick={handleOpen} className={className}>
        <IconPrinter className='h-4 w-4' />
        <span>{buttonLabel}</span>
        {electronicCount > 0 && (
          <Badge
            variant='outline'
            className='ml-1 border-emerald-300 bg-emerald-50 px-1.5 py-0 text-[10px] font-semibold text-emerald-800'
          >
            {electronicCount} firma{electronicCount > 1 ? 's' : ''}
          </Badge>
        )}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className='max-w-2xl print:hidden'>
          <DialogHeader>
            <DialogTitle className='flex items-center gap-2 text-base'>
              <IconSignature className='h-5 w-5 text-emerald-700' />
              Imprimir Documento y Configurar Firmas
            </DialogTitle>
            <DialogDescription>
              Elige si deseas imprimir con espacios para <strong>Firma Manual</strong> o incluir{' '}
              <strong>Firma Electrónica</strong> trazada o tipográfica en{' '}
              <span className='font-mono font-semibold text-foreground'>{documentCode}</span>.
            </DialogDescription>
          </DialogHeader>

          {/* Selector principal: Manual vs Electrónica */}
          <div className='grid grid-cols-2 gap-3'>
            <button
              type='button'
              onClick={() => handleSelectGlobalMode('manual')}
              className={`flex items-start gap-3 rounded-xl border p-3 text-left transition-all ${
                globalMode === 'manual'
                  ? 'border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600'
                  : 'border-border bg-white hover:bg-muted/30'
              }`}
            >
              <span className='mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700'>
                <IconPencil className='h-4 w-4' />
              </span>
              <div>
                <p className='text-sm font-semibold text-foreground'>Firma Manual</p>
                <p className='text-xs text-muted-foreground'>
                  Líneas en blanco limpias para firmar a mano con bolígrafo al imprimir.
                </p>
              </div>
            </button>

            <button
              type='button'
              onClick={() => handleSelectGlobalMode('electronic')}
              className={`flex items-start gap-3 rounded-xl border p-3 text-left transition-all ${
                globalMode === 'electronic'
                  ? 'border-emerald-600 bg-emerald-50/70 ring-1 ring-emerald-600'
                  : 'border-border bg-white hover:bg-muted/30'
              }`}
            >
              <span className='mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700'>
                <IconWritingSign className='h-4 w-4' />
              </span>
              <div>
                <p className='text-sm font-semibold text-foreground'>Firma Electrónica</p>
                <p className='text-xs text-muted-foreground'>
                  Firma en pantalla (trazo o cursiva) con fecha, hora y código de verificación.
                </p>
              </div>
            </button>
          </div>

          {/* Configuración por cada espacio de firma */}
          {globalMode === 'electronic' && (
            <div className='space-y-3 rounded-xl border bg-muted/20 p-3.5'>
              {/* Pestañas de los 3 espacios */}
              <div className='grid grid-cols-1 gap-2 sm:grid-cols-3'>
                {([0, 1, 2] as const).map((idx) => {
                  const s = draft[idx];
                  const isSigned =
                    s.mode === 'electronic' && Boolean(s.signerName.trim() || s.drawnDataUrl);
                  return (
                    <button
                      key={idx}
                      type='button'
                      onClick={() => setActiveIdx(idx)}
                      className={`flex items-center justify-between gap-1.5 rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition-all ${
                        activeIdx === idx
                          ? 'border-emerald-600 bg-white text-emerald-950 shadow-xs'
                          : 'border-transparent bg-white/60 text-muted-foreground hover:bg-white'
                      }`}
                    >
                      <span className='truncate'>{signatureLabels[idx]}</span>
                      {isSigned ? (
                        <span className='flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white'>
                          <IconCheck className='h-2.5 w-2.5' />
                        </span>
                      ) : (
                        <span className='shrink-0 text-[10px] text-muted-foreground'>Manual</span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Control individual del espacio seleccionado */}
              <div className='space-y-3 rounded-lg border bg-white p-3.5'>
                <div className='flex flex-wrap items-center justify-between gap-2'>
                  <div className='flex items-center gap-2'>
                    <span className='text-xs font-semibold text-foreground'>
                      {signatureLabels[activeIdx]}:
                    </span>
                    <div className='inline-flex rounded-md border bg-muted/30 p-0.5 text-xs'>
                      <button
                        type='button'
                        onClick={() => updateSlot(activeIdx, { mode: 'manual' })}
                        className={`rounded px-2.5 py-1 font-medium transition ${
                          activeSlot.mode === 'manual'
                            ? 'bg-white text-foreground shadow-xs'
                            : 'text-muted-foreground'
                        }`}
                      >
                        Manual
                      </button>
                      <button
                        type='button'
                        onClick={() => updateSlot(activeIdx, { mode: 'electronic' })}
                        className={`rounded px-2.5 py-1 font-medium transition ${
                          activeSlot.mode === 'electronic'
                            ? 'bg-emerald-700 text-white shadow-xs'
                            : 'text-muted-foreground'
                        }`}
                      >
                        Electrónica
                      </button>
                    </div>
                  </div>

                  {hasSavedProfile && (
                    <Button
                      type='button'
                      variant='outline'
                      size='sm'
                      onClick={() => applySavedProfileToSlot(activeIdx)}
                      className='h-7 gap-1 border-emerald-300 text-xs text-emerald-800 hover:bg-emerald-50'
                    >
                      <IconSparkles className='h-3.5 w-3.5' />
                      Cargar mi firma guardada
                    </Button>
                  )}
                </div>

                {activeSlot.mode === 'manual' ? (
                  <p className='rounded-md bg-muted/30 px-3 py-2.5 text-xs text-muted-foreground'>
                    Este espacio (<strong>{signatureLabels[activeIdx]}</strong>) saldrá en blanco
                    para firma manual con bolígrafo. Cambia a <strong>Electrónica</strong> arriba si
                    deseas firmarlo ahora.
                  </p>
                ) : (
                  <div className='space-y-3'>
                    <div className='grid grid-cols-1 gap-2.5 sm:grid-cols-2'>
                      <div className='space-y-1'>
                        <Label className='text-xs'>Nombre completo del firmante *</Label>
                        <Input
                          value={activeSlot.signerName}
                          onChange={(e) => updateSlot(activeIdx, { signerName: e.target.value })}
                          placeholder='Ej. Diego Rodríguez'
                          className='h-8 text-xs'
                        />
                      </div>
                      <div className='space-y-1'>
                        <Label className='text-xs'>Cargo o Cédula (opcional)</Label>
                        <Input
                          value={activeSlot.signerRole}
                          onChange={(e) => updateSlot(activeIdx, { signerRole: e.target.value })}
                          placeholder='Ej. Jefe de Compras / CC 1085...'
                          className='h-8 text-xs'
                        />
                      </div>
                    </div>

                    {/* Tipo de trazo: Dibujada vs Tipográfica */}
                    <div className='flex items-center gap-2'>
                      <span className='text-xs text-muted-foreground'>Estilo:</span>
                      <Button
                        type='button'
                        size='sm'
                        variant={activeSlot.style === 'draw' ? 'default' : 'outline'}
                        onClick={() => updateSlot(activeIdx, { style: 'draw' })}
                        className={`h-7 gap-1 text-xs ${
                          activeSlot.style === 'draw' ? 'bg-emerald-700 hover:bg-emerald-800' : ''
                        }`}
                      >
                        <IconEdit className='h-3.5 w-3.5' />
                        Trazar firma
                      </Button>
                      <Button
                        type='button'
                        size='sm'
                        variant={activeSlot.style === 'typed' ? 'default' : 'outline'}
                        onClick={() => updateSlot(activeIdx, { style: 'typed' })}
                        className={`h-7 gap-1 text-xs ${
                          activeSlot.style === 'typed' ? 'bg-emerald-700 hover:bg-emerald-800' : ''
                        }`}
                      >
                        <IconSignature className='h-3.5 w-3.5' />
                        Firma tipográfica
                      </Button>
                    </div>

                    {activeSlot.style === 'draw' ? (
                      <SignaturePadCanvas
                        value={activeSlot.drawnDataUrl}
                        onChange={(dataUrl) =>
                          updateSlot(activeIdx, { drawnDataUrl: dataUrl, signedAt: undefined })
                        }
                      />
                    ) : (
                      <div className='flex h-24 flex-col items-center justify-center rounded-lg border bg-slate-50/60 px-4'>
                        <span
                          className='text-3xl italic text-slate-900'
                          style={{
                            fontFamily:
                              "'Brush Script MT', 'Segoe Script', 'Georgia', cursive, serif",
                          }}
                        >
                          {activeSlot.signerName.trim() || 'Tu nombre aparecerá aquí'}
                        </span>
                        <span className='mt-1 text-[10px] text-muted-foreground'>
                          Vista previa de firma electrónica tipográfica
                        </span>
                      </div>
                    )}

                    <label className='flex cursor-pointer items-center gap-2 text-xs text-muted-foreground'>
                      <input
                        type='checkbox'
                        checked={rememberSignature}
                        onChange={(e) => setRememberSignature(e.target.checked)}
                        className='h-3.5 w-3.5 accent-emerald-700'
                      />
                      Guardar esta firma en mi equipo para reutilizarla en otros documentos
                    </label>
                  </div>
                )}
              </div>
            </div>
          )}

          <DialogFooter className='gap-2 sm:justify-between'>
            <Button type='button' variant='ghost' size='sm' onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <div className='flex flex-wrap gap-2'>
              {globalMode === 'electronic' && (
                <Button
                  type='button'
                  variant='outline'
                  size='sm'
                  onClick={() =>
                    triggerPrint(
                      draft.map((s) => ({ ...s, mode: 'manual' })) as [
                        SignatureSlotData,
                        SignatureSlotData,
                        SignatureSlotData,
                      ],
                    )
                  }
                >
                  Imprimir solo manual
                </Button>
              )}
              <Button
                type='button'
                size='sm'
                onClick={handleConfirmPrint}
                className='gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800'
              >
                <IconPrinter className='h-4 w-4' />
                Imprimir Documento
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
