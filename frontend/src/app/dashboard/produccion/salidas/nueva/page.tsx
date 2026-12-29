'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NumberInput } from '@/components/ui/number-input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { IconArrowLeft, IconPlus, IconTrash } from '@tabler/icons-react';
import Link from 'next/link';
import { Alert, AlertDescription } from '@/components/ui/alert';
import productionManagementService from '@/features/produccion/services/production-management.service';
import RelatedSelect from '@/features/produccion/components/RelatedSelect';
import ExecutiveFormSummaryCard from '@/components/layout/ExecutiveFormSummaryCard';

export default function SalidasNuevaPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useTranslation(['common']);
  const fromWO = searchParams.get('from_wo');
  const [loading, setLoading] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [formData, setFormData] = useState<any>({
    stock_entry_type: 'Material Transfer for Manufacture',
    purpose: 'Material Transfer for Manufacture',
    posting_date: new Date().toISOString().split('T')[0],
    company: 'manis castle',
    from_warehouse: '',
    to_warehouse: '',
    work_order: '',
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
      const response = await productionManagementService.prepareMaterialTransfer(woId);
      if (response.success) {
        const data = response.data;
        setFormData({
          stock_entry_type: 'Material Transfer for Manufacture',
          purpose: 'Material Transfer for Manufacture',
          posting_date: new Date().toISOString().split('T')[0],
          company: data.company,
          from_warehouse: data.from_warehouse,
          to_warehouse: data.to_warehouse,
          work_order: data.work_order,
          items: data.items.map((item: any) => ({
            item_code: item.item_code,
            item_name: item.item_name,
            qty: item.qty,
            uom: item.uom,
            s_warehouse: item.s_warehouse,
            t_warehouse: item.t_warehouse,
            batch_no: item.batch_no || ''
          }))
        });
      }
    } catch (err: any) {
      setError(err.message || 'Error al preparar transferencia');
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
        router.push('/dashboard/produccion/salidas');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear salida');
    } finally {
      setLoading(false);
    }
  };

  if (preparing) {
    return <div className="p-3 sm:p-4 lg:p-6 text-center">{t('common:loading')}</div>;
  }

  return (
    <div className="w-full space-y-4 p-3 sm:p-4 lg:p-6">
      <div className="flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link href="/dashboard/produccion/salidas/listado">
            <Button variant="outline" size="sm" className="h-9 gap-1.5 whitespace-nowrap bg-white">
              <IconArrowLeft className="h-4 w-4" /> Volver
            </Button>
          </Link>
          <h1 className="text-base font-bold tracking-tight text-foreground sm:text-lg">
            Nueva Transferencia de Material (MP a WIP)
          </h1>
        </div>
        {fromWO && (
          <div className="rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700">
            Preparando desde WO: {fromWO}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">`n      <Card className="rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card lg:col-span-8">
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
                  Fecha <span className="text-red-500">*</span>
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
                  label="Almacén Origen (MP) *"
                  value={formData.from_warehouse || ''}
                  onChange={(value) => setFormData((prev: any) => ({ ...prev, from_warehouse: value }))}
                  entityType="warehouse"
                  placeholder="Seleccionar almacén origen..."
                  required
                />
              </div>
              <div>
                <RelatedSelect
                  label="Almacén Destino (WIP) *"
                  value={formData.to_warehouse || ''}
                  onChange={(value) => setFormData((prev: any) => ({ ...prev, to_warehouse: value }))}
                  entityType="warehouse"
                  placeholder="Seleccionar almacén destino..."
                  required
                />
              </div>
              <div className="md:col-span-2">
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
            </div>

            <div>
              <div className="flex justify-between items-center mb-4">
                <h3 className="font-semibold text-lg">Materias Primas Requeridas</h3>
                {!fromWO && (
                  <Button type="button" onClick={addItem} size="sm">
                    <IconPlus className="mr-2 h-4 w-4" /> Agregar Item
                  </Button>
                )}
              </div>
              
              <div className="space-y-4">
                {formData.items.map((item: any, index: number) => (
                  <div key={index} className="rounded-xl border border-emerald-950/10 bg-white p-4 shadow-xs">
                    <div className="flex justify-between mb-3">
                      <span className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                        Insumo {index + 1}
                      </span>
                      {!fromWO && (
                        <Button type="button" onClick={() => removeItem(index)} variant="ghost" size="sm" className="h-7 text-red-500">
                          <IconTrash className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                      <div className="md:col-span-2">
                        {item.item_code && fromWO ? (
                          <>
                            <Label className="mb-1.5 block text-xs font-semibold">Ítem / Insumo</Label>
                            <div className="flex h-9 items-center rounded-md border border-input bg-white px-3 text-sm font-medium">
                              {item.item_code} — {item.item_name}
                            </div>
                          </>
                        ) : (
                          <RelatedSelect
                            label="Ítem / Insumo *"
                            value={item.item_code || ''}
                            onChange={(val) => updateItem(index, 'item_code', val)}
                            entityType="item"
                            placeholder="Seleccionar materia prima..."
                            required
                          />
                        )}
                      </div>
                      <div>
                        <Label className="mb-1.5 block text-xs font-semibold">Cantidad a Transferir</Label>
                        <NumberInput
                          value={item.qty}
                          onChange={(value) => updateItem(index, 'qty', value)}
                          decimals={2}
                          className="h-9 bg-white"
                          required
                        />
                      </div>
                      <div>
                        <RelatedSelect
                          label="Lote Sugerido (FEFO)"
                          value={item.batch_no || ''}
                          onChange={(val) => updateItem(index, 'batch_no', val)}
                          entityType="batch"
                          filters={item.item_code ? { item: item.item_code } : undefined}
                          placeholder="Seleccionar lote..."
                        />
                      </div>
                    </div>
                  </div>
                ))}
                {formData.items.length === 0 && (
                  <div className="text-center p-8 border border-dashed rounded text-muted-foreground">
                    No hay ítems requeridos pendientes para esta Orden de Trabajo.
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-4 pt-4">
              <Link href="/dashboard/produccion/salidas">
                <Button type="button" variant="outline">Cancelar</Button>
              </Link>
              <Button type="submit" disabled={loading || formData.items.length === 0}>
                {loading ? 'Guardando...' : 'Confirmar Transferencia a WIP'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
      <ExecutiveFormSummaryCard
        title="Resumen Salida MP → WIP"
        badgeText={formData.work_order ? 'Vinculada a OF' : 'Manual'}
        badgeTone="amber"
        rows={[
          { label: 'Fecha', value: formData.posting_date },
          { label: 'Orden de Fabricación', value: formData.work_order || 'Sin vincular', mono: true },
          { label: 'Bodega Origen (MP)', value: formData.from_warehouse ? String(formData.from_warehouse).replace(' - MC', '') : 'Sin asignar' },
          { label: 'Bodega Destino (WIP)', value: formData.to_warehouse ? String(formData.to_warehouse).replace(' - MC', '') : 'Sin asignar' },
          { label: 'Insumos', value: `${formData.items.filter((i: any) => i.item_code).length} ítem(s)`, highlight: true },
        ]}
        checklistTitle="Control de Materia Prima"
        checklistItems={[
          'Prioriza lotes con vencimiento más próximo (FEFO)',
          'Verifica que la cantidad despachada coincida con la receta',
          'Queda registrada automáticamente en Kardex',
        ]}
      />
      </div>
    </div>
  );
}

