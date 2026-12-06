'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import Link from 'next/link';
import PageContainer from '@/components/layout/page-container';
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
import { WorkOrder, WorkOrderFormData, WorkOrderOperation } from '@/features/produccion/types/production.types';
import RelatedSelect from '@/features/produccion/components/RelatedSelect';

export default function ActualizarOrdenPage() {
  const router = useRouter();
  const { t } = useTranslation(['production', 'common']);
  const params = useParams();
  const [order, setOrder] = useState<WorkOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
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

  const loadOrder = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await productionManagementService.getWorkOrder(params.id as string);
      if (response.success && response.data) {
        const data = response.data;

        // Validar docstatus - solo permitir editar Draft (docstatus=0)
        if (data.docstatus !== 0) {
          setError('No se puede editar este documento porque no está en estado Iniciada');
          setLoading(false);
          return;
        }

        setOrder(data);
        setFormData({
          production_item: data.production_item,
          bom_no: data.bom_no || '',
          qty: data.qty,
          qty_to_manufacture: data.qty_to_manufacture || 0,
          planned_start_date: data.planned_start_date || new Date().toISOString().split('T')[0],
          wip_warehouse: data.wip_warehouse || '',
          fg_warehouse: data.fg_warehouse || '',
          status: data.status,
          operations: data.operations || []
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common:error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrder();
  }, [params.id]);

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
    setSubmitting(true);
    setError(null);
    try {
      const updateData = {
        production_item: formData.production_item,
        bom_no: formData.bom_no,
        qty: formData.qty,
        qty_to_manufacture: formData.qty_to_manufacture,
        planned_start_date: formData.planned_start_date,
        wip_warehouse: formData.wip_warehouse,
        fg_warehouse: formData.fg_warehouse,
        status: formData.status,
        operations: formData.operations
      };

      const response = await productionManagementService.updateWorkOrder(params.id as string, updateData);
      if (response.success) {
        toast.success(t('common:saved_successfully'));
        router.push(`/dashboard/produccion/ordenes/detalle/${params.id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common:error'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="p-6">{t('common:loading')}</div>;

  return (
    <PageContainer scrollable>
      <div className="max-w-6xl mx-auto space-y-4">

        {/* Navegación */}
        <div className="flex items-center gap-2">
          <Link href={`/dashboard/produccion/ordenes/detalle/${params.id}`}>
            <Button variant="ghost" size="sm" className="min-h-[44px]">
              <IconArrowLeft className="mr-2 h-4 w-4" />
              {t('common:back')}
            </Button>
          </Link>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">

          {error && (
            <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>
          )}

          {/* Dos secciones lado a lado */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

            {/* Card izquierda — Sección Principal */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">{t('production:work_order.new_title')} - {order?.name}</CardTitle>
              </CardHeader>
              <Separator />
              <CardContent className="p-4 sm:p-5 lg:p-6 space-y-4">
                {/* campo principal ocupa 100% de su card */}
                <div className="space-y-2">
                  <Label htmlFor="production_item">{t('production:work_order.production_item')} <span className="text-destructive">*</span></Label>
                  <RelatedSelect
                    value={formData.production_item}
                    onChange={(value) => setFormData({ ...formData, production_item: value })}
                    entityType="item"
                    placeholder={t('production:work_order.production_item')}
                    required
                    className="w-full"
                  />
                </div>
                {/* dos campos iguales dentro de la card */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="bom_no">{t('production:work_order.bom_no')}</Label>
                    <RelatedSelect
                      value={formData.bom_no}
                      onChange={(value) => setFormData({ ...formData, bom_no: value })}
                      entityType="bom"
                      placeholder={t('production:work_order.bom_no')}
                      className="w-full"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="qty">{t('production:work_order.qty')} <span className="text-destructive">*</span></Label>
                    <NumberInput
                      id="qty"
                      value={formData.qty}
                      onChange={(value) => setFormData({ ...formData, qty: value })}
                      decimals={0}
                      className="min-h-[44px]"
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="qty_to_manufacture">{t('production:work_order.qty_to_manufacture')}</Label>
                    <NumberInput
                      id="qty_to_manufacture"
                      value={formData.qty_to_manufacture || 0}
                      onChange={(value) => setFormData({ ...formData, qty_to_manufacture: value })}
                      decimals={0}
                      className="min-h-[44px]"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="planned_start_date">{t('production:work_order.planned_start_date')} <span className="text-destructive">*</span></Label>
                    <Input
                      id="planned_start_date"
                      type="date"
                      value={formData.planned_start_date}
                      onChange={(e) => setFormData({ ...formData, planned_start_date: e.target.value })}
                      className="min-h-[44px]"
                      required
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="status">{t('common:status')}</Label>
                    <Select value={formData.status || ''} onValueChange={(value) => setFormData({ ...formData, status: value as any || undefined })}>
                      <SelectTrigger id="status" className="min-h-[44px]">
                        <SelectValue placeholder={t('common:select_status')} />
                      </SelectTrigger>
                      <SelectContent className="max-h-[300px] overflow-y-auto">
                        <SelectItem value="Draft">Draft</SelectItem>
                        <SelectItem value="Not Started">Not Started</SelectItem>
                        <SelectItem value="In Progress">In Progress</SelectItem>
                        <SelectItem value="Completed">Completed</SelectItem>
                        <SelectItem value="Stopped">Stopped</SelectItem>
                        <SelectItem value="Cancelled">Cancelled</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="wip_warehouse">{t('production:work_order.wip_warehouse')}</Label>
                    <RelatedSelect
                      value={formData.wip_warehouse || ''}
                      onChange={(value) => setFormData({ ...formData, wip_warehouse: value })}
                      entityType="warehouse"
                      placeholder={t('production:work_order.wip_warehouse')}
                      className="w-full"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="fg_warehouse">{t('production:work_order.fg_warehouse')}</Label>
                  <RelatedSelect
                    value={formData.fg_warehouse || ''}
                    onChange={(value) => setFormData({ ...formData, fg_warehouse: value })}
                    entityType="warehouse"
                    placeholder={t('production:work_order.fg_warehouse')}
                    className="w-full"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Card derecha — Sección Secundaria (Operaciones) */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">{t('production:work_order.operations')}</CardTitle>
              </CardHeader>
              <Separator />
              <CardContent className="p-4 sm:p-5 lg:p-6 space-y-4">
                {/* Header de la sección con botón Agregar */}
                <div className="flex justify-between items-center">
                  <Button type="button" onClick={addOperation} size="sm" className="min-h-[44px]">
                    <IconPlus className="mr-2 h-4 w-4" /> {t('common:add')}
                  </Button>
                </div>

                {/* Items — Card por cada item */}
                <div className="space-y-4">
                  {formData.operations.map((op, index) => (
                    <Card key={index} className="border border-border">
                      <CardContent className="p-4 sm:p-5">
                        {/* Cabecera del Item con botón eliminar */}
                        <div className="flex justify-between items-center mb-4">
                          <span className="text-sm font-semibold text-muted-foreground">
                            {t('production:work_order.operation')} {index + 1}
                          </span>
                          <Button
                            type="button"
                            onClick={() => removeOperation(index)}
                            variant="ghost"
                            size="sm"
                            className="min-h-[44px] text-destructive hover:bg-destructive/10"
                          >
                            <IconTrash className="h-4 w-4" />
                          </Button>
                        </div>

                        {/* Fila 1 Lógica: Identificación (operation + workstation) */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
                          <div className="sm:col-span-2 lg:col-span-2 space-y-2">
                            <Label htmlFor={`operation-${index}`}>{t('production:work_order.operation')} <span className="text-destructive">*</span></Label>
                            <RelatedSelect
                              value={op.operation || ''}
                              onChange={(value) => updateOperation(index, 'operation', value)}
                              entityType="operation"
                              placeholder={t('production:work_order.operation')}
                              required
                              className="w-full"
                            />
                          </div>
                          <div className="sm:col-span-2 lg:col-span-2 space-y-2">
                            <Label htmlFor={`workstation-${index}`}>{t('production:work_order.workstation')} <span className="text-destructive">*</span></Label>
                            <RelatedSelect
                              value={op.workstation || ''}
                              onChange={(value) => updateOperation(index, 'workstation', value)}
                              entityType="workstation"
                              placeholder={t('production:work_order.workstation')}
                              required
                              className="w-full"
                            />
                          </div>
                        </div>

                        {/* Fila 2 Lógica: Estado y Tiempo */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                          <div className="space-y-2">
                            <Label htmlFor={`op-status-${index}`}>{t('common:status')}</Label>
                            <Select value={op.status || ''} onValueChange={(value) => updateOperation(index, 'status', value as any || undefined)}>
                              <SelectTrigger id={`op-status-${index}`} className="min-h-[44px]">
                                <SelectValue placeholder={t('common:select_status')} />
                              </SelectTrigger>
                              <SelectContent className="max-h-[300px] overflow-y-auto">
                                <SelectItem value="Pending">Pending</SelectItem>
                                <SelectItem value="In Progress">In Progress</SelectItem>
                                <SelectItem value="Completed">Completed</SelectItem>
                                <SelectItem value="Cancelled">Cancelled</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor={`time_in_mins-${index}`}>{t('production:work_order.time_in_mins')}</Label>
                            <NumberInput
                              id={`time_in_mins-${index}`}
                              value={op.time_in_mins || 0}
                              onChange={(value) => updateOperation(index, 'time_in_mins', value)}
                              decimals={0}
                              className="min-h-[44px]"
                            />
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </CardContent>
            </Card>

          </div>

          {/* Botones SIEMPRE al final, fuera de las cards */}
          <div className="flex justify-end gap-4">
            <Link href={`/dashboard/produccion/ordenes/detalle/${params.id}`}>
              <Button type="button" variant="outline" className="min-h-[44px]">
                {t('common:cancel')}
              </Button>
            </Link>
            <Button type="submit" disabled={submitting} className="min-h-[44px]">
              {submitting ? t('common:loading') : t('common:save')}
            </Button>
          </div>

        </form>

      </div>
    </PageContainer>
  );
}
