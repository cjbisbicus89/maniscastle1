'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import PageContainer from '@/components/layout/page-container';
import ExecutiveFormSummaryCard from '@/components/layout/ExecutiveFormSummaryCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NumberInput } from '@/components/ui/number-input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  IconArrowLeft,
  IconCheck,
  IconChevronDown,
  IconKey,
  IconLoader2,
  IconSparkles,
} from '@tabler/icons-react';
import productionManagementService from '@/features/produccion/services/production-management.service';
import relatedDataService from '@/features/produccion/services/related-data.service';
import RelatedSelect from '@/features/produccion/components/RelatedSelect';

interface ExistingBatchOption {
  name: string;
  batch_id?: string;
  item?: string;
  item_name?: string;
  batch_qty?: number;
}

function formatBatchError(raw: string): string {
  const lower = raw.toLowerCase();
  if (lower.includes('cannot unpack') || lower.includes('nonetype')) {
    return 'Debes seleccionar un producto válido registrado en el sistema antes de crear el lote.';
  }
  if (lower.includes('has batch no') || lower.includes('batch no is not') || lower.includes('no está habilitado')) {
    return 'El producto seleccionado no tiene activado el manejo por Lotes (Has Batch No) en el catálogo del sistema.';
  }
  if (lower.includes('duplicate') || lower.includes('already exists') || lower.includes('ya existe')) {
    return 'Ya existe un lote con ese mismo ID. Usa el botón "Generar ID" o elige un código nuevo.';
  }
  return raw;
}

function buildAutoBatchId(itemCode: string, seqOffset = 0): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  const prefix = itemCode
    ? itemCode.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 8)
    : 'LOTE';
  const suffix = seqOffset > 0 ? `-${String(seqOffset).padStart(2, '0')}` : '';
  return `PT-${prefix}-${y}${m}${d}-${hh}${mm}${ss}${suffix}`;
}

export default function LotesPtNuevoPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fromQI = searchParams.get('from_qi');

  const [loading, setLoading] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [genFlash, setGenFlash] = useState(false);
  const [genCounter, setGenCounter] = useState(0);

  // Lista desplegable de lotes existentes / sugeridos
  const [batchMenuOpen, setBatchMenuOpen] = useState(false);
  const [batchSearch, setBatchSearch] = useState('');
  const [existingBatches, setExistingBatches] = useState<ExistingBatchOption[]>([]);
  const [loadingBatches, setLoadingBatches] = useState(false);

  const today = new Date().toISOString().split('T')[0];
  const defaultExpiry = new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  const [formData, setFormData] = useState({
    item: '',
    batch_id: '',
    batch_qty: 1,
    manufacturing_date: today,
    expiry_date: defaultExpiry,
    description: '',
  });

  // Cargar lotes existentes (filtrados por el ítem seleccionado si hay uno)
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        setLoadingBatches(true);
        const res = await relatedDataService.getBatches(
          formData.item ? { item: formData.item } : undefined,
        );
        const rows: ExistingBatchOption[] = Array.isArray(res?.data?.data)
          ? res.data.data
          : Array.isArray(res?.data)
            ? (res.data as any)
            : [];
        if (active) setExistingBatches(rows);
      } catch {
        if (active) setExistingBatches([]);
      } finally {
        if (active) setLoadingBatches(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [formData.item]);

  // Precargar desde Control de Calidad (?from_qi=)
  useEffect(() => {
    if (!fromQI) return;
    let active = true;
    (async () => {
      try {
        setPreparing(true);
        const res = await productionManagementService.getQualityInspectionPT(fromQI);
        if (active && res.success && res.data) {
          const itemCode = res.data.item_code || '';
          const suggestedId = res.data.batch_no || buildAutoBatchId(itemCode);
          setFormData((prev) => ({
            ...prev,
            item: itemCode || prev.item,
            batch_id: suggestedId,
            description: `Generado desde Control de Calidad ${fromQI}`,
          }));
        }
      } catch {
        // Permitir diligenciamiento manual
      } finally {
        if (active) setPreparing(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [fromQI]);

  // Sugerencias automáticas basadas en el producto seleccionado
  const suggestedCodes = useMemo(() => {
    const now = new Date();
    const datePart = now.toISOString().slice(0, 10).replace(/-/g, '');
    const prefix = formData.item
      ? formData.item.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 8)
      : 'LOTE';
    const nextNum = String(existingBatches.length + 1).padStart(3, '0');
    return [
      `PT-${prefix}-${datePart}-${nextNum}`,
      `LOTE-${prefix}-${datePart}-${nextNum}`,
      `BATCH-${prefix}-${nextNum}`,
    ];
  }, [formData.item, existingBatches.length]);

  const filteredExistingBatches = useMemo(() => {
    const q = batchSearch.trim().toLowerCase();
    if (!q) return existingBatches.slice(0, 30);
    return existingBatches
      .filter(
        (b) =>
          (b.name || '').toLowerCase().includes(q) ||
          (b.item_name || '').toLowerCase().includes(q) ||
          (b.item || '').toLowerCase().includes(q),
      )
      .slice(0, 30);
  }, [existingBatches, batchSearch]);

  const handleGenerateBatchId = () => {
    const nextCount = genCounter + 1;
    setGenCounter(nextCount);
    const nextId = buildAutoBatchId(formData.item, nextCount > 1 ? nextCount : 0);
    setFormData((prev) => ({
      ...prev,
      batch_id: nextId,
    }));
    setError(null);
    setGenFlash(true);
    window.setTimeout(() => setGenFlash(false), 1600);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.item.trim()) {
      setError('Selecciona un Producto Terminado de la lista antes de crear el lote.');
      return;
    }
    if (!formData.batch_id.trim()) {
      setError('Ingresa un ID de Lote, selecciónalo en la lista desplegable o presiona "Generar ID".');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const payload: Record<string, unknown> = {
        item: formData.item.trim(),
        batch_id: formData.batch_id.trim(),
        batch_qty: Number(formData.batch_qty || 0),
        manufacturing_date: formData.manufacturing_date || today,
      };
      if (formData.expiry_date) {
        payload.expiry_date = formData.expiry_date;
      }
      if (formData.description.trim()) {
        payload.description = formData.description.trim();
      }

      const response = await productionManagementService.createBatchPT(payload as any);
      if (response.success) {
        const createdId = response.data?.name || formData.batch_id.trim();
        router.push(`/dashboard/produccion/lotes-pt/detalle/${encodeURIComponent(createdId)}`);
      } else {
        setError(formatBatchError(response.message || 'No se pudo crear el lote de producto terminado.'));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al crear lote';
      setError(formatBatchError(msg));
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageContainer scrollable>
      <div className='w-full min-w-0 space-y-4'>
        {/* Encabezado corporativo */}
        <div className='flex flex-col justify-between gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card sm:flex-row sm:items-center'>
          <div className='flex items-center gap-3'>
            <Link href='/dashboard/produccion/lotes-pt/listado'>
              <Button variant='outline' size='sm' className='h-9 gap-1.5'>
                <IconArrowLeft className='h-4 w-4' /> Volver
              </Button>
            </Link>
            <span className='flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70'>
              <IconKey className='h-4 w-4' />
            </span>
            <div>
              <h1 className='text-base font-bold tracking-tight text-foreground sm:text-lg'>
                Nuevo Lote de Producto Terminado
              </h1>
            </div>
          </div>
        </div>

        {/* Tarjeta del formulario */}
        <div className='grid grid-cols-1 items-start gap-4 lg:grid-cols-12'>
        <Card className='lg:col-span-8 rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card'>
          <CardHeader className='border-b border-emerald-950/10 pb-4'>
            <CardTitle className='text-base font-semibold'>Datos del Lote PT</CardTitle>
          </CardHeader>
          <CardContent className='pt-5'>
            <form onSubmit={handleSubmit} className='space-y-6'>
              {error && (
                <Alert variant='destructive'>
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {preparing && (
                <div className='flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800'>
                  <IconLoader2 className='h-4 w-4 animate-spin' />
                  Cargando datos sugeridos desde Control de Calidad ({fromQI})...
                </div>
              )}

              <div className='grid grid-cols-1 gap-5 md:grid-cols-2'>
                <div>
                  <RelatedSelect
                    label='Producto Terminado (Ítem) *'
                    value={formData.item}
                    onChange={(value) => {
                      setFormData((prev) => ({
                        ...prev,
                        item: value,
                        batch_id: prev.batch_id || buildAutoBatchId(value),
                      }));
                    }}
                    entityType='item'
                    placeholder='Seleccionar producto del catálogo...'
                    required
                  />
                </div>

                <div>
                  <div className='mb-1.5 flex items-center justify-between gap-2'>
                    <Label htmlFor='batch_id' className='text-xs font-semibold text-foreground'>
                      ID de Lote <span className='text-red-500'>*</span>
                    </Label>
                    <Button
                      type='button'
                      variant='outline'
                      size='sm'
                      onClick={handleGenerateBatchId}
                      title='Genera automáticamente un código único de lote con fecha y hora para evitar duplicados'
                      className={
                        genFlash
                          ? 'h-6 gap-1 border-emerald-500 bg-emerald-600 px-2 text-[11px] text-white hover:bg-emerald-700'
                          : 'h-6 gap-1 border-emerald-300 bg-emerald-50 px-2 text-[11px] text-emerald-800 hover:bg-emerald-100'
                      }
                    >
                      {genFlash ? (
                        <>
                          <IconCheck className='h-3 w-3' /> ID generado
                        </>
                      ) : (
                        <>
                          <IconSparkles className='h-3 w-3' /> Generar ID
                        </>
                      )}
                    </Button>
                  </div>

                  {/* Input editable + lista desplegable de lotes sugeridos y existentes */}
                  <div className='flex items-center gap-1.5'>
                    <Input
                      id='batch_id'
                      placeholder='Escribe o elige un código de lote...'
                      value={formData.batch_id}
                      onChange={(e) => setFormData((prev) => ({ ...prev, batch_id: e.target.value }))}
                      className='h-9 flex-1 bg-white font-mono text-sm'
                      required
                    />
                    <Popover open={batchMenuOpen} onOpenChange={setBatchMenuOpen}>
                      <PopoverTrigger asChild>
                        <Button
                          type='button'
                          variant='outline'
                          size='sm'
                          className='h-9 shrink-0 gap-1 bg-white px-2.5 text-xs'
                          title='Abrir lista desplegable de lotes sugeridos y existentes'
                        >
                          Lista
                          <IconChevronDown className='h-3.5 w-3.5 text-muted-foreground' />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent align='end' className='w-80 p-2'>
                        <div className='space-y-2'>
                          <Input
                            placeholder='Buscar lote existente...'
                            value={batchSearch}
                            onChange={(e) => setBatchSearch(e.target.value)}
                            className='h-8 text-xs'
                          />

                          <div>
                            <div className='px-1.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-700'>
                              Códigos sugeridos (nuevos)
                            </div>
                            <div className='space-y-0.5'>
                              {suggestedCodes.map((code) => (
                                <button
                                  key={code}
                                  type='button'
                                  onClick={() => {
                                    setFormData((prev) => ({ ...prev, batch_id: code }));
                                    setBatchMenuOpen(false);
                                  }}
                                  className='flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left font-mono text-xs hover:bg-emerald-50 hover:text-emerald-900'
                                >
                                  <span>{code}</span>
                                  <span className='rounded bg-emerald-100 px-1.5 py-0.5 font-sans text-[10px] font-medium text-emerald-800'>
                                    Nuevo
                                  </span>
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className='border-t pt-1.5'>
                            <div className='px-1.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground'>
                              Lotes registrados en el sistema ({existingBatches.length})
                            </div>
                            <div className='max-h-44 space-y-0.5 overflow-y-auto'>
                              {loadingBatches ? (
                                <div className='px-2 py-2 text-xs text-muted-foreground'>
                                  Cargando lotes...
                                </div>
                              ) : filteredExistingBatches.length === 0 ? (
                                <div className='px-2 py-2 text-xs text-muted-foreground'>
                                  Sin lotes registrados para este producto.
                                </div>
                              ) : (
                                filteredExistingBatches.map((b) => (
                                  <button
                                    key={b.name}
                                    type='button'
                                    onClick={() => {
                                      setFormData((prev) => ({
                                        ...prev,
                                        batch_id: b.batch_id || b.name,
                                        item: prev.item || b.item || '',
                                      }));
                                      setBatchMenuOpen(false);
                                    }}
                                    className='flex w-full flex-col rounded-md px-2 py-1.5 text-left hover:bg-muted'
                                  >
                                    <span className='font-mono text-xs font-medium text-foreground'>
                                      {b.batch_id || b.name}
                                    </span>
                                    <span className='text-[10px] text-muted-foreground'>
                                      {b.item_name || b.item || '-'} · Stock: {b.batch_qty ?? 0}
                                    </span>
                                  </button>
                                ))
                              )}
                            </div>
                          </div>
                        </div>
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>

                <div>
                  <Label htmlFor='batch_qty' className='mb-1.5 block text-xs font-semibold text-foreground'>
                    Cantidad Inicial <span className='text-red-500'>*</span>
                  </Label>
                  <NumberInput
                    id='batch_qty'
                    value={formData.batch_qty || 0}
                    onChange={(value) => setFormData((prev) => ({ ...prev, batch_qty: value }))}
                    decimals={0}
                    required
                  />
                </div>

                <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
                  <div>
                    <Label
                      htmlFor='manufacturing_date'
                      className='mb-1.5 block text-xs font-semibold text-foreground'
                    >
                      Fecha de Fabricación <span className='text-red-500'>*</span>
                    </Label>
                    <Input
                      id='manufacturing_date'
                      type='date'
                      value={formData.manufacturing_date}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, manufacturing_date: e.target.value }))
                      }
                      className='h-9 bg-white'
                      required
                    />
                  </div>
                  <div>
                    <Label
                      htmlFor='expiry_date'
                      className='mb-1.5 block text-xs font-semibold text-foreground'
                    >
                      Fecha de Vencimiento (FEFO)
                    </Label>
                    <Input
                      id='expiry_date'
                      type='date'
                      value={formData.expiry_date}
                      onChange={(e) =>
                        setFormData((prev) => ({ ...prev, expiry_date: e.target.value }))
                      }
                      className='h-9 bg-white'
                    />
                  </div>
                </div>

                <div className='md:col-span-2'>
                  <Label htmlFor='description' className='mb-1.5 block text-xs font-semibold text-foreground'>
                    Observaciones / Notas del Lote
                  </Label>
                  <Input
                    id='description'
                    placeholder='Ej: Tostado lote turno mañana, empaque sellado al vacío...'
                    value={formData.description}
                    onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
                    className='h-9 bg-white'
                  />
                </div>
              </div>

              <div className='flex items-center justify-end gap-2.5 border-t border-emerald-950/10 pt-4'>
                <Link href='/dashboard/produccion/lotes-pt/listado'>
                  <Button type='button' variant='outline' size='sm' className='h-9 px-4'>
                    Cancelar
                  </Button>
                </Link>
                <Button
                  type='submit'
                  size='sm'
                  disabled={loading || preparing}
                  className='h-9 gap-1.5 bg-emerald-700 px-5 text-white hover:bg-emerald-800'
                >
                  {loading ? (
                    <>
                      <IconLoader2 className='h-4 w-4 animate-spin' /> Guardando...
                    </>
                  ) : (
                    <>
                      <IconCheck className='h-4 w-4' /> Crear Lote PT
                    </>
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
        <ExecutiveFormSummaryCard
          title='Resumen Lote Fabricado'
          badgeText='Planta PT'
          badgeTone='emerald'
          rows={[
            { label: 'Lotes Registrados', value: `${existingBatches.length} existente(s)` },
            { label: 'Estándar Etiqueta', value: 'Código de Barras Code 128', highlight: true },
          ]}
          checklistTitle='Trazabilidad de Planta'
          checklistItems={[
            'Asocia el lote al producto terminado fabricado',
            'Registra fecha de fabricación y vencimiento FEFO',
            'Habilita impresión térmica y lectura láser en bodega',
          ]}
        />
        </div>
      </div>
    </PageContainer>
  );
}
