'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { IconArrowLeft, IconLoader, IconTrash, IconAlertTriangle } from '@tabler/icons-react';
import PageContainer from '@/components/layout/page-container';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import type { QualityInspection } from '@/features/compras/types/purchase.types';

export default function EliminarCalidadPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const router = useRouter();
  const { t } = useTranslation(['purchases', 'common']);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inspection, setInspection] = useState<QualityInspection | null>(null);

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
      } else {
        setError(response.message || t('quality_inspection.error_load'));
      }
    } catch (err) {
      setError(t('quality_inspection.error_load'));
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!inspection) return;
    
    // Solo se pueden eliminar si están en borrador (docstatus=0)
    if (inspection.docstatus !== 0) {
      setError(t('quality_inspection.error_delete_not_draft'));
      return;
    }

    setDeleting(true);
    setError(null);
    try {
      const response = await purchaseManagementService.deleteQualityInspection(resolvedParams.id);
      if (response.success) {
        toast.success(t('quality_inspection.delete_success'));
        router.push('/dashboard/compras/calidad/listado');
      } else {
        setError(response.message || t('quality_inspection.error_delete'));
      }
    } catch (err) {
      setError(t('quality_inspection.error_delete'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <PageContainer scrollable isLoading={loading}>
      <div className="max-w-4xl mx-auto space-y-4">
        
        {/* Navegación */}
        <div className="flex items-center gap-2">
          <Link href={`/dashboard/compras/calidad/detalle/${resolvedParams.id}`}>
            <Button variant="ghost" size="sm">
              <IconArrowLeft className="mr-2 h-4 w-4" /> {t('common:back')}
            </Button>
          </Link>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {inspection && (
          <Card className="border-destructive/20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-destructive">
                <IconTrash className="h-5 w-5" />
                {t('quality_inspection.delete_title')}
              </CardTitle>
              <p className="text-sm text-muted-foreground">{inspection.name}</p>
            </CardHeader>
            <Separator />
            <CardContent className="p-3 sm:p-4 lg:p-6 space-y-6">
              
              {/* Alerta de Advertencia Crítica */}
              <div className="bg-destructive/5 border border-destructive/20 rounded-lg p-4 flex gap-3 items-start">
                <IconAlertTriangle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-destructive">{t('common:confirm_action')}</p>
                  <p className="text-xs text-muted-foreground">
                    {t('quality_inspection.confirm_delete')}
                  </p>
                </div>
              </div>

              {/* Grid de Datos */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-2">
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider">{t('quality_inspection.inspection_type')}</p>
                  <p className="text-sm font-semibold">{inspection.inspection_type}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider">{t('quality_inspection.item_code')}</p>
                  <p className="text-sm font-semibold">{inspection.item_code}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider">{t('quality_inspection.report_date')}</p>
                  <p className="text-sm font-semibold">{inspection.report_date}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider">{t('quality_inspection.status')}</p>
                  <p className="text-sm font-semibold text-destructive">{t(`common:statuses.${inspection.status}`)}</p>
                </div>
              </div>

              {/* Botones de Acción */}
              <div className="flex justify-end gap-3 pt-4 border-t">
                <Link href={`/dashboard/compras/calidad/detalle/${resolvedParams.id}`}>
                  <Button variant="outline" disabled={deleting}>
                    {t('common:back')}
                  </Button>
                </Link>
                <Button 
                  variant="destructive"
                  onClick={handleDelete} 
                  disabled={deleting || inspection.docstatus !== 0}
                >
                  {deleting ? (
                    <><IconLoader className="mr-2 h-4 w-4 animate-spin" /> {t('common:loading')}</>
                  ) : (
                    <><IconTrash className="mr-2 h-4 w-4" /> {t('quality_inspection.delete_inspection')}</>
                  )}
                </Button>
              </div>

            </CardContent>
          </Card>
        )}
      </div>
    </PageContainer>
  );
}


