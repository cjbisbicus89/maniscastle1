'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { IconArrowLeft, IconCheck, IconX, IconTrash, IconClipboardCheck, IconPrinter, IconEdit } from '@tabler/icons-react';
import { formatNumber } from '@/lib/utils';
import Link from 'next/link';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import PageContainer from '@/components/layout/page-container';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import { PurchaseReceipt } from '@/features/compras/types/purchase.types';
import { useStatusTranslation } from '@/lib/utils/translation-utils';

// Variantes de Badge por estado
const statusVariant: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  Draft: 'secondary',
  Submitted: 'default',
  'To Bill': 'outline',
  Completed: 'default',
  Cancelled: 'destructive',
};

export default function DetalleRecepcionPage() {
  const handlePrint = () => window.print();
  const { t } = useTranslation(['purchases', 'common']);
  const { translateStatus } = useStatusTranslation();
  const params = useParams();
  const [receipt, setReceipt] = useState<PurchaseReceipt | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const loadReceipt = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await purchaseManagementService.getPurchaseReceipt(params.id as string);
      if (response.success && response.data) {
        setReceipt(response.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar recepción');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReceipt();
  }, [params.id]);

  const handleSubmit = async () => {
    try {
      setActionLoading('submit');
      await purchaseManagementService.submitPurchaseReceipt(params.id as string);
      loadReceipt();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al enviar recepción');
    } finally {
      setActionLoading(null);
    }
  };

  const handleCancel = async () => {
    try {
      setActionLoading('cancel');
      await purchaseManagementService.cancelPurchaseReceipt(params.id as string);
      loadReceipt();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cancelar recepción');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async () => {
    if (!confirm('¿Está seguro de eliminar esta recepción?')) return;
    try {
      setActionLoading('delete');
      await purchaseManagementService.deletePurchaseReceipt(params.id as string);
      window.location.href = '/dashboard/compras/recepciones/listado';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar recepción');
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) return (
    <PageContainer>
      <div className="max-w-6xl mx-auto space-y-4">
        <div className="h-10 w-48 bg-muted animate-pulse rounded" />
        <div className="h-64 w-full bg-muted animate-pulse rounded" />
        <div className="h-48 w-full bg-muted animate-pulse rounded" />
      </div>
    </PageContainer>
  );

  if (error || !receipt) return (
    <PageContainer>
      <div className="max-w-6xl mx-auto">
        <Alert variant="destructive">
          <AlertDescription>{error ?? t('purchase_receipt.not_found')}</AlertDescription>
        </Alert>
      </div>
    </PageContainer>
  );

  return (
    <PageContainer scrollable>
      <div className="w-full max-w-6xl mx-auto space-y-6 print:max-w-full print:w-full print:m-0 print:p-0">

        {/* Navegación y acciones - print:hidden */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 print:hidden">
          <Link href="/dashboard/compras/recepciones/listado">
            <Button variant="ghost" size="sm" className="min-h-[44px]">
              <IconArrowLeft className="mr-2 h-4 w-4" />
              {t('common:back')}
            </Button>
          </Link>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={handlePrint} className="min-h-[44px]">
              <IconPrinter className="mr-2 h-4 w-4" />
              {t('common:print')}
            </Button>
            {receipt.docstatus === 0 && (
              <>
                <Button onClick={handleSubmit} disabled={actionLoading === 'submit'} className="min-h-[44px]">
                  <IconCheck className="mr-2 h-4 w-4" />
                  {actionLoading === 'submit' ? t('common:sending') : t('purchase_receipt.confirm_inventory')}
                </Button>
                <Button onClick={handleCancel} variant="outline" disabled={actionLoading === 'cancel'} className="min-h-[44px]">
                  <IconX className="mr-2 h-4 w-4" />
                  {actionLoading === 'cancel' ? t('common:cancelling') : t('common:cancel')}
                </Button>
                <Button onClick={handleDelete} variant="destructive" disabled={actionLoading === 'delete'} className="min-h-[44px]">
                  <IconTrash className="mr-2 h-4 w-4" />
                  {actionLoading === 'delete' ? t('common:deleting') : t('common:delete')}
                </Button>
              </>
            )}
            <Link href={`/dashboard/compras/recepciones/actualizar/${receipt.name}`}>
              <Button variant="outline" size="sm" className="min-h-[44px]">
                <IconEdit className="mr-2 h-4 w-4" />
                {t('common:edit')}
              </Button>
            </Link>
          </div>
        </div>

        {/* Header profesional de impresión - hidden print:block */}
        <div className="hidden print:block mb-6 pb-4 border-b-2 border-black">
          <div className="flex justify-between items-start">
            <div className="flex items-center gap-3">
              <img src="/logo-real.png" alt="Logo empresa" className="h-14 w-auto object-contain" />
            </div>
            <div className="text-right">
              <h1 className="text-xl font-bold text-black uppercase tracking-wide">
                {t('purchase_receipt.detail_title')}
              </h1>
              <p className="text-base font-semibold text-black mt-1">{receipt.name}</p>
              <p className="text-sm text-gray-500 mt-1">
                {t('common:printed_on')}: {new Date().toLocaleDateString('es-CO', {
                  year: 'numeric', month: 'long', day: 'numeric'
                })}
              </p>
              <p className="text-sm font-medium text-black">
                {t('purchase_receipt.status')}: {translateStatus(receipt.status)}
              </p>
            </div>
          </div>
        </div>

        {/* Sección principal - grid-cols-1 lg:grid-cols-2 print:grid-cols-2 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 print:grid-cols-2 gap-4 print:gap-6">
          <Card className="print-no-break">
            <CardHeader className="pb-3 print:pb-2">
              <CardTitle className="text-base">{t('purchase_receipt.information')}</CardTitle>
            </CardHeader>
            <Separator />
            <CardContent className="p-4 sm:p-5 lg:p-6 print:p-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 print:gap-3">
                <div className="sm:col-span-2">
                  <p className="text-sm text-muted-foreground print:text-gray-600">{t('purchase_receipt.supplier')}</p>
                  <p className="font-semibold print:text-black">{receipt.supplier_name}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground print:text-gray-600">{t('purchase_receipt.status')}</p>
                  <Badge variant={statusVariant[receipt.status] ?? 'secondary'} className="print:hidden">
                    {translateStatus(receipt.status)}
                  </Badge>
                  <p className="hidden print:block font-semibold print:text-black">{translateStatus(receipt.status)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground print:text-gray-600">{t('purchase_receipt.posting_date')}</p>
                  <p className="font-semibold print:text-black">{receipt.posting_date}</p>
                </div>
                {receipt.posting_time && (
                  <div>
                    <p className="text-sm text-muted-foreground print:text-gray-600">{t('purchase_receipt.posting_time')}</p>
                    <p className="font-semibold print:text-black">{receipt.posting_time}</p>
                  </div>
                )}
                <div>
                  <p className="text-sm text-muted-foreground print:text-gray-600">{t('purchase_receipt.currency')}</p>
                  <p className="font-semibold print:text-black">{receipt.currency}</p>
                </div>
                {receipt.per_billed !== undefined && (
                  <div>
                    <p className="text-sm text-muted-foreground print:text-gray-600">{t('purchase_receipt.per_billed')}</p>
                    <p className="font-semibold print:text-black">{formatNumber(receipt.per_billed)}%</p>
                  </div>
                )}
                {receipt.per_returned !== undefined && (
                  <div>
                    <p className="text-sm text-muted-foreground print:text-gray-600">{t('purchase_receipt.per_returned')}</p>
                    <p className="font-semibold print:text-black">{formatNumber(receipt.per_returned)}%</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="print-no-break">
            <CardHeader className="pb-3 print:pb-2">
              <CardTitle className="text-base">{t('purchase_receipt.financial_info')}</CardTitle>
            </CardHeader>
            <Separator />
            <CardContent className="p-4 sm:p-5 lg:p-6 print:p-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 print:gap-3">
                <div className="sm:col-span-2">
                  <p className="text-sm text-muted-foreground print:text-gray-600">{t('purchase_receipt.grand_total')}</p>
                  <p className="font-semibold print:text-black">{formatNumber(receipt.grand_total)}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Items */}
        <div>
          <h3 className="font-semibold mb-4 print:mb-2 print:text-black">{t('purchase_receipt.items')}</h3>
          <div className="space-y-3 print:space-y-2">
            {receipt.items.map((item, index) => (
              <Card key={index} className="border print-no-break print:shadow-none">
                <CardContent className="p-4 print:p-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 print:grid-cols-4 gap-4 print:gap-2">
                    <div>
                      <p className="text-sm text-muted-foreground print:text-gray-600">{t('purchase_receipt.item_code')}</p>
                      <p className="font-semibold print:text-black">{item.item_code}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground print:text-gray-600">{t('purchase_receipt.item_name')}</p>
                      <p className="font-semibold print:text-black">{item.item_name}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground print:text-gray-600">{t('purchase_receipt.qty')}</p>
                      <p className="font-semibold print:text-black">{formatNumber(item.qty)}</p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground print:text-gray-600">{t('purchase_receipt.warehouse')}</p>
                      <p className="font-semibold print:text-black">{item.warehouse}</p>
                    </div>
                    {item.received_qty !== undefined && (
                      <div>
                        <p className="text-sm text-muted-foreground print:text-gray-600">{t('purchase_receipt.received_qty')}</p>
                        <p className="font-semibold print:text-black">{formatNumber(item.received_qty)}</p>
                      </div>
                    )}
                    {item.rejected_qty !== undefined && (
                      <div>
                        <p className="text-sm text-muted-foreground print:text-gray-600">{t('purchase_receipt.rejected_qty')}</p>
                        <p className="font-semibold print:text-black">{formatNumber(item.rejected_qty)}</p>
                      </div>
                    )}
                    {item.rate !== undefined && (
                      <div>
                        <p className="text-sm text-muted-foreground print:text-gray-600">{t('purchase_receipt.rate')}</p>
                        <p className="font-semibold print:text-black">{formatNumber(item.rate)}</p>
                      </div>
                    )}
                    {item.amount !== undefined && (
                      <div>
                        <p className="text-sm text-muted-foreground print:text-gray-600">{t('purchase_receipt.amount')}</p>
                        <p className="font-semibold print:text-black">{formatNumber(item.amount)}</p>
                      </div>
                    )}
                    {item.description && (
                      <div className="col-span-1 sm:col-span-2 lg:col-span-4">
                        <p className="text-sm text-muted-foreground mb-1 print:text-gray-600">{t('purchase_receipt.description')}</p>
                        <p className="text-sm bg-muted p-3 rounded print:bg-white print:border print:border-gray-200">{item.description}</p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {/* Información de Auditoría - print:hidden */}
        <Card className="print:hidden">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{t('purchase_receipt.audit_info')}</CardTitle>
          </CardHeader>
          <Separator />
          <CardContent className="p-4 sm:p-5 lg:p-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {receipt.creation && (
                <div>
                  <p className="text-sm text-muted-foreground">{t('purchase_receipt.creation')}</p>
                  <p className="font-semibold">{receipt.creation}</p>
                </div>
              )}
              {receipt.modified && (
                <div>
                  <p className="text-sm text-muted-foreground">{t('purchase_receipt.modified')}</p>
                  <p className="font-semibold">{receipt.modified}</p>
                </div>
              )}
              {receipt.owner && (
                <div>
                  <p className="text-sm text-muted-foreground">{t('purchase_receipt.owner')}</p>
                  <p className="font-semibold">{receipt.owner}</p>
                </div>
              )}
              {receipt.modified_by && (
                <div>
                  <p className="text-sm text-muted-foreground">{t('purchase_receipt.modified_by')}</p>
                  <p className="font-semibold">{receipt.modified_by}</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Acción para crear inspección - print:hidden */}
        {receipt.docstatus === 1 && (
          <div className="print:hidden">
            <Link href={`/dashboard/compras/calidad/nueva?from_pr=${receipt.name}`}>
              <Button variant="outline" className="min-h-[44px]">
                <IconClipboardCheck className="mr-2 h-4 w-4" />
                {t('purchase_receipt.create_inspection')}
              </Button>
            </Link>
          </div>
        )}

        {/* Footer de impresión - hidden print:block */}
        <div className="hidden print:block mt-8 pt-4 border-t border-black">
          <div className="grid grid-cols-3 gap-8 text-sm text-gray-600 text-center">
            <div>
              <div className="border-t border-black pt-2 mt-8">
                {t('common:print_signature_1')}
              </div>
            </div>
            <div>
              <div className="border-t border-black pt-2 mt-8">
                {t('common:print_signature_2')}
              </div>
            </div>
            <div>
              <div className="border-t border-black pt-2 mt-8">
                {t('common:print_signature_3')}
              </div>
            </div>
          </div>
        </div>

      </div>
    </PageContainer>
  );
}
