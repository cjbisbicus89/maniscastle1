'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NumberInput } from '@/components/ui/number-input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { IconArrowLeft, IconLink, IconLoader, IconCheck, IconX, IconShieldCheck } from '@tabler/icons-react';
import { useSearchParams } from 'next/navigation';
import PageContainer from '@/components/layout/page-container';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import type { QualityInspectionFormData } from '@/features/compras/types/purchase.types';
import RelatedSelect from '@/features/compras/components/RelatedSelect';

export default function NuevaCalidadPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useTranslation(['purchases', 'common']);
  const [loading, setLoading] = useState(false);
  const [loadingContext, setLoadingContext] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [prItems, setPrItems] = useState<{ 
    item_code: string; 
    item_name: string;
    quality_inspection_template?: string;
    readings?: any[];
  }[]>([]);
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [bulkResults, setBulkResults] = useState<{ item_code: string; success: boolean; name?: string; message?: string }[] | null>(null);
  const fromPR = searchParams.get('from_pr');
  
  const [formData, setFormData] = useState<QualityInspectionFormData>({
    inspection_type: 'Incoming',
    reference_type: 'Purchase Receipt',
    reference_name: '',
    item_code: '',
    item_name: '',
    report_date: new Date().toISOString().split('T')[0],
    sample_size: 1,
    inspected_by: 'Administrator',
    readings: []
  });

  // Pre-llenar desde PR si viene el parámetro
  useEffect(() => {
    if (!fromPR) return;
    setLoadingContext(true);
    purchaseManagementService.prepareQualityInspectionFromReceipt(fromPR)
      .then(res => {
        if (res.success && res.data) {
          const { items, ...rest } = res.data;
          setPrItems(items || []);
          // Por defecto seleccionamos todos los ítems para inspección masiva
          const codes = items?.map(i => i.item_code) || [];
          setSelectedItems(codes);
          
          if (items && items.length > 0) {
            setFormData(prev => ({ 
              ...prev, 
              ...rest,
              item_code: items[0].item_code,
              item_name: items[0].item_name,
              quality_inspection_template: items[0].quality_inspection_template,
              readings: items[0].readings || []
            }));
          } else {
            setFormData(prev => ({ ...prev, ...rest }));
          }
        }
      })
      .catch(err => setError(err.message))
      .finally(() => setLoadingContext(false));
  }, [fromPR]);

  const handleItemSelect = (itemCode: string) => {
    const selectedItem = prItems.find(i => i.item_code === itemCode);
    if (selectedItem) {
      setFormData(prev => ({
        ...prev,
        item_code: selectedItem.item_code,
        item_name: selectedItem.item_name,
        quality_inspection_template: selectedItem.quality_inspection_template,
        readings: selectedItem.readings || []
      }));
    }
  };

  const toggleItem = (itemCode: string) => {
    const isSelected = selectedItems.includes(itemCode);
    const newSelected = isSelected 
      ? selectedItems.filter(i => i !== itemCode) 
      : [...selectedItems, itemCode];
    
    setSelectedItems(newSelected);

    // Si ahora solo hay uno seleccionado, cargar sus datos y lecturas
    if (newSelected.length === 1) {
      handleItemSelect(newSelected[0]);
    } else {
      // En modo masivo o vacío, limpiamos lecturas individuales por ahora
      setFormData(prev => ({ ...prev, readings: [] }));
    }
  };

  const handleReadingChange = (index: number, field: string, value: any) => {
    setFormData(prev => {
      const newReadings = [...(prev.readings || [])];
      newReadings[index] = { ...newReadings[index], [field]: value };
      return { ...prev, readings: newReadings };
    });
  };

  const toggleAll = () => {
    if (selectedItems.length === prItems.length) {
      setSelectedItems([]);
    } else {
      setSelectedItems(prItems.map(i => i.item_code));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setBulkResults(null);

    try {
      if (fromPR && selectedItems.length > 1) {
        // Procesamiento Masivo
        const response = await purchaseManagementService.createBulkQualityInspections({
          inspection_type: formData.inspection_type,
          reference_type: formData.reference_type,
          reference_name: formData.reference_name,
          report_date: formData.report_date,
          inspected_by: formData.inspected_by,
          items: selectedItems,
          sample_size: formData.sample_size || 1,
          status: 'Accepted' // Por defecto aceptamos todas en el proceso masivo
        });

        if (response.success) {
          setBulkResults(response.data.results);
          toast.success(t('quality_inspection.bulk_process_success'));
          
          // Si todas fueron exitosas, redirigir al listado después de 2 segundos
          if (response.data.results.every(r => r.success)) {
            setTimeout(() => {
              router.push('/dashboard/compras/calidad/listado');
            }, 2000);
          }
        } else {
          setError(t('quality_inspection.error_create'));
        }
      } else {
        // Creación Individual
        const payload = {
          ...formData,
          // Si es fromPR pero solo hay 1 seleccionado, usamos ese item_code
          item_code: fromPR && selectedItems.length === 1 ? selectedItems[0] : formData.item_code
        };

        const response = await purchaseManagementService.createQualityInspection(payload);
        if (response.success) {
          toast.success(t('common:saved_successfully'));
          router.push(`/dashboard/compras/calidad/detalle/${response.data.name}`);
        } else {
          setError(response.message || t('quality_inspection.error_create'));
        }
      }
    } catch (err) {
      setError(t('quality_inspection.error_create'));
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (field: keyof QualityInspectionFormData, value: string | number) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <PageContainer scrollable>
      <div className="w-full min-w-0 space-y-4">

        {/* Barra superior ejecutiva */}
        <div className="flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Link href="/dashboard/compras/calidad/listado">
              <Button variant="outline" size="sm" className="h-9 gap-1.5">
                <IconArrowLeft className="h-4 w-4" /> {t('common:back')}
              </Button>
            </Link>
            <div>
              <h1 className="text-base font-bold tracking-tight text-foreground sm:text-lg">
                {t('quality_inspection.new_title')}
              </h1>
            </div>
          </div>
        </div>

        {/* Alert de contexto si viene de PR */}
        {fromPR && (
          <Alert>
            <IconLink className="h-4 w-4" />
            <AlertDescription>
              {t('quality_inspection.bulk_from_pr_msg')} <strong>{fromPR}</strong>
            </AlertDescription>
          </Alert>
        )}

        {/* Resultados de procesamiento masivo */}
        {bulkResults && (
          <Card className="border-primary/50 bg-primary/5">
            <CardHeader className="py-3">
              <CardTitle className="text-sm font-semibold">{t('quality_inspection.bulk_results_title')}</CardTitle>
            </CardHeader>
            <Separator />
            <CardContent className="p-0">
              <Table>
                <TableBody>
                  {bulkResults.map((res) => (
                    <TableRow key={res.item_code}>
                      <TableCell className="font-medium py-2">{res.item_code}</TableCell>
                      <TableCell className="py-2">
                        {res.success ? (
                          <div className="flex items-center text-green-600 text-xs">
                            <IconCheck className="mr-1 h-3 w-3" /> {res.name}
                          </div>
                        ) : (
                          <div className="flex items-center text-destructive text-xs">
                            <IconX className="mr-1 h-3 w-3" /> {res.message}
                          </div>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {/* Card única — formulario ejecutivo centrado */}
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">`n        <Card className="relative z-10 rounded-xl border border-emerald-950/10 bg-white shadow-xs lg:col-span-8">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold text-foreground">
              Datos de la Inspección de Materia Prima
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              Selecciona el producto y la recepción de compra para registrar la verificación de calidad.
            </p>
          </CardHeader>
          <Separator />
          <CardContent className="p-4 sm:p-5 overflow-visible">
            <form id="new-mp-quality-form" onSubmit={handleSubmit} className="space-y-5">

              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {/* Fila 1: Producto y Recepción de Compra (2 columnas balanceadas) */}
              {fromPR ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm font-semibold">{t('quality_inspection.items_to_inspect')}</Label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={toggleAll}
                      className="h-8 text-xs"
                    >
                      {selectedItems.length === prItems.length ? t('common:unselect_all') : t('common:select_all')}
                    </Button>
                  </div>

                  <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-slate-50/80">
                          <TableHead className="w-[50px]"></TableHead>
                          <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{t('quality_inspection.item_code')}</TableHead>
                          <TableHead className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{t('quality_inspection.item_name')}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {prItems.map((item) => (
                          <TableRow
                            key={item.item_code}
                            className="cursor-pointer"
                            onClick={() => toggleItem(item.item_code)}
                          >
                            <TableCell className="py-3">
                              <Checkbox
                                checked={selectedItems.includes(item.item_code)}
                                onCheckedChange={() => toggleItem(item.item_code)}
                                onClick={(e) => e.stopPropagation()}
                              />
                            </TableCell>
                            <TableCell className="font-medium">{item.item_code}</TableCell>
                            <TableCell>{item.item_name}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>

                  {selectedItems.length > 1 && (
                    <Alert className="bg-amber-50 border-amber-200 text-amber-800">
                      <AlertDescription className="text-xs">
                        {t('quality_inspection.bulk_process_warning')}
                      </AlertDescription>
                    </Alert>
                  )}

                  <div className="space-y-1.5">
                    <Label htmlFor="reference_name" className="text-xs font-semibold">
                      {t('quality_inspection.reference_name')}
                    </Label>
                    <Input
                      id="reference_name"
                      value={formData.reference_name}
                      disabled
                      readOnly
                      className="h-10 bg-muted cursor-not-allowed text-xs"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <RelatedSelect
                      label={t('quality_inspection.item_code')}
                      value={formData.item_code}
                      onChange={(value) => handleInputChange('item_code', value)}
                      entityType="item"
                      placeholder={t('quality_inspection.select_item')}
                      required
                      className="h-10 w-full bg-white text-xs"
                    />
                  </div>
                  <div>
                    <RelatedSelect
                      label={t('quality_inspection.reference_name')}
                      value={formData.reference_name}
                      onChange={(value) => handleInputChange('reference_name', value)}
                      entityType="purchase-receipt"
                      placeholder={t('quality_inspection.select_purchase_receipt')}
                      required
                      useCombobox
                      className="h-10 w-full bg-white text-xs"
                    />
                  </div>
                </div>
              )}

              {/* Fila 2: Tipo de Inspección y Tipo de Referencia (en español limpio) */}
              <div className="grid grid-cols-1 gap-4 border-t border-emerald-950/10 pt-4 md:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="inspection_type" className="text-xs font-semibold">
                    {t('quality_inspection.inspection_type')}
                  </Label>
                  <Input
                    id="inspection_type"
                    value="Ingreso de Mercancía (MP)"
                    disabled
                    readOnly
                    className="h-10 bg-slate-50 cursor-not-allowed text-xs text-slate-700"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="reference_type" className="text-xs font-semibold">
                    {t('quality_inspection.reference_type')}
                  </Label>
                  <Input
                    id="reference_type"
                    value="Recepción de Compra"
                    disabled
                    readOnly
                    className="h-10 bg-slate-50 cursor-not-allowed text-xs text-slate-700"
                  />
                </div>
              </div>

              {/* Fila 3: Fecha, Tamaño de Muestra e Inspeccionado Por (3 columnas ordenadas) */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="report_date" className="text-xs font-semibold">
                    {t('quality_inspection.report_date')} <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="report_date"
                    type="date"
                    value={formData.report_date}
                    onChange={(e) => handleInputChange('report_date', e.target.value)}
                    required
                    className="h-10 bg-white text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sample_size" className="text-xs font-semibold">
                    {t('quality_inspection.sample_size')} <span className="text-destructive">*</span>
                  </Label>
                  <NumberInput
                    id="sample_size"
                    value={formData.sample_size || 0}
                    onChange={(value) => handleInputChange('sample_size', value)}
                    decimals={0}
                    required
                    className="h-10 bg-white text-left text-xs"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="inspected_by" className="text-xs font-semibold">
                    {t('quality_inspection.inspected_by')}
                  </Label>
                  <Input
                    id="inspected_by"
                    value={formData.inspected_by}
                    disabled
                    readOnly
                    className="h-10 bg-slate-50 cursor-not-allowed text-xs text-slate-700"
                  />
                </div>
              </div>

              {/* Sección de Lecturas (Solo si hay lecturas cargadas y no es masivo) */}
              {formData.readings && formData.readings.length > 0 && selectedItems.length <= 1 && (
                <div className="space-y-4 pt-4 border-t">
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-lg font-semibold">{t('quality_inspection.readings')}</CardTitle>
                    {formData.quality_inspection_template && (
                      <Badge variant="outline" className="text-[10px]">
                        {formData.quality_inspection_template}
                      </Badge>
                    )}
                  </div>
                  
                  <div className="grid grid-cols-1 gap-4">
                    {formData.readings.map((reading, index) => (
                      <Card key={index} className="border bg-muted/30">
                        <CardContent className="p-4 space-y-4">
                          <div className="flex justify-between items-center">
                            <span className="text-sm font-bold text-primary">
                              {t('quality_inspection.reading')} {index + 1}: {reading.specification}
                            </span>
                            <div className="flex items-center gap-2">
                              <Button
                                type="button"
                                size="sm"
                                variant={reading.status === 'Accepted' ? 'default' : 'outline'}
                                className={reading.status === 'Accepted' ? 'bg-green-600 hover:bg-green-700' : ''}
                                onClick={() => handleReadingChange(index, 'status', 'Accepted')}
                              >
                                <IconCheck className="h-4 w-4 mr-1" /> {t('quality_inspection.accepted')}
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant={reading.status === 'Rejected' ? 'destructive' : 'outline'}
                                onClick={() => handleReadingChange(index, 'status', 'Rejected')}
                              >
                                <IconX className="h-4 w-4 mr-1" /> {t('quality_inspection.rejected')}
                              </Button>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            {reading.numeric ? (
                              <>
                                <div className="space-y-1">
                                  <Label className="text-xs">{t('quality_inspection.numeric')}</Label>
                                  <NumberInput
                                    value={reading.reading_value || 0}
                                    onChange={(val) => handleReadingChange(index, 'reading_value', val)}
                                    className="h-9"
                                  />
                                </div>
                                <div className="space-y-1">
                                  <Label className="text-xs">{t('quality_inspection.min_value')}</Label>
                                  <Input value={reading.min_value || '-'} disabled className="h-9 bg-muted/50" />
                                </div>
                                <div className="space-y-1">
                                  <Label className="text-xs">{t('quality_inspection.max_value')}</Label>
                                  <Input value={reading.max_value || '-'} disabled className="h-9 bg-muted/50" />
                                </div>
                              </>
                            ) : (
                              <div className="col-span-full space-y-1">
                                <Label className="text-xs">{t('quality_inspection.value')}</Label>
                                <Input
                                  value={reading.value || ''}
                                  onChange={(e) => handleReadingChange(index, 'value', e.target.value)}
                                  placeholder={t('quality_inspection.enter_measured_value')}
                                  className="h-9"
                                />
                              </div>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )}


              {/* Botones */}
              <div className="flex justify-end gap-4 pt-2">
                <Link href="/dashboard/compras/calidad/listado">
                  <Button type="button" variant="outline">
                    {t('common:cancel')}
                  </Button>
                </Link>
                <Button type="submit" disabled={loading || (!!fromPR && selectedItems.length === 0)}>
                  {loading ? (
                    <><IconLoader className="mr-2 h-4 w-4 animate-spin" />{t('common:loading')}</>
                  ) : (
                    selectedItems.length > 1 ? t('quality_inspection.bulk_process_action') : t('quality_inspection.create')
                  )}
                </Button>
              </div>

            </form>
          </CardContent>
        </Card>

        {/* Panel derecho: Resumen en Vivo de Inspección MP (4 cols) */}
        <div className="space-y-4 lg:col-span-4">
          <Card className="rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 border-b border-emerald-950/10 pb-3">
              <div className="flex items-center gap-2">
                <IconShieldCheck className="h-4 w-4 text-emerald-700" />
                <CardTitle className="text-sm font-bold">Resumen de Inspección MP</CardTitle>
              </div>
              <Badge variant="outline" className="border-emerald-300 bg-emerald-50 text-[11px] font-semibold text-emerald-800">
                Ingreso MP
              </Badge>
            </CardHeader>
            <CardContent className="space-y-3 pt-4 text-xs">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                <span className="text-muted-foreground">Ítem / Materia Prima</span>
                <span className="max-w-[58%] truncate font-semibold text-foreground">
                  {fromPR && selectedItems.length > 1
                    ? `${selectedItems.length} ítems seleccionados`
                    : formData.item_code || 'Sin seleccionar'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                <span className="text-muted-foreground">Recepción de Compra</span>
                <span className="max-w-[58%] truncate font-mono text-[11px] text-foreground">
                  {formData.reference_name || 'Sin asignar'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                <span className="text-muted-foreground">Fecha / Muestra</span>
                <span className="font-medium text-foreground">
                  {formData.report_date} · {formData.sample_size || 1} und
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
                <span className="text-muted-foreground">Inspector</span>
                <span className="font-medium text-foreground">{formData.inspected_by}</span>
              </div>

              <div className="rounded-lg border border-emerald-200/70 bg-emerald-50/40 p-3">
                <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-emerald-900">
                  Verificación de Ingreso MP
                </p>
                <ul className="space-y-1.5 text-[11px] text-slate-700">
                  <li className="flex items-center gap-1.5">
                    <IconCheck className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                    Bultos y sacos sellados sin humedad ni plagas
                  </li>
                  <li className="flex items-center gap-1.5">
                    <IconCheck className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                    Peso recibido coincide con la Orden de Compra
                  </li>
                  <li className="flex items-center gap-1.5">
                    <IconCheck className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                    Fecha de vencimiento / lote verificada (FEFO)
                  </li>
                </ul>
              </div>

              <Button
                type="submit"
                form="new-mp-quality-form"
                size="sm"
                disabled={loading || (!!fromPR && selectedItems.length === 0)}
                className="h-9 w-full gap-1.5 bg-emerald-700 text-xs font-semibold text-white hover:bg-emerald-800"
              >
                {loading ? (
                  <>
                    <IconLoader className="h-4 w-4 animate-spin" /> {t('common:loading')}
                  </>
                ) : (
                  <>
                    <IconCheck className="h-4 w-4" />{' '}
                    {selectedItems.length > 1
                      ? t('quality_inspection.bulk_process_action')
                      : t('quality_inspection.create')}
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </div>
        </div>

      </div>
    </PageContainer>
  );
}

