'use client';

import { useState, useEffect, use } from 'react';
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
import { IconArrowLeft, IconLoader } from '@tabler/icons-react';
import PageContainer from '@/components/layout/page-container';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import type { QualityInspectionFormData } from '@/features/compras/types/purchase.types';
import RelatedSelect from '@/features/compras/components/RelatedSelect';

export default function ActualizarCalidadPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const router = useRouter();
  const { t } = useTranslation(['purchases', 'common']);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [formData, setFormData] = useState<QualityInspectionFormData>({
    inspection_type: 'Incoming',
    reference_type: 'Purchase Receipt',
    reference_name: '',
    item_code: '',
    item_name: '',
    report_date: '',
    sample_size: 1,
    inspected_by: ''
  });

  useEffect(() => {
    loadInspection();
  }, [resolvedParams.id]);

  const loadInspection = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await purchaseManagementService.getQualityInspection(resolvedParams.id);
      if (response.success) {
        const inspection = response.data;
        
        // Validar docstatus - solo permitir editar Draft (docstatus=0)
        if (inspection.docstatus !== 0) {
          setError(t('quality_inspection.error_edit_not_draft'));
          setLoading(false);
          return;
        }
        
        setFormData({
          inspection_type: inspection.inspection_type,
          reference_type: inspection.reference_type,
          reference_name: inspection.reference_name,
          item_code: inspection.item_code,
          item_name: inspection.item_name,
          report_date: inspection.report_date,
          sample_size: inspection.sample_size,
          inspected_by: inspection.inspected_by
        });
      } else {
        setError(response.message || t('quality_inspection.error_load'));
      }
    } catch (err) {
      setError(t('quality_inspection.error_load'));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const response = await purchaseManagementService.updateQualityInspection(resolvedParams.id, formData);
      if (response.success) {
        toast.success(t('common:saved_successfully'));
        router.push(`/dashboard/compras/calidad/detalle/${resolvedParams.id}`);
      } else {
        setError(response.message || t('quality_inspection.error_update'));
      }
    } catch (err) {
      setError(t('quality_inspection.error_update'));
    } finally {
      setSaving(false);
    }
  };

  const handleInputChange = (field: keyof QualityInspectionFormData, value: string | number) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <PageContainer scrollable isLoading={loading}>
      <div className="max-w-6xl mx-auto space-y-4">
        
        {/* Cabecera ejecutiva blanca */}
        <div className="flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Link href={`/dashboard/compras/calidad/detalle/${resolvedParams.id}`}>
              <Button variant="outline" size="sm" className="h-9 gap-1.5 whitespace-nowrap">
                <IconArrowLeft className="h-4 w-4" /> {t('common:back')}
              </Button>
            </Link>
            <h1 className="text-base font-bold tracking-tight text-foreground sm:text-lg">
              {t('quality_inspection.edit_title')}: {resolvedParams.id}
            </h1>
          </div>
        </div>

        {/* Card principal */}
        <Card className="relative z-10 rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card">
          <CardContent className="p-4 sm:p-5 lg:p-6 overflow-visible">
            <form onSubmit={handleSubmit} className="space-y-8">

              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              {/* Fila 1: campos de referencia (readonly en actualización usualmente) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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

              {/* Fila 2: Nombre de Referencia */}
              <div className="space-y-2">
                <Label htmlFor="reference_name">{t('quality_inspection.reference_name')}</Label>
                <Input
                  id="reference_name"
                  value={formData.reference_name}
                  disabled
                  readOnly
                  className="bg-muted cursor-not-allowed min-h-[44px]"
                />
              </div>

              {/* Fila 3: Item */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="sm:col-span-2 lg:col-span-2 space-y-2">
                  <Label htmlFor="item_code">{t('quality_inspection.item_code')}</Label>
                  <Input
                    id="item_code"
                    value={formData.item_code}
                    disabled
                    readOnly
                    className="bg-muted cursor-not-allowed min-h-[44px]"
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-2 space-y-2">
                  <Label htmlFor="item_name">{t('quality_inspection.item_name')}</Label>
                  <Input
                    id="item_name"
                    value={formData.item_name || ''}
                    disabled
                    readOnly
                    className="bg-muted cursor-not-allowed min-h-[44px]"
                  />
                </div>
              </div>

              {/* Fila 4: Datos editables */}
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

              {/* Fila 5: Inspector */}
              <div className="space-y-2">
                <Label htmlFor="inspected_by">{t('quality_inspection.inspected_by')} <span className="text-destructive">*</span></Label>
                <Input
                  id="inspected_by"
                  value={formData.inspected_by}
                  onChange={(e) => handleInputChange('inspected_by', e.target.value)}
                  required
                  className="min-h-[44px]"
                />
              </div>

              {/* Botones */}
              <div className="flex justify-end gap-4 pt-2">
                <Link href={`/dashboard/compras/calidad/detalle/${resolvedParams.id}`}>
                  <Button type="button" variant="outline">
                    {t('common:cancel')}
                  </Button>
                </Link>
                <Button type="submit" disabled={saving}>
                  {saving ? (
                    <><IconLoader className="mr-2 h-4 w-4 animate-spin" />{t('common:loading')}</>
                  ) : t('common:save')}
                </Button>
              </div>

            </form>
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  );
}
