'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { formatNumber } from '@/lib/utils';
import PageContainer from '@/components/layout/page-container';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import { 
  IconArrowLeft, 
  IconLoader, 
  IconSend, 
  IconTrash, 
  IconX, 
  IconCircleCheck, 
  IconPackage,
  IconEdit,
  IconHistory
} from '@tabler/icons-react';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import type { QualityInspection } from '@/features/compras/types/purchase.types';
import { useQualityInspectionTranslation } from '@/lib/utils/translation-utils';

export default function DetalleCalidadPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const { t } = useTranslation(['purchases', 'common']);
  const { translateInspectionType, translateStatus } = useQualityInspectionTranslation();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inspection, setInspection] = useState<QualityInspection | null>(null);
  const [itemRequiresBatch, setItemRequiresBatch] = useState(false);

  const formatDateTime = (dateString: string) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}`;
  };

  useEffect(() => {
    loadInspection();
  }, [resolvedParams.id]);

  const loadInspection = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await purchaseManagementService.getQualityInspection(resolvedParams.id);
      if (response.success) {
        setInspection(response.data);
        if (response.data.item_code) {
          checkItemBatch(response.data.item_code);
        }
      } else {
        setError(response.message || t('quality_inspection.error_load'));
      }
    } catch (err) {
      setError(t('quality_inspection.error_load'));
    } finally {
      setLoading(false);
    }
  };

  const checkItemBatch = async (itemCode: string) => {
    try {
      const res = await purchaseManagementService.getItem(itemCode);
      if (res.success && res.data) {
        setItemRequiresBatch(res.data.has_batch_no === 1);
      }
    } catch (e) {
      console.warn('Could not fetch item to check batch status');
    }
  };

  const handleSubmit = async () => {
    setActionLoading(true);
    setError(null);
    try {
      const response = await purchaseManagementService.submitQualityInspection(resolvedParams.id);
      if (response.success) {
        toast.success(t('quality_inspection.submit_success'));
        loadInspection();
      } else {
        setError(response.message || t('quality_inspection.error_submit'));
      }
    } catch (err) {
      setError(t('quality_inspection.error_submit'));
    } finally {
      setActionLoading(false);
    }
  };

  const statusVariant = (status: string) => {
    switch (status) {
      case 'Draft': return 'secondary';
      case 'Accepted': return 'default';
      case 'Rejected': return 'destructive';
      case 'Cancelled': return 'outline';
      default: return 'outline';
    }
  };

  return (
    <PageContainer scrollable isLoading={loading}>
      <div className="max-w-6xl mx-auto space-y-6">

        {/* Navegación y Acciones Rápidas */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="flex items-center gap-2">
            <Button 
              variant="ghost" 
              size="sm"
              onClick={() => router.push('/dashboard/compras/calidad/listado')}
            >
              <IconArrowLeft className="h-4 w-4 mr-2" />
              {t('common:back')}
            </Button>
          </div>

          <div className="flex flex-wrap gap-2">
            {inspection && inspection.docstatus === 0 && (
              <>
                <Link href={`/dashboard/compras/calidad/actualizar/${resolvedParams.id}`}>
                  <Button variant="outline" size="sm" disabled={actionLoading}>
                    <IconEdit className="h-4 w-4 mr-2" /> {t('common:edit')}
                  </Button>
                </Link>
                <Button
                  variant="default"
                  size="sm"
                  onClick={handleSubmit}
                  disabled={actionLoading}
                >
                  {actionLoading && <IconLoader className="h-4 w-4 mr-2 animate-spin" />}
                  {actionLoading ? t('common:sending') : t('common:submit')}
                </Button>
                <Link href={`/dashboard/compras/calidad/eliminar/${resolvedParams.id}`}>
                  <Button variant="destructive" size="sm" disabled={actionLoading}>
                    <IconTrash className="h-4 w-4 mr-2" /> {t('common:delete')}
                  </Button>
                </Link>
              </>
            )}
            {inspection && inspection.docstatus === 1 && (
              <Link href={`/dashboard/compras/calidad/cancelar/${resolvedParams.id}`}>
                <Button variant="destructive" size="sm" disabled={actionLoading}>
                  <IconX className="h-4 w-4 mr-2" /> {t('common:cancel')}
                </Button>
              </Link>
            )}
            {inspection?.status === 'Accepted' && itemRequiresBatch && (
              <Link href={`/dashboard/compras/lotes/nuevo?from_qi=${inspection.name}`}>
                <Button size="sm" className="bg-green-600 hover:bg-green-700 text-white">
                  <IconPackage className="mr-2 h-4 w-4" />
                  {t('quality_inspection.create_batch')}
                </Button>
              </Link>
            )}
          </div>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {inspection && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Columna Izquierda: Datos Principales */}
            <div className="lg:col-span-2 space-y-6">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
                  <div className="space-y-1">
                    <CardTitle className="text-xl font-bold">{t('quality_inspection.detail_title')}</CardTitle>
                    <p className="text-sm text-muted-foreground">{inspection.name}</p>
                  </div>
                  <Badge variant={statusVariant(inspection.status)}>
                    {translateStatus(inspection.status)}
                  </Badge>
                </CardHeader>
                <Separator />
                <CardContent className="p-6">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-6 gap-x-4">
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider">{t('quality_inspection.inspection_type')}</p>
                      <p className="text-sm font-semibold">{translateInspectionType(inspection.inspection_type)}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider">{t('quality_inspection.reference_type')}</p>
                      <p className="text-sm font-semibold">{inspection.reference_type}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider">{t('quality_inspection.reference_name')}</p>
                      <p className="text-sm font-semibold text-primary">{inspection.reference_name}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider">{t('quality_inspection.report_date')}</p>
                      <p className="text-sm font-semibold">{inspection.report_date}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider">{t('quality_inspection.item_code')}</p>
                      <p className="text-sm font-semibold">{inspection.item_code}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider">{t('quality_inspection.item_name')}</p>
                      <p className="text-sm font-semibold">{inspection.item_name || '-'}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider">{t('quality_inspection.sample_size')}</p>
                      <p className="text-sm font-semibold">{formatNumber(inspection.sample_size)}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="text-xs text-muted-foreground uppercase tracking-wider">{t('quality_inspection.inspected_by')}</p>
                      <p className="text-sm font-semibold">{inspection.inspected_by}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Sección de Lecturas (Readings) */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg font-semibold">{t('quality_inspection.readings')}</CardTitle>
                </CardHeader>
                <Separator />
                <CardContent className="p-0">
                  {inspection.readings && inspection.readings.length > 0 ? (
                    <div className="divide-y">
                      {inspection.readings.map((reading, index) => (
                        <div key={index} className="p-6 space-y-4">
                          <div className="flex justify-between items-center">
                            <span className="text-xs font-bold text-muted-foreground uppercase">
                              {t('quality_inspection.reading')} {index + 1}
                            </span>
                            <Badge variant={reading.status === 'Accepted' ? 'default' : 'destructive'}>
                              {reading.status === 'Accepted' ? t('quality_inspection.accepted') : t('quality_inspection.rejected')}
                            </Badge>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                            <div className="col-span-full sm:col-span-2 lg:col-span-1 space-y-1">
                              <p className="text-xs text-muted-foreground">{t('quality_inspection.specification')}</p>
                              <p className="text-sm font-medium">{reading.specification}</p>
                            </div>
                            <div className="space-y-1">
                              <p className="text-xs text-muted-foreground">{t('quality_inspection.value')}</p>
                              <p className="text-sm font-medium">{reading.value || '-'}</p>
                            </div>
                            <div className="space-y-1">
                              <p className="text-xs text-muted-foreground">{t('quality_inspection.numeric')}</p>
                              <p className="text-sm font-medium">{reading.numeric !== undefined ? formatNumber(reading.numeric) : '-'}</p>
                            </div>
                            <div className="space-y-1">
                              <p className="text-xs text-muted-foreground">{t('quality_inspection.min_value')}</p>
                              <p className="text-sm font-medium">{reading.min_value !== undefined ? formatNumber(reading.min_value) : '-'}</p>
                            </div>
                            <div className="space-y-1">
                              <p className="text-xs text-muted-foreground">{t('quality_inspection.max_value')}</p>
                              <p className="text-sm font-medium">{reading.max_value !== undefined ? formatNumber(reading.max_value) : '-'}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="p-8 text-center text-muted-foreground italic">
                      {t('quality_inspection.no_readings')}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Columna Derecha: Auditoría y Extra */}
            <div className="space-y-6">
              <Card>
                <CardHeader className="flex flex-row items-center gap-2 space-y-0 pb-3">
                  <IconHistory className="h-4 w-4 text-muted-foreground" />
                  <CardTitle className="text-sm font-semibold">{t('quality_inspection.audit_info')}</CardTitle>
                </CardHeader>
                <Separator />
                <CardContent className="p-4 space-y-4">
                  <div className="space-y-1">
                    <p className="text-[10px] text-muted-foreground uppercase">{t('quality_inspection.creation')}</p>
                    <p className="text-xs font-medium">{formatDateTime(inspection.creation || '')}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] text-muted-foreground uppercase">{t('quality_inspection.modified')}</p>
                    <p className="text-xs font-medium">{formatDateTime(inspection.modified || '')}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] text-muted-foreground uppercase">{t('quality_inspection.owner')}</p>
                    <p className="text-xs font-medium">{inspection.owner}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[10px] text-muted-foreground uppercase">{t('quality_inspection.modified_by')}</p>
                    <p className="text-xs font-medium">{inspection.modified_by}</p>
                  </div>
                </CardContent>
              </Card>

              {inspection.quality_inspection_template && (
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm font-semibold">{t('quality_inspection.quality_inspection_template')}</CardTitle>
                  </CardHeader>
                  <Separator />
                  <CardContent className="p-4">
                    <p className="text-xs font-medium text-primary">{inspection.quality_inspection_template}</p>
                  </CardContent>
                </Card>
              )}
            </div>

          </div>
        )}
      </div>
    </PageContainer>
  );
}

