'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import Link from 'next/link';
import PageContainer from '@/components/layout/page-container';
import ExecutiveFormSummaryCard from '@/components/layout/ExecutiveFormSummaryCard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NumberInput } from '@/components/ui/number-input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { IconArrowLeft, IconPlus, IconTrash, IconLoader } from '@tabler/icons-react';
import productionManagementService from '@/features/produccion/services/production-management.service';
import { WorkOrderFormData, WorkOrderOperation } from '@/features/produccion/types/production.types';
import RelatedSelect from '@/features/produccion/components/RelatedSelect';

export default function OrdenesNuevaPage() {
  const router = useRouter();
  const { t } = useTranslation(['production', 'common']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [formData, setFormData] = useState<WorkOrderFormData>({
    production_item: '',
    bom_no: '',
    qty: 0,
    qty_to_manufacture: 0,
    planned_start_date: new Date().toISOString().split('T')[0],
    wip_warehouse: '',
    fg_warehouse: '',
    status: undefined,
    operations: []
  });

  const addOperation = () => {
    setFormData({
      ...formData,
      operations: [...formData.operations, { operation: '', workstation: '', status: undefined, time_in_mins: undefined }]
    });
  };

  const removeOperation = (index: number) => {
    setFormData({
      ...formData,
      operations: formData.operations.filter((_, i) => i !== index)
    });
  };

  const updateOperation = (index: number, field: keyof WorkOrderOperation, value: any) => {
    const updatedOperations = [...formData.operations];
    updatedOperations[index] = { ...updatedOperations[index], [field]: value };
    setFormData({ ...formData, operations: updatedOperations });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const response = await productionManagementService.createWorkOrder(formData);
      if (response.success) {
        toast.success(t('common:saved_successfully'));
        router.push('/dashboard/produccion/ordenes/listado');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common:error'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageContainer scrollable>
      <div className="w-full min-w-0 space-y-4">
        {/* Cabecera ejecutiva blanca */}
        <div className="flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Link href="/dashboard/produccion/ordenes/listado">
              <Button variant="outline" size="sm" className="h-9 gap-1.5 whitespace-nowrap bg-white">
                <IconArrowLeft className="h-4 w-4" />
                {t('common:back')}
              </Button>
            </Link>
            <h1 className="text-base font-bold tracking-tight text-foreground sm:text-lg">
              Nueva Orden de Fabricación
            </h1>
          </div>
        </div>

        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">`n        <Card className="rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card lg:col-span-8">
          <CardContent className="p-5 sm:p-6">
            <form onSubmit={handleSubmit} className="space-y-6">
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {/* Sección 1: Datos Generales */}
              <div className="space-y-4">
                <div className="border-b border-emerald-950/10 pb-2.5">
                  <h2 className="text-sm font-semibold text-foreground">
                    Datos de la Orden de Trabajo
                  </h2>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <RelatedSelect
                      label={`${t('production:work_order.production_item')} *`}
                      value={formData.production_item}
                      onChange={(value) => setFormData({ ...formData, production_item: value })}
                      entityType="item"
                      placeholder="Seleccionar producto terminado..."
                      required
                      className="h-9 w-full bg-white"
                    />
                  </div>
                  <div>
                    <RelatedSelect
                      label="Receta (BOM)"
                      value={formData.bom_no}
                      onChange={(value) => setFormData({ ...formData, bom_no: value })}
                      entityType="bom"
                      placeholder="Seleccionar receta activa..."
                      className="h-9 w-full bg-white"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div>
                    <Label htmlFor="qty" className="mb-1.5 block text-xs font-semibold text-foreground">
                      Cantidad a Fabricar <span className="text-destructive">*</span>
                    </Label>
                    <NumberInput
                      id="qty"
                      value={formData.qty}
                      onChange={(value) =>
                        setFormData({
                          ...formData,
                          qty: value,
                          qty_to_manufacture: value,
                        })
                      }
                      decimals={0}
                      className="h-9 bg-white"
                      required
                    />
                  </div>
                  <div>
                    <Label
                      htmlFor="planned_start_date"
                      className="mb-1.5 block text-xs font-semibold text-foreground"
                    >
                      Fecha Inicio Planificada <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="planned_start_date"
                      type="date"
                      value={formData.planned_start_date}
                      onChange={(e) =>
                        setFormData({ ...formData, planned_start_date: e.target.value })
                      }
                      className="h-9 bg-white"
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="status" className="mb-1.5 block text-xs font-semibold text-foreground">
                      Estado
                    </Label>
                    <Select
                      value={formData.status || ''}
                      onValueChange={(value) =>
                        setFormData({ ...formData, status: (value as any) || undefined })
                      }
                    >
                      <SelectTrigger id="status" className="h-9 w-full bg-white">
                        <SelectValue placeholder="Seleccionar estado..." />
                      </SelectTrigger>
                      <SelectContent className="max-h-[300px] overflow-y-auto">
                        <SelectItem value="Draft">Borrador</SelectItem>
                        <SelectItem value="Not Started">No Iniciada</SelectItem>
                        <SelectItem value="In Progress">En Proceso</SelectItem>
                        <SelectItem value="Completed">Completada</SelectItem>
                        <SelectItem value="Stopped">Detenida</SelectItem>
                        <SelectItem value="Cancelled">Cancelada</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <RelatedSelect
                      label="Almacén en Proceso (WIP)"
                      value={formData.wip_warehouse || ''}
                      onChange={(value) => setFormData({ ...formData, wip_warehouse: value })}
                      entityType="warehouse"
                      placeholder="Seleccionar almacén WIP..."
                      className="h-9 w-full bg-white"
                    />
                  </div>
                  <div>
                    <RelatedSelect
                      label="Almacén Producto Terminado (PT)"
                      value={formData.fg_warehouse || ''}
                      onChange={(value) => setFormData({ ...formData, fg_warehouse: value })}
                      entityType="warehouse"
                      placeholder="Seleccionar almacén PT..."
                      className="h-9 w-full bg-white"
                    />
                  </div>
                </div>
              </div>

              {/* Sección 2: Operaciones */}
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-emerald-950/10 pb-2.5">
                  <div>
                    <h2 className="text-sm font-semibold text-foreground">
                      {t('production:work_order.operations')}
                    </h2>
                  </div>
                  <Button
                    type="button"
                    onClick={addOperation}
                    size="sm"
                    className="h-8 gap-1.5 bg-emerald-700 px-3 text-xs text-white hover:bg-emerald-800"
                  >
                    <IconPlus className="h-3.5 w-3.5" /> Agregar Operación
                  </Button>
                </div>

                {formData.operations.length > 0 && (
                  <div className="space-y-3">
                    {formData.operations.map((op, index) => (
                      <div
                        key={index}
                        className="rounded-xl border border-emerald-950/10 bg-slate-50/40 p-4"
                      >
                        <div className="mb-3 flex items-center justify-between">
                          <span className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                            Operación {index + 1}
                          </span>
                          <Button
                            type="button"
                            onClick={() => removeOperation(index)}
                            variant="ghost"
                            size="sm"
                            className="h-7 px-2 text-destructive hover:bg-destructive/10"
                          >
                            <IconTrash className="h-3.5 w-3.5" />
                          </Button>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                          <div>
                            <RelatedSelect
                              label="Operación *"
                              value={op.operation || ''}
                              onChange={(value) => updateOperation(index, 'operation', value)}
                              entityType="operation"
                              placeholder="Seleccionar operación..."
                              required
                              className="h-9 w-full bg-white"
                            />
                          </div>
                          <div>
                            <RelatedSelect
                              label="Estación de Trabajo *"
                              value={op.workstation || ''}
                              onChange={(value) => updateOperation(index, 'workstation', value)}
                              entityType="workstation"
                              placeholder="Seleccionar estación..."
                              required
                              className="h-9 w-full bg-white"
                            />
                          </div>
                          <div>
                            <Label
                              htmlFor={`op-status-${index}`}
                              className="mb-1.5 block text-xs font-semibold text-foreground"
                            >
                              Estado
                            </Label>
                            <Select
                              value={op.status || ''}
                              onValueChange={(value) =>
                                updateOperation(index, 'status', (value as any) || undefined)
                              }
                            >
                              <SelectTrigger id={`op-status-${index}`} className="h-9 w-full bg-white">
                                <SelectValue placeholder="Seleccionar estado..." />
                              </SelectTrigger>
                              <SelectContent className="max-h-[300px] overflow-y-auto">
                                <SelectItem value="Pending">Pendiente</SelectItem>
                                <SelectItem value="In Progress">En Proceso</SelectItem>
                                <SelectItem value="Completed">Completada</SelectItem>
                                <SelectItem value="Cancelled">Cancelada</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div>
                            <Label
                              htmlFor={`time_in_mins-${index}`}
                              className="mb-1.5 block text-xs font-semibold text-foreground"
                            >
                              Tiempo (min)
                            </Label>
                            <NumberInput
                              id={`time_in_mins-${index}`}
                              value={op.time_in_mins || 0}
                              onChange={(value) => updateOperation(index, 'time_in_mins', value)}
                              decimals={0}
                              className="h-9 bg-white"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Botones al pie del formulario */}
              <div className="flex items-center justify-end gap-2.5 border-t border-emerald-950/10 pt-4">
                <Link href="/dashboard/produccion/ordenes/listado">
                  <Button type="button" variant="outline" size="sm" className="h-9 bg-white px-4">
                    {t('common:cancel')}
                  </Button>
                </Link>
                <Button
                  type="submit"
                  size="sm"
                  disabled={loading}
                  className="h-9 gap-1.5 bg-emerald-700 px-5 text-white hover:bg-emerald-800"
                >
                  {loading ? (
                    <>
                      <IconLoader className="h-4 w-4 animate-spin" /> {t('common:loading')}
                    </>
                  ) : (
                    t('common:save')
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
        <ExecutiveFormSummaryCard
          title="Resumen Orden de Fabricación"
          badgeText={formData.status || 'Borrador'}
          badgeTone="emerald"
          rows={[
            { label: 'Producto a Fabricar', value: formData.production_item || 'Sin seleccionar' },
            { label: 'Receta (BOM)', value: formData.bom_no || 'Opcional', mono: true },
            { label: 'Cantidad', value: `${formData.qty || 0} und`, highlight: true },
            { label: 'Fecha Planificada', value: formData.planned_start_date },
            { label: 'Bodega PT', value: formData.fg_warehouse ? formData.fg_warehouse.replace(' - MC', '') : 'Sin asignar' },
            { label: 'Operaciones', value: `${formData.operations.length} estación(es)` },
          ]}
          checklistTitle="Flujo Guiado de Planta"
          checklistItems={[
            'Paso 1: Registrar Salida de Materia Prima (MP → WIP)',
            'Paso 2: Validar cantidades en Estación de Trabajo',
            'Paso 3: Registrar Fabricación, Merma y Lote PT (FEFO)',
          ]}
        />
        </div>
      </div>
    </PageContainer>
  );
}

