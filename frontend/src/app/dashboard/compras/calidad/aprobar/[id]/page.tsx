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
import { IconArrowLeft, IconLoader, IconCircleCheck, IconInfoCircle } from '@tabler/icons-react';
import PageContainer from '@/components/layout/page-container';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import type { QualityInspection } from '@/features/compras/types/purchase.types';

export default function AprobarCalidadPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const router = useRouter();
  const { t } = useTranslation(['purchases', 'common']);
  const [loading, setLoading] = useState(true);
  const [approving, setApproving] = useState(false);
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

  const handleApprove = async () => {
    if (!inspection) return;

    // Solo se pueden aprobar si están en estado Draft (docstatus=0)
    if (inspection.docstatus !== 0) {
      setError(t('quality_inspection.error_approve_not_draft'));
      return;
    }

    setApproving(true);
    setError(null);
    try {
      // En ERPNext, 'submit' es lo que aprueba formalmente y bloquea el doc
      const response = await purchaseManagementService.submitQualityInspection(resolvedParams.id);
      if (response.success) {
        toast.success(t('quality_inspection.approve_success_next_step'));
        
        // Redirigir al PR de referencia si existe
        if (inspection.reference_type === 'Purchase Receipt' && inspection.reference_name) {
          router.push(`/dashboard/compras/recepciones/detalle/${inspection.reference_name}`);
        } else {
          router.push(`/dashboard/compras/calidad/detalle/${resolvedParams.id}`);
        }
      } else {
        setError(response.message || t('quality_inspection.error_approve'));
      }
    } catch (err) {
      setError(t('quality_inspection.error_approve'));
    } finally {
      setApproving(false);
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
          <Card className="border-primary/20">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-primary">
                <IconCircleCheck className="h-5 w-5" />
                {t('quality_inspection.approve_title')}
              </CardTitle>
              <p className="text-sm text-muted-foreground">{inspection.name}</p>
            </CardHeader>
            <Separator />
            <CardContent className="p-3 sm:p-4 lg:p-6 space-y-6">
              
              {/* Alerta Informativa */}
              <div className="bg-muted border rounded-lg p-4 flex gap-3 items-start">
                <IconInfoCircle className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-sm font-medium">{t('common:information')}</p>
                  <p className="text-xs text-muted-foreground">
                    {t('quality_inspection.approve_info_msg')}
                    <span className="ml-1 font-semibold text-foreground">
                      {t(`common:statuses.${inspection.status}`)}
                    </span>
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
                  <p className="text-sm font-semibold">{t(`common:statuses.${inspection.status}`)}</p>
                </div>
              </div>

              {/* Botones de Acción */}
              <div className="flex justify-end gap-3 pt-4 border-t">
                <Link href={`/dashboard/compras/calidad/detalle/${resolvedParams.id}`}>
                  <Button variant="outline" disabled={approving}>
                    {t('common:cancel')}
                  </Button>
                </Link>
                <Button
                  onClick={handleApprove}
                  disabled={approving || inspection.docstatus !== 0}
                  className="bg-primary hover:bg-primary/90"
                >
                  {approving ? (
                    <><IconLoader className="mr-2 h-4 w-4 animate-spin" /> {t('common:loading')}</>
                  ) : (
                    <><IconCircleCheck className="mr-2 h-4 w-4" /> {t('quality_inspection.approve_inspection')}</>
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


