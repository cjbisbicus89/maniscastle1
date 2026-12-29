'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NumberInput } from '@/components/ui/number-input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { IconArrowLeft, IconPlus, IconTrash } from '@tabler/icons-react';
import Link from 'next/link';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
} from '@/components/ui/form';
import productionManagementService from '@/features/produccion/services/production-management.service';
import RelatedSelect from '@/features/produccion/components/RelatedSelect';
import ExecutiveFormSummaryCard from '@/components/layout/ExecutiveFormSummaryCard';

export default function FabricacionNuevaPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fromWO = searchParams.get('from_wo');
  const [loading, setLoading] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [plannedQty, setPlannedQty] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  
  const [formData, setFormData] = useState<any>({
    stock_entry_type: 'Manufacture',
    purpose: 'Manufacture',
    posting_date: new Date().toISOString().split('T')[0],
    company: 'manis castle',
    from_warehouse: '',
    to_warehouse: '',
    work_order: '',
    bom_no: '',
    fg_completed_qty: 0,
    items: []
  });

  useEffect(() => {
    if (fromWO) {
      prepareFromWO(fromWO);
    }
  }, [fromWO]);

  const prepareFromWO = async (woId: string) => {
    try {
      setPreparing(true);
      const response = await productionManagementService.prepareManufacture(woId);
      if (response.success) {
        const data = response.data;
        setPlannedQty(Number(data.fg_completed_qty || 0));
        setFormData({
          stock_entry_type: 'Manufacture',
          purpose: 'Manufacture',
          posting_date: new Date().toISOString().split('T')[0],
          company: data.company,
          to_warehouse: data.fg_warehouse,
          work_order: data.work_order,
          bom_no: data.bom_no,
          fg_completed_qty: data.fg_completed_qty,
          items: data.items.map((item: any) => ({
            item_code: item.item_code,
            item_name: item.item_name,
            qty: item.qty,
            uom: item.uom,
            s_warehouse: item.s_warehouse,
            t_warehouse: item.t_warehouse,
            batch_no: item.batch_no || '',
            is_finished_item: item.is_finished_item ? 1 : 0
          }))
        });
      }
    } catch (err: any) {
      setError(err.message || 'Error al preparar fabricación');
    } finally {
      setPreparing(false);
    }
  };

  const addItem = () => {
    setFormData({
      ...formData,
      items: [...formData.items, { item_code: '', item_name: '', qty: 1, warehouse: '' }]
    });
  };

  const removeItem = (index: number) => {
    setFormData({
      ...formData,
      items: formData.items.filter((_: any, i: number) => i !== index)
    });
  };

  const updateItem = (index: number, field: string, value: any) => {
    const updatedItems = [...formData.items];
    updatedItems[index] = { ...updatedItems[index], [field]: value };
    setFormData({ ...formData, items: updatedItems });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError(null);
      
      const response = await productionManagementService.createStockEntryManufacture(formData);
      if (response.success) {
        router.push('/dashboard/produccion/fabricacion');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear fabricación');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full space-y-4 p-3 sm:p-4 lg:p-6">
      <div className="flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link href="/dashboard/produccion/fabricacion/listado">
            <Button variant="outline" size="sm" className="h-9 gap-1.5 whitespace-nowrap bg-white">
              <IconArrowLeft className="h-4 w-4" /> Volver
            </Button>
          </Link>
          <h1 className="text-base font-bold tracking-tight text-foreground sm:text-lg">
            Nueva Fabricación
          </h1>
        </div>
        {fromWO && (
          <div className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800">
            Preparando desde WO: {fromWO}
          </div>
        )}
      </div>

      <div className='grid grid-cols-1 items-start gap-4 lg:grid-cols-12'>
        <Card className="lg:col-span-8 rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card">
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <Label htmlFor="posting_date" className="mb-1.5 block text-xs font-semibold">
                  Fecha de Producción <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="posting_date"
                  type="date"
                  value={formData.posting_date}
                  onChange={(e) => setFormData({ ...formData, posting_date: e.target.value })}
                  className="h-9 bg-white"
                  required
                />
              </div>
              <div>
                <RelatedSelect
                  label="Compañía *"
                  value={formData.company || 'manis castle'}
                  onChange={(value) => setFormData({ ...formData, company: value })}
                  entityType="company"
                  placeholder="Seleccionar compañía..."
                  required
                />
              </div>
              <div>
                <RelatedSelect
                  label="Orden de Trabajo"
                  value={formData.work_order || ''}
                  onChange={(value) => {
                    setFormData((prev: any) => ({ ...prev, work_order: value }));
                    if (value) prepareFromWO(value);
                  }}
                  entityType="work-order"
                  placeholder="Seleccionar Orden de Trabajo..."
                />
              </div>
              <div>
                <RelatedSelect
                  label="Receta (BOM)"
                  value={formData.bom_no || ''}
                  onChange={(value) => setFormData((prev: any) => ({ ...prev, bom_no: value }))}
                  entityType="bom"
                  placeholder="Seleccionar Receta (BOM)..."
                />
              </div>
              <div>
                <Label htmlFor="fg_completed_qty" className="mb-1.5 block text-xs font-semibold">
                  Cantidad Final Producida <span className="text-red-500">*</span>
                </Label>
                <NumberInput
                  id="fg_completed_qty"
                  value={formData.fg_completed_qty || 0}
                  onChange={(value) => setFormData({ ...formData, fg_completed_qty: value })}
                  decimals={0}
                  className="h-9 bg-white"
                  required
                />
              </div>
              <div>
                <RelatedSelect
                  label="Almacén de Destino (PT) *"
                  value={formData.to_warehouse || ''}
                  onChange={(value) => setFormData((prev: any) => ({ ...prev, to_warehouse: value }))}
                  entityType="warehouse"
                  placeholder="Seleccionar almacén destino..."
                  required
                />
              </div>
            </div>

            {plannedQty > 0 && (() => {
              const produced = Number(formData.fg_completed_qty || 0);
              const mermaUnits = Math.max(0, plannedQty - produced);
              const mermaPct = plannedQty > 0 ? (mermaUnits / plannedQty) * 100 : 0;
              const isHigh = mermaPct > 10;
              const isWarn = mermaPct > 5 && mermaPct <= 10;
              const toneClass = isHigh
                ? 'border-red-200 bg-red-50/70 text-red-800'
                : isWarn
                  ? 'border-amber-200 bg-amber-50/70 text-amber-800'
                  : 'border-emerald-200 bg-emerald-50/60 text-emerald-800';
              return (
                <div className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${toneClass}`}>
                  <div className="flex flex-wrap items-center gap-4">
                    <span>
                      <strong>Meta Orden:</strong> {plannedQty}
                    </span>
                    <span>
                      <strong>Producido:</strong> {produced}
                    </span>
                    <span>
                      <strong>Merma Estimada:</strong> {mermaUnits.toFixed(2)} ({mermaPct.toFixed(1)}%)
                    </span>
                  </div>
                  <span className="font-semibold">
                    {isHigh
                      ? 'Alerta: merma crítica (> 10%)'
                      : isWarn
                        ? 'Atención: merma moderada (> 5%)'
                        : 'Merma dentro del rango óptimo (≤ 5%)'}
                  </span>
                </div>
              );
            })()}

            <div>
              <div className="flex justify-between items-center mb-4 border-b pb-2">
                <h3 className="font-semibold text-base">Detalle de Stock y Lote PT</h3>
              </div>

              <div className="space-y-4">
                {formData.items.map((item: any, index: number) => (
                  <div
                    key={index}
                    className={`rounded-xl border p-4 shadow-xs ${
                      item.is_finished_item
                        ? 'border-emerald-200 bg-emerald-50/40'
                        : 'border-emerald-950/10 bg-white'
                    }`}
                  >
                    <div className="flex justify-between mb-3">
                      <span
                        className={`text-xs font-bold uppercase tracking-wide ${
                          item.is_finished_item ? 'text-emerald-700' : 'text-muted-foreground'
                        }`}
                      >
                        {item.is_finished_item ? 'Producto Terminado' : 'Insumo Consumido (desde WIP)'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      <div className="md:col-span-2">
                        <Label className="mb-1.5 block text-xs font-semibold">Ítem</Label>
                        <div className="flex h-9 items-center rounded-md border border-input bg-white px-3 text-sm font-medium">
                          {item.item_code} — {item.item_name}
                        </div>
                      </div>
                      <div>
                        <Label className="mb-1.5 block text-xs font-semibold">Cantidad</Label>
                        <NumberInput
                          value={item.qty}
                          onChange={(value) => updateItem(index, 'qty', value)}
                          decimals={2}
                          readOnly={!item.is_finished_item}
                          className="h-9 bg-white"
                          required
                        />
                      </div>
                      <div>
                        {item.is_finished_item ? (
                          <>
                            <Label className="mb-1.5 block text-xs font-semibold">
                              Nuevo Lote PT <span className="text-red-500">*</span>
                            </Label>
                            <div className="flex gap-1.5">
                              <Input
                                value={item.batch_no}
                                onChange={(e) => updateItem(index, 'batch_no', e.target.value)}
                                placeholder="Auto-generado"
                                className="h-9 border-emerald-500 bg-white font-semibold"
                                required
                              />
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-9 shrink-0 bg-white px-2.5 text-xs"
                                onClick={() => {
                                  const d = new Date().toISOString().slice(0, 10).replace(/-/g, '');
                                  const rnd = String(Math.floor(100 + Math.random() * 900));
                                  updateItem(index, 'batch_no', `LPT-${d}-${rnd}`);
                                }}
                              >
                                Generar
                              </Button>
                            </div>
                          </>
                        ) : (
                          <RelatedSelect
                            label="Lote Insumo"
                            value={item.batch_no || ''}
                            onChange={(val) => updateItem(index, 'batch_no', val)}
                            entityType="batch"
                            filters={item.item_code ? { item: item.item_code } : undefined}
                            placeholder="Seleccionar lote..."
                          />
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-4 pt-4">
              <Link href="/dashboard/produccion/fabricacion">
                <Button type="button" variant="outline">Cancelar</Button>
              </Link>
              <Button type="submit" disabled={loading || formData.items.length === 0} className="bg-green-600 hover:bg-green-700">
                {loading ? 'Guardando...' : 'Finalizar y Generar Stock PT'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
      <ExecutiveFormSummaryCard
        title="Resumen de Fabricación"
        badgeText="Manufactura y Merma"
        badgeTone="emerald"
        rows={[
          { label: 'Fecha Registro', value: formData.posting_date },
          { label: 'Orden de Fabricación', value: formData.work_order || 'Sin vincular', mono: true },
          { label: 'Cantidad Planificada', value: plannedQty > 0 ? `${plannedQty} und` : 'Según OF' },
          { label: 'Bodega Origen (WIP)', value: formData.from_warehouse ? String(formData.from_warehouse).replace(' - MC', '') : 'Sin asignar' },
          { label: 'Bodega Destino (PT)', value: formData.to_warehouse ? String(formData.to_warehouse).replace(' - MC', '') : 'Sin asignar', highlight: true },
        ]}
        checklistTitle="Cierre de Producción"
        checklistItems={[
          'Descuenta insumos WIP e ingresa Producto Terminado a PT',
          'Calcula merma real del lote automáticamente',
          'Actualiza Stock Actual y Kardex en tiempo real',
        ]}
      />
      </div>
    </div>
  );
}

