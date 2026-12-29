'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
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
import { ArrowLeft, Check, ChevronDown, Factory, Loader2, PackageCheck, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import inventoryManagementService from '@/features/inventario/services/inventory-management.service';
import type { BatchFormData } from '@/features/compras/types/purchase.types';
import RelatedSelect from '@/features/compras/components/RelatedSelect';
import ExecutiveFormSummaryCard from '@/components/layout/ExecutiveFormSummaryCard';
import UOMSelect from '@/components/produccion/uom-select';
import relatedDataService from '@/features/produccion/services/related-data.service';
import {
  BatchDestination,
  buildAutoBatchId,
  buildBatchDescription,
  DEFAULT_WAREHOUSE_DIRECTO,
} from '@/features/compras/utils/batch-destination';

interface ExistingBatchOption {
  name: string;
  batch_id?: string;
  item?: string;
  item_name?: string;
  batch_qty?: number;
}

export default function NuevoLotePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useTranslation(['purchases', 'common']);
  const [loading, setLoading] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [genFlash, setGenFlash] = useState(false);
  const [genCounter, setGenCounter] = useState(0);

  const initialDestino: BatchDestination =
    (searchParams.get('destino') || '').toUpperCase() === 'DIRECTO' ? 'DIRECTO' : 'PROCESO';
  const [destino, setDestino] = useState<BatchDestination>(initialDestino);
  const [autoEnterStock, setAutoEnterStock] = useState<boolean>(initialDestino === 'DIRECTO');
  const [directUnitCost, setDirectUnitCost] = useState<number>(0);
  const [extraNotes, setExtraNotes] = useState<string>('');

  // Lista desplegable de lotes sugeridos y existentes en ERPNext
  const [batchMenuOpen, setBatchMenuOpen] = useState(false);
  const [batchSearch, setBatchSearch] = useState('');
  const [existingBatches, setExistingBatches] = useState<ExistingBatchOption[]>([]);
  const [loadingBatches, setLoadingBatches] = useState(false);

  const fromQI = searchParams.get('from_qi');

  const [formData, setFormData] = useState<BatchFormData>({
    batch_id: '',
    item: '',
    batch_qty: 0,
    expiry_date: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    stock_uom: 'Kg'
  });

  const [sourceInfo, setSourceInfo] = useState<{
    id: string;
    type: string;
    reference_name?: string;
  } | null>(null);

  // Cargar lotes existentes desde ERPNext (filtrados por el ítem seleccionado si hay uno)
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

  const suggestedCodes = useMemo(() => {
    const now = new Date();
    const datePart = now.toISOString().slice(0, 10).replace(/-/g, '');
    const tag = destino === 'DIRECTO' ? 'INV' : 'MP';
    const prefix = formData.item
      ? formData.item.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 8)
      : tag;
    const nextNum = String(existingBatches.length + 1).padStart(3, '0');
    return [
      `${tag}-${prefix}-${datePart}-${nextNum}`,
      `LOTE-${prefix}-${datePart}-${nextNum}`,
      `${tag}-${nextNum}`,
    ];
  }, [formData.item, existingBatches.length, destino]);

  const filteredExistingBatches = useMemo(() => {
    const q = batchSearch.trim().toLowerCase();
    if (!q) return existingBatches.slice(0, 30);
    return existingBatches
      .filter(
        (b) =>
          (b.name || '').toLowerCase().includes(q) ||
          (b.batch_id || '').toLowerCase().includes(q) ||
          (b.item_name || '').toLowerCase().includes(q) ||
          (b.item || '').toLowerCase().includes(q),
      )
      .slice(0, 30);
  }, [existingBatches, batchSearch]);

  const handleDestinoChange = (next: BatchDestination) => {
    setDestino(next);
    setAutoEnterStock(next === 'DIRECTO');
    if (formData.batch_id) {
      const swapped = formData.batch_id.replace(/^(MP|INV)-/i, `${next === 'DIRECTO' ? 'INV' : 'MP'}-`);
      setFormData((prev) => ({ ...prev, batch_id: swapped }));
    }
  };

  const handleGenerateBatchId = () => {
    const nextCount = genCounter + 1;
    setGenCounter(nextCount);
    const nextId = buildAutoBatchId(formData.item, destino, nextCount > 1 ? nextCount : 0);
    setFormData((prev) => ({ ...prev, batch_id: nextId }));
    setError(null);
    setGenFlash(true);
    window.setTimeout(() => setGenFlash(false), 1600);
  };

  useEffect(() => {
    if (fromQI) {
      prepareFromQI(fromQI);
    }
  }, [fromQI]);

  const prepareFromQI = async (qiId: string) => {
    setPreparing(true);
    try {
      const response = await purchaseManagementService.prepareBatchFromQualityInspection(qiId);
      if (response.success) {
        const data = response.data;
        setFormData({
          batch_id: data._suggested_batch_id || '',
          item: data.item,
          batch_qty: data.sample_size || 0,
          manufacturing_date: data.manufacturing_date,
          expiry_date: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
          stock_uom: 'Kg'
        });
        setSourceInfo({
          id: data._source_id,
          type: data._source_type,
          reference_name: data.reference_name
        });
      }
    } catch (err: any) {
      console.error(err);
      setError(err?.message || 'Error al cargar la preparación del lote');
    } finally {
      setPreparing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const payload: BatchFormData = {
        ...formData,
        description: buildBatchDescription(destino, extraNotes),
      };
      const response = await purchaseManagementService.createBatch(payload);
      if (response.success) {
        const createdBatchName = response.data?.name || formData.batch_id;

        // Si es Lote Directo a Inventario (reventa) y tiene ingreso automático activado,
        // registramos y confirmamos el ingreso de stock directo a Bodega PT Principal vía BFF.
        if (
          destino === 'DIRECTO' &&
          autoEnterStock &&
          !sourceInfo?.reference_name &&
          Number(formData.batch_qty || 0) > 0
        ) {
          try {
            const today = new Date().toISOString().split('T')[0];
            const seRes = await inventoryManagementService.createStockEntry({
              stock_entry_type: 'Material Receipt',
              purpose: 'Material Receipt',
              posting_date: today,
              company: "Mani's Castle",
              items: [
                {
                  item_code: formData.item,
                  qty: Number(formData.batch_qty),
                  t_warehouse: DEFAULT_WAREHOUSE_DIRECTO,
                  batch_no: createdBatchName,
                  uom: formData.stock_uom || 'Kg',
                  basic_rate: directUnitCost > 0 ? directUnitCost : undefined,
                },
              ],
            });
            const seName = (seRes as any)?.data?.name;
            if (seName) {
              await inventoryManagementService.submitStockEntry(seName);
              toast.success(
                `Lote ${createdBatchName} ingresado directamente a ${DEFAULT_WAREHOUSE_DIRECTO} (listo para venta).`,
              );
            }
          } catch (stockErr: any) {
            toast.warning(
              `Lote ${createdBatchName} creado, pero el ingreso automático a bodega requiere revisión: ${stockErr?.message || 'verifica costo/stock en Inventario'}`,
            );
          }
        }

        // Si venimos de un PR, intentar actualizar el PR con el nuevo lote
        if (sourceInfo?.reference_name && sourceInfo.type === 'Quality Inspection') {
          try {
            await purchaseManagementService.assignBatchToReceipt(
              sourceInfo.reference_name,
              formData.item,
              formData.batch_id
            );
            router.push(`/dashboard/compras/recepciones/detalle/${sourceInfo.reference_name}`);
          } catch (assignError) {
            console.error('Error auto-assigning batch:', assignError);
            router.push(`/dashboard/compras/recepciones/detalle/${sourceInfo.reference_name}`);
          }
        } else if (destino === 'DIRECTO') {
          router.push('/dashboard/compras/lotes-directos');
        } else {
          router.push(`/dashboard/compras/lotes/detalle/${createdBatchName}`);
        }
      } else {
        setError(response.message || t('batch.error_create'));
      }
    } catch (err: any) {
      console.error(err);
      setError(err?.message || t('batch.error_create'));
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field: keyof BatchFormData, value: string | number | boolean) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <div className="w-full space-y-5 p-3 sm:p-4 lg:p-6">
      <div className="flex items-center justify-between rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card">
        <div className="flex items-center gap-3">
          <Link href={destino === 'DIRECTO' ? '/dashboard/compras/lotes-directos' : '/dashboard/compras/lotes/listado'}>
            <Button variant="outline" size="sm" className="h-9 gap-1.5">
              <ArrowLeft className="h-4 w-4" /> {t('common:back')}
            </Button>
          </Link>
          <div>
            <h1 className="text-base font-bold tracking-tight text-foreground sm:text-lg">
              {destino === 'DIRECTO'
                ? 'Nuevo Lote Directo a Inventario (Reventa)'
                : 'Nuevo Lote para Proceso (Empaque y Sellos)'}
            </h1>
          </div>
        </div>
      </div>

      <div className='grid grid-cols-1 items-start gap-4 lg:grid-cols-12'>
        <Card className="lg:col-span-8 rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card">
        <CardHeader>
          <CardTitle>{t('batch.new_title')}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Selector de Destino del Lote: Proceso vs Directo a Inventario */}
            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase text-muted-foreground">
                Tipo / Destino del Lote <span className="text-red-500">*</span>
              </Label>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => handleDestinoChange('PROCESO')}
                  className={
                    destino === 'PROCESO'
                      ? 'flex items-start gap-3 rounded-xl border-2 border-emerald-600 bg-emerald-50/70 p-3.5 text-left transition'
                      : 'flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-emerald-300'
                  }
                >
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800">
                    <Factory className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900">
                      Para Proceso / Empaque (MP)
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Materia prima que pasa por empaque, colocación de sellos o transformación en Producción.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleDestinoChange('DIRECTO')}
                  className={
                    destino === 'DIRECTO'
                      ? 'flex items-start gap-3 rounded-xl border-2 border-blue-600 bg-blue-50/70 p-3.5 text-left transition'
                      : 'flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-blue-300'
                  }
                >
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-800">
                    <PackageCheck className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900">
                      Directo a Inventario / Reventa
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      Producto ya procesado y empacado listo para vender directamente sin pasar por Producción.
                    </p>
                  </div>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <Label htmlFor="batch_id" className="text-xs font-bold uppercase text-muted-foreground">
                    {t('batch.batch_id')} <span className="text-red-500">*</span>
                  </Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleGenerateBatchId}
                    title="Genera automáticamente un código único de lote para evitar duplicados"
                    className={
                      genFlash
                        ? 'h-6 gap-1 border-emerald-500 bg-emerald-600 px-2 text-[11px] text-white hover:bg-emerald-700'
                        : 'h-6 gap-1 border-emerald-300 bg-emerald-50 px-2 text-[11px] text-emerald-800 hover:bg-emerald-100'
                    }
                  >
                    {genFlash ? (
                      <>
                        <Check className="h-3 w-3" /> ID generado
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3 w-3" /> Generar ID
                      </>
                    )}
                  </Button>
                </div>

                {/* Campo desplegable de ancho completo (editable + lista directa de lotes sugeridos y el sistema) */}
                <Popover open={batchMenuOpen} onOpenChange={setBatchMenuOpen}>
                  <PopoverTrigger asChild>
                    <div className="relative flex w-full items-center">
                      <Input
                        id="batch_id"
                        value={formData.batch_id}
                        onFocus={() => setBatchMenuOpen(true)}
                        onClick={() => setBatchMenuOpen(true)}
                        onChange={(e) => {
                          handleInputChange('batch_id', e.target.value);
                          setBatchSearch(e.target.value);
                          if (!batchMenuOpen) setBatchMenuOpen(true);
                        }}
                        placeholder="Seleccionar o escribir ID de lote..."
                        autoComplete="off"
                        className="h-9 w-full bg-white pr-9 font-mono text-sm font-medium"
                        required
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setBatchMenuOpen((prev) => !prev);
                        }}
                        aria-label="Desplegar lista de lotes"
                        className="absolute right-2 flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        <ChevronDown className={`h-4 w-4 transition-transform ${batchMenuOpen ? 'rotate-180' : ''}`} />
                      </button>
                    </div>
                  </PopoverTrigger>
                  <PopoverContent
                    align="start"
                    onOpenAutoFocus={(e) => e.preventDefault()}
                    className="w-[var(--radix-popover-trigger-width)] min-w-[280px] p-2"
                  >
                    <div className="space-y-2">
                      <Input
                        placeholder="Buscar lote existente o filtrar..."
                        value={batchSearch}
                        onChange={(e) => setBatchSearch(e.target.value)}
                        className="h-8 text-xs"
                      />

                      <div>
                        <div className="px-1.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                          Códigos sugeridos (nuevos)
                        </div>
                        <div className="space-y-0.5">
                          {suggestedCodes.map((code) => (
                            <button
                              key={code}
                              type="button"
                              onClick={() => {
                                handleInputChange('batch_id', code);
                                setBatchSearch('');
                                setBatchMenuOpen(false);
                              }}
                              className="flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left font-mono text-xs hover:bg-emerald-50 hover:text-emerald-900"
                            >
                              <span>{code}</span>
                              <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-sans text-[10px] font-medium text-emerald-800">
                                Nuevo
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="border-t pt-1.5">
                        <div className="px-1.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                          Lotes registrados en el sistema ({existingBatches.length})
                        </div>
                        <div className="max-h-48 space-y-0.5 overflow-y-auto">
                          {loadingBatches ? (
                            <div className="px-2 py-2 text-xs text-muted-foreground">
                              Cargando lotes...
                            </div>
                          ) : filteredExistingBatches.length === 0 ? (
                            <div className="px-2 py-2 text-xs text-muted-foreground">
                              Sin lotes registrados para este producto.
                            </div>
                          ) : (
                            filteredExistingBatches.map((b) => (
                              <button
                                key={b.name}
                                type="button"
                                onClick={() => {
                                  setFormData((prev) => ({
                                    ...prev,
                                    batch_id: b.batch_id || b.name,
                                    item: prev.item || b.item || '',
                                  }));
                                  setBatchSearch('');
                                  setBatchMenuOpen(false);
                                }}
                                className="flex w-full flex-col rounded-md px-2 py-1.5 text-left hover:bg-muted"
                              >
                                <span className="font-mono text-xs font-medium text-foreground">
                                  {b.batch_id || b.name}
                                </span>
                                <span className="text-[10px] text-muted-foreground">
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
              <div>
                <RelatedSelect
                  label={t('batch.item_code')}
                  value={formData.item}
                  onChange={(value) => {
                    setFormData((prev) => ({
                      ...prev,
                      item: value,
                      batch_id: prev.batch_id || buildAutoBatchId(value, destino),
                    }));
                  }}
                  entityType="item"
                  placeholder={t('batch.select_item')}
                  useCombobox
                  required
                />
              </div>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div>
                <Label htmlFor="batch_qty" className="text-xs font-bold uppercase text-muted-foreground mb-2 block">
                  {t('batch.batch_qty')}
                </Label>
                <NumberInput
                  id="batch_qty"
                  value={formData.batch_qty || 0}
                  onChange={(value) => handleInputChange('batch_qty', value)}
                  decimals={0}
                  required
                />
              </div>
              <div>
                <Label htmlFor="manufacturing_date" className="text-xs font-bold uppercase text-muted-foreground mb-2 block">
                  {t('batch.manufacturing_date')}
                </Label>
                <Input
                  id="manufacturing_date"
                  type="date"
                  value={formData.manufacturing_date || ''}
                  onChange={(e) => handleInputChange('manufacturing_date', e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="expiry_date" className="text-xs font-bold uppercase text-muted-foreground mb-2 block">
                  {t('batch.expiry_date')}
                </Label>
                <Input
                  id="expiry_date"
                  type="date"
                  value={formData.expiry_date || ''}
                  onChange={(e) => handleInputChange('expiry_date', e.target.value)}
                  required
                />
              </div>
              <div>
                <UOMSelect
                  label="Unidad de Medida (UOM)"
                  value={formData.stock_uom || 'Kg'}
                  onChange={(value) => handleInputChange('stock_uom', value)}
                  required
                />
              </div>
            </div>

            {destino === 'DIRECTO' && !sourceInfo?.reference_name && (
              <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4 space-y-3">
                <label className="flex cursor-pointer items-start gap-2.5 text-sm font-medium text-blue-950">
                  <input
                    type="checkbox"
                    checked={autoEnterStock}
                    onChange={(e) => setAutoEnterStock(e.target.checked)}
                    className="mt-1 h-4 w-4 rounded border-blue-400 text-blue-700"
                  />
                  <span>
                    Ingresar stock automáticamente a <strong>{DEFAULT_WAREHOUSE_DIRECTO}</strong> (disponible de inmediato en Inventario y Ventas/POS)
                  </span>
                </label>
                {autoEnterStock && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <Label className="mb-1 block text-xs font-semibold text-blue-900">
                        Costo Unitario de Compra (COP, opcional)
                      </Label>
                      <NumberInput
                        value={directUnitCost}
                        onChange={(val) => setDirectUnitCost(val)}
                        decimals={0}
                      />
                    </div>
                    <div>
                      <Label className="mb-1 block text-xs font-semibold text-blue-900">
                        Observación / Proveedor (opcional)
                      </Label>
                      <Input
                        value={extraNotes}
                        onChange={(e) => setExtraNotes(e.target.value)}
                        placeholder="Ej: Compra lista para venta directa"
                        className="h-9 bg-white text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="flex gap-2 justify-end pt-4 border-t">
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => router.push('/dashboard/compras/lotes/listado')}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={loading} className="bg-emerald-700 px-8 text-white hover:bg-emerald-800">
                {loading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                {loading ? 'Creando lote...' : 'Crear Lote'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
      <ExecutiveFormSummaryCard
        title="Resumen de Lote"
        badgeText={destino === 'DIRECTO' ? 'Comercial (INV-*)' : 'Proceso (MP-*)'}
        badgeTone={destino === 'DIRECTO' ? 'sky' : 'emerald'}
        rows={[
          { label: 'Destino', value: destino === 'DIRECTO' ? 'Directo a Inventario' : 'Proceso / Empaque MP' },
          { label: 'Ingreso Automático', value: autoEnterStock ? 'Sí (Crea Stock)' : 'Solo registro de lote' },
          { label: 'Costo Unitario', value: directUnitCost > 0 ? `$${directUnitCost.toLocaleString('es-CO')}` : 'Opcional', highlight: true },
        ]}
        checklistTitle="Trazabilidad FEFO"
        checklistItems={[
          'Genera etiqueta oficial Código de Barras (Code 128)',
          'Control automático de vencimientos y cuarentena',
          'Disponible en vivo para Producción o Ventas',
        ]}
      />
      </div>
    </div>
  );
}

