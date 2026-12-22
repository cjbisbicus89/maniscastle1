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
import { IconArrowLeft, IconLink, IconLoader, IconCheck, IconX } from '@tabler/icons-react';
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
      <div className="w-full space-y-5">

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

        {/* Card única — formulario compacto (Patrón 6.1) */}
        <Card className="relative z-10 rounded-xl border border-emerald-950/10 bg-white shadow-xs">
          <CardHeader>
            <CardTitle className="text-base font-bold">{t('quality_inspection.new_title')}</CardTitle>
          </CardHeader>
          <Separator />
          <CardContent className="p-4 sm:p-5 lg:p-6 overflow-visible">
            <form onSubmit={handleSubmit} className="space-y-8">

              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {/* Sección de Ítems (Checklist Masivo o Selección Única) */}
              {fromPR ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Label className="text-base font-semibold">{t('quality_inspection.items_to_inspect')}</Label>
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
                </div>
              ) : (
                <div className="space-y-2">
                  <RelatedSelect
                    label={t('quality_inspection.item_code')}
                    value={formData.item_code}
                    onChange={(value) => handleInputChange('item_code', value)}
                    entityType="item"
                    placeholder={t('quality_inspection.select_item')}
                    required
                    className="w-full min-h-[44px]"
                  />
                </div>
              )}

              {/* Fila 1: campos readonly (50% c/u) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t">
                <div className="sm:col-span-2 lg:col-span-2 space-y-2">
                  <Label htmlFor="inspection_type">{t('quality_inspection.inspection_type')}</Label>
                  <Input
                    id="inspection_type"
                    value={formData.inspection_type}
                    disabled
                    readOnly
                    className="bg-muted cursor-not-allowed min-h-[44px]"
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-2 space-y-2">
                  <Label htmlFor="reference_type">{t('quality_inspection.reference_type')}</Label>
                  <Input
                    id="reference_type"
                    value={formData.reference_type}
                    disabled
                    readOnly
                    className="bg-muted cursor-not-allowed min-h-[44px]"
                  />
                </div>
              </div>

              {/* Fila 2: campo principal (100%) */}
              <div className="space-y-2">
                <Label htmlFor="reference_name">{t('quality_inspection.reference_name')}</Label>
                <Input
                  id="reference_name"
                  value={formData.reference_name}
                  disabled={!!fromPR}
                  readOnly={!!fromPR}
                  onChange={(e) => handleInputChange('reference_name', e.target.value)}
                  className={fromPR ? "bg-muted cursor-not-allowed min-h-[44px]" : "min-h-[44px]"}
                  placeholder={t('quality_inspection.select_purchase_receipt')}
                  required
                />
              </div>

              {/* Fila 5: 2 campos iguales (50% c/u) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="sm:col-span-2 lg:col-span-2 space-y-2">
                  <Label htmlFor="report_date">{t('quality_inspection.report_date')} <span className="text-destructive">*</span></Label>
                  <Input
                    id="report_date"
                    type="date"
                    value={formData.report_date}
                    onChange={(e) => handleInputChange('report_date', e.target.value)}
                    required
                    className="min-h-[44px]"
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-2 space-y-2">
                  <Label htmlFor="sample_size">{t('quality_inspection.sample_size')} <span className="text-destructive">*</span></Label>
                  <NumberInput
                    id="sample_size"
                    value={formData.sample_size || 0}
                    onChange={(value) => handleInputChange('sample_size', value)}
                    decimals={0}
                    required
                    className="min-h-[44px]"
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

              {/* Fila 5: campo readonly (100%) */}
              <div className="space-y-2">
                <Label htmlFor="inspected_by">{t('quality_inspection.inspected_by')}</Label>
                <Input
                  id="inspected_by"
                  value={formData.inspected_by}
                  disabled
                  readOnly
                  className="bg-muted cursor-not-allowed min-h-[44px]"
                />
              </div>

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

      </div>
    </PageContainer>
  );
}

