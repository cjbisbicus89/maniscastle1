'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { IconArrowLeft, IconCheck, IconX, IconTrash, IconTruck, IconPrinter } from '@tabler/icons-react';
import { formatNumber } from '@/lib/utils';
import Link from 'next/link';
import { Alert, AlertDescription } from '@/components/ui/alert';
import PageContainer from '@/components/layout/page-container';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import { PurchaseOrder } from '@/features/compras/types/purchase.types';
import { useStatusTranslation } from '@/lib/utils/translation-utils';

export default function DetalleOrdenPage() {
  const { t } = useTranslation(['purchases', 'common']);
  const { translateStatus } = useStatusTranslation();
  const params = useParams();
  const [order, setOrder] = useState<PurchaseOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const handlePrint = () => window.print();

  const loadOrder = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await purchaseManagementService.getPurchaseOrder(params.id as string);
      if (response.success && response.data) {
        setOrder(response.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar orden');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrder();
  }, [params.id]);

  const handleSubmit = async () => {
    try {
      setActionLoading('submit');
      await purchaseManagementService.submitPurchaseOrder(params.id as string);
      toast.success(t('purchase_order.submit_success'));
      loadOrder();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('purchase_order.error_submit'));
    } finally {
      setActionLoading(null);
    }
  };

  const handleCancel = async () => {
    try {
      setActionLoading('cancel');
      await purchaseManagementService.cancelPurchaseOrder(params.id as string);
      toast.success(t('purchase_order.cancel_success'));
      loadOrder();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('purchase_order.error_cancel'));
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async () => {
    if (!confirm(t('purchase_order.confirm_delete'))) return;
    try {
      setActionLoading('delete');
      await purchaseManagementService.deletePurchaseOrder(params.id as string);
      toast.success(t('purchase_order.delete_success'));
      window.location.href = '/dashboard/compras/ordenes/listado';
    } catch (err) {
      setError(err instanceof Error ? err.message : t('purchase_order.error_delete'));
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) return <div className="p-6">{t('common:loading')}</div>;

  if (error) return <div className="p-6"><Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert></div>;

  if (!order) return <div className="p-6">{t('purchase_order.not_found')}</div>;

  return (
    <PageContainer scrollable>
      <div className="w-full max-w-6xl mx-auto space-y-6 print:max-w-full print:w-full print:m-0 print:p-0">
        {/* Navegación y acciones — oculto en impresión */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 print:hidden">
          <Link href="/dashboard/compras/ordenes/listado">
            <Button variant="ghost" size="sm" className="min-h-[44px]">
              <IconArrowLeft className="mr-2 h-4 w-4" /> {t('common:back')}
            </Button>
          </Link>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={handlePrint} className="min-h-[44px]">
              <IconPrinter className="mr-2 h-4 w-4" />
              {t('common:print')}
            </Button>
            <Link href={`/dashboard/compras/ordenes/actualizar/${params.id}`}>
              <Button variant="outline" size="sm" className="min-h-[44px]">
                {t('common:edit')}
              </Button>
            </Link>
            {order.docstatus === 0 && (
              <Button size="sm" onClick={handleSubmit} disabled={actionLoading === 'submit'} className="min-h-[44px]">
                <IconCheck className="mr-2 h-4 w-4" />
                {actionLoading === 'submit' ? t('common:loading') : t('purchase_order.submit_order')}
              </Button>
            )}
            {order.docstatus === 1 && (
              <Button variant="outline" size="sm" onClick={handleCancel} disabled={actionLoading === 'cancel'} className="min-h-[44px]">
                <IconX className="mr-2 h-4 w-4" />
                {actionLoading === 'cancel' ? t('common:loading') : t('purchase_order.cancel_order')}
              </Button>
            )}
            {order.docstatus === 0 && (
              <Button variant="destructive" size="sm" onClick={handleDelete} disabled={actionLoading === 'delete'} className="min-h-[44px]">
                <IconTrash className="mr-2 h-4 w-4" />
                {actionLoading === 'delete' ? t('common:loading') : t('purchase_order.delete_order')}
              </Button>
            )}
          </div>
        </div>

        {/* Header de impresión — oculto en pantalla, visible al imprimir */}
        <div className="hidden print:block mb-6 pb-4 border-b-2 border-black">
          <div className="flex justify-between items-start">
            {/* Logo + nombre empresa */}
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo-real.png" alt="Logo empresa" className="h-14 w-auto object-contain" />
            </div>
            {/* Info del documento */}
            <div className="text-right">
              <h1 className="text-xl font-bold text-black uppercase tracking-wide">
                {t('purchase_order.detail_title')}
              </h1>
              <p className="text-base font-semibold text-black mt-1">{order.name}</p>
              <p className="text-sm text-gray-500 mt-1">
                {t('common:printed_on')}: {new Date().toLocaleDateString('es-CO', {
                  year: 'numeric', month: 'long', day: 'numeric'
                })}
              </p>
              <p className="text-sm font-medium text-black">
                {t('purchase_order.status')}: {order.status}
              </p>
            </div>
          </div>
        </div>

        {/* Error */}
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {/* ── Patrón 6.1b: Dos Cards lado a lado ── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 print:grid-cols-2 gap-4 print:gap-6">

          {/* Card izquierda — Info del documento */}
          <Card className="print-no-break">
            <CardHeader className="pb-3 print:pb-2">
              <CardTitle className="text-base">{t('purchase_order.information')}</CardTitle>
            </CardHeader>
            <Separator />
            <CardContent className="p-4 sm:p-5 lg:p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                  <p className="text-sm text-muted-foreground">{t('purchase_order.supplier')}</p>
                  <p className="font-semibold">{order.supplier_name}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{t('purchase_order.status')}</p>
                  <p className="font-semibold">{translateStatus(order.status)}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{t('purchase_order.currency')}</p>
                  <p className="font-semibold">{order.currency}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{t('purchase_order.date')}</p>
                  <p className="font-semibold">{order.transaction_date}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{t('purchase_order.delivery_date')}</p>
                  <p className="font-semibold">{order.schedule_date}</p>
                </div>
                {order.company && (
                  <div>
                    <p className="text-sm text-muted-foreground">{t('purchase_order.company')}</p>
                    <p className="font-semibold">{order.company}</p>
                  </div>
                )}
                {order.contact_email && (
                  <div>
                    <p className="text-sm text-muted-foreground">{t('purchase_order.contact_email')}</p>
                    <p className="font-semibold">{order.contact_email}</p>
                  </div>
                )}
                {order.incoterm && (
                  <div>
                    <p className="text-sm text-muted-foreground">{t('purchase_order.incoterm')}</p>
                    <p className="font-semibold">{order.incoterm}</p>
                  </div>
                )}
                {order.transporter && (
                  <div>
                    <p className="text-sm text-muted-foreground">{t('purchase_order.transporter')}</p>
                    <p className="font-semibold">{order.transporter}</p>
                  </div>
                )}
                {order.transporter_contact_no && (
                  <div>
                    <p className="text-sm text-muted-foreground">{t('purchase_order.transporter_phone')}</p>
                    <p className="font-semibold">{order.transporter_contact_no}</p>
                  </div>
                )}
                {order.shipping_address_name && (
                  <div>
                    <p className="text-sm text-muted-foreground">{t('purchase_order.shipping_address')}</p>
                    <p className="font-semibold">{order.shipping_address_name}</p>
                  </div>
                )}
                {order.billing_address_name && (
                  <div>
                    <p className="text-sm text-muted-foreground">{t('purchase_order.billing_address')}</p>
                    <p className="font-semibold">{order.billing_address_name}</p>
                  </div>
                )}
              </div>
              {order.terms && (
                <div>
                  <p className="text-sm text-muted-foreground mb-1">{t('purchase_order.terms')}</p>
                  <p className="text-sm bg-muted p-3 rounded">{order.terms}</p>
                </div>
              )}
              {order.remarks && (
                <div>
                  <p className="text-sm text-muted-foreground mb-1">{t('purchase_order.remarks')}</p>
                  <p className="text-sm bg-muted p-3 rounded">{order.remarks}</p>
                </div>
              )}
              {order.customer_notes && (
                <div>
                  <p className="text-sm text-muted-foreground mb-1">{t('purchase_order.customer_notes')}</p>
                  <p className="text-sm bg-muted p-3 rounded">{order.customer_notes}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Card derecha — Información financiera */}
          <Card className="print-no-break">
            <CardHeader className="pb-3 print:pb-2">
              <CardTitle className="text-base">{t('purchase_order.financial_info')}</CardTitle>
            </CardHeader>
            <Separator />
            <CardContent className="p-4 sm:p-5 lg:p-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">{t('purchase_order.grand_total')}</p>
                  <p className="font-semibold text-lg">{formatNumber(order.grand_total)}</p>
                </div>
                {order.net_total && (
                  <div>
                    <p className="text-sm text-muted-foreground">{t('purchase_order.net_total')}</p>
                    <p className="font-semibold">{formatNumber(order.net_total)}</p>
                  </div>
                )}
                {order.base_total && (
                  <div>
                    <p className="text-sm text-muted-foreground">{t('purchase_order.base_total')}</p>
                    <p className="font-semibold">{formatNumber(order.base_total)}</p>
                  </div>
                )}
                {order.base_grand_total && (
                  <div>
                    <p className="text-sm text-muted-foreground">{t('purchase_order.base_grand_total')}</p>
                    <p className="font-semibold">{formatNumber(order.base_grand_total)}</p>
                  </div>
                )}
                {order.total_taxes_and_charges !== undefined && order.total_taxes_and_charges > 0 && (
                  <div>
                    <p className="text-sm text-muted-foreground">{t('purchase_order.total_taxes_and_charges')}</p>
                    <p className="font-semibold">{formatNumber(order.total_taxes_and_charges)}</p>
                  </div>
                )}
                {order.discount_amount !== undefined && order.discount_amount > 0 && (
                  <div>
                    <p className="text-sm text-muted-foreground">{t('purchase_order.discount_amount')}</p>
                    <p className="font-semibold">{formatNumber(order.discount_amount)}</p>
                  </div>
                )}
                {order.advance_paid !== undefined && order.advance_paid > 0 && (
                  <div>
                    <p className="text-sm text-muted-foreground">{t('purchase_order.advance_paid')}</p>
                    <p className="font-semibold">{formatNumber(order.advance_paid)}</p>
                  </div>
                )}
                {order.rounded_total && order.rounded_total !== order.grand_total && (
                  <div>
                    <p className="text-sm text-muted-foreground">{t('purchase_order.rounded_total')}</p>
                    <p className="font-semibold">{formatNumber(order.rounded_total)}</p>
                  </div>
                )}
                {order.total_qty && (
                  <div>
                    <p className="text-sm text-muted-foreground">{t('purchase_order.total_qty')}</p>
                    <p className="font-semibold">{formatNumber(order.total_qty)}</p>
                  </div>
                )}
                {order.total_net_weight !== undefined && order.total_net_weight > 0 && (
                  <div>
                    <p className="text-sm text-muted-foreground">{t('purchase_order.total_net_weight')}</p>
                    <p className="font-semibold">{formatNumber(order.total_net_weight)}</p>
                  </div>
                )}
              </div>
              {order.in_words && (
                <div className="mt-4">
                  <p className="text-sm text-muted-foreground mb-1">{t('purchase_order.in_words')}</p>
                  <p className="text-sm bg-muted p-3 rounded">{order.in_words}</p>
                </div>
              )}
            </CardContent>
          </Card>

        </div>

        {/* Audit Information — oculta en impresión */}
        {(order.creation || order.modified || order.owner) && (
          <Card className="print:hidden">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">{t('purchase_order.audit_info')}</CardTitle>
              </CardHeader>
              <Separator />
              <CardContent className="p-4 sm:p-5 lg:p-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {order.creation && (
                    <div>
                      <p className="text-sm text-muted-foreground">{t('purchase_order.creation')}</p>
                      <p className="font-semibold">{new Date(order.creation).toLocaleString()}</p>
                    </div>
                  )}
                  {order.modified && (
                    <div>
                      <p className="text-sm text-muted-foreground">{t('purchase_order.modified')}</p>
                      <p className="font-semibold">{new Date(order.modified).toLocaleString()}</p>
                    </div>
                  )}
                  {order.owner && (
                    <div>
                      <p className="text-sm text-muted-foreground">{t('purchase_order.owner')}</p>
                      <p className="font-semibold">{order.owner}</p>
                    </div>
                  )}
                  {order.modified_by && (
                    <div>
                      <p className="text-sm text-muted-foreground">{t('purchase_order.modified_by')}</p>
                      <p className="font-semibold">{order.modified_by}</p>
                    </div>
                  )}
                </div>
            </CardContent>
          </Card>
        )}

        {/* Additional Information */}
        {(order.payment_terms_template || order.project || order.cost_center || order.per_received !== undefined || order.per_billed !== undefined || order.buying_price_list || order.language || order.apply_discount_on || order.additional_discount_percentage) && (
          <Card className="print-no-break">
              <CardHeader className="pb-3 print:pb-2">
                <CardTitle className="text-base">{t('purchase_order.additional_info')}</CardTitle>
              </CardHeader>
              <Separator />
              <CardContent className="p-4 sm:p-5 lg:p-6 print:p-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 print:grid-cols-4 gap-4 print:gap-3">
                  {order.payment_terms_template && (
                    <div>
                      <p className="text-sm text-muted-foreground">{t('purchase_order.payment_terms')}</p>
                      <p className="font-semibold">{order.payment_terms_template}</p>
                    </div>
                  )}
                  {order.buying_price_list && (
                    <div>
                      <p className="text-sm text-muted-foreground">{t('purchase_order.buying_price_list')}</p>
                      <p className="font-semibold">{order.buying_price_list}</p>
                    </div>
                  )}
                  {order.language && (
                    <div>
                      <p className="text-sm text-muted-foreground">{t('purchase_order.language')}</p>
                      <p className="font-semibold">{order.language}</p>
                    </div>
                  )}
                  {order.apply_discount_on && (
                    <div>
                      <p className="text-sm text-muted-foreground">{t('purchase_order.apply_discount_on')}</p>
                      <p className="font-semibold">{order.apply_discount_on}</p>
                    </div>
                  )}
                  {order.additional_discount_percentage && order.additional_discount_percentage > 0 && (
                    <div>
                      <p className="text-sm text-muted-foreground">{t('purchase_order.additional_discount_percentage')}</p>
                      <p className="font-semibold">{formatNumber(order.additional_discount_percentage)}%</p>
                    </div>
                  )}
                  {order.tax_category && (
                    <div>
                      <p className="text-sm text-muted-foreground">{t('purchase_order.tax_category')}</p>
                      <p className="font-semibold">{order.tax_category}</p>
                    </div>
                  )}
                  {order.naming_series && (
                    <div>
                      <p className="text-sm text-muted-foreground">{t('purchase_order.naming_series')}</p>
                      <p className="font-semibold">{order.naming_series}</p>
                    </div>
                  )}
                  {order.is_subcontracted === 1 && (
                    <div>
                      <p className="text-sm text-muted-foreground">{t('purchase_order.is_subcontracted')}</p>
                      <p className="font-semibold">Sí</p>
                    </div>
                  )}
                  {order.is_internal_supplier === 1 && (
                    <div>
                      <p className="text-sm text-muted-foreground">{t('purchase_order.is_internal_supplier')}</p>
                      <p className="font-semibold">Sí</p>
                    </div>
                  )}
                  {order.project && (
                    <div>
                      <p className="text-sm text-muted-foreground">{t('purchase_order.project')}</p>
                      <p className="font-semibold">{order.project}</p>
                    </div>
                  )}
                  {order.cost_center && (
                    <div>
                      <p className="text-sm text-muted-foreground">{t('purchase_order.cost_center')}</p>
                      <p className="font-semibold">{order.cost_center}</p>
                    </div>
                  )}
                  {order.per_received !== undefined && (
                    <div>
                      <p className="text-sm text-muted-foreground">{t('purchase_order.per_received')}</p>
                      <p className="font-semibold">{formatNumber(order.per_received)}%</p>
                    </div>
                  )}
                  {order.per_billed !== undefined && (
                    <div>
                      <p className="text-sm text-muted-foreground">{t('purchase_order.per_billed')}</p>
                      <p className="font-semibold">{formatNumber(order.per_billed)}%</p>
                    </div>
                  )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Payment Schedule */}
        {order.payment_schedule && order.payment_schedule.length > 0 && (
          <Card className="print-no-break">
            <CardHeader className="pb-3 print:pb-2">
              <CardTitle className="text-base">{t('purchase_order.payment_schedule')}</CardTitle>
            </CardHeader>
            <Separator />
            <CardContent className="p-4 sm:p-5 lg:p-6 print:p-4">
              <div className="space-y-3">
                {order.payment_schedule.map((schedule, index) => (
                  <div key={index} className="bg-muted p-4 print:p-3 rounded print:bg-white print:border print:border-gray-200">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 print:grid-cols-4 gap-4 print:gap-3">
                      <div>
                        <p className="text-sm text-muted-foreground">{t('purchase_order.due_date')}</p>
                        <p className="font-semibold">{schedule.due_date}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">{t('purchase_order.invoice_portion')}</p>
                        <p className="font-semibold">{formatNumber(schedule.invoice_portion)}%</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">{t('purchase_order.payment_amount')}</p>
                        <p className="font-semibold">{formatNumber(schedule.payment_amount)}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground">{t('purchase_order.outstanding')}</p>
                        <p className="font-semibold">{formatNumber(schedule.outstanding)}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        <div>
            <h3 className="font-semibold mb-4 print:text-black print:mb-2">{t('purchase_order.items')}</h3>
            <div className="space-y-3 print:space-y-2">
              {order.items.map((item, index) => (
                <Card key={index} className="border print-no-break print:shadow-none">
                  <CardContent className="p-4 print:p-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 print:grid-cols-4 gap-4 print:gap-3">
                      <div>
                        <p className="text-sm text-muted-foreground print:text-gray-600">{t('purchase_order.item_code')}</p>
                        <p className="font-semibold print:text-black">{item.item_code}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground print:text-gray-600">{t('purchase_order.item_name')}</p>
                        <p className="font-semibold print:text-black">{item.item_name}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground print:text-gray-600">{t('purchase_order.item_group')}</p>
                        <p className="font-semibold print:text-black">{item.item_group || '—'}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground print:text-gray-600">{t('purchase_order.qty')}</p>
                        <p className="font-semibold print:text-black">{formatNumber(item.qty)}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground print:text-gray-600">{t('purchase_order.rate')}</p>
                        <p className="font-semibold print:text-black">{formatNumber(item.rate)}</p>
                      </div>
                      <div>
                        <p className="text-sm text-muted-foreground print:text-gray-600">{t('purchase_order.amount')}</p>
                        <p className="font-semibold print:text-black">{formatNumber(item.amount)}</p>
                      </div>
                      <div className="col-span-1 sm:col-span-2 lg:col-span-4 print:col-span-4">
                        <p className="text-sm text-muted-foreground print:text-gray-600 mb-1">{t('purchase_order.description')}</p>
                        <p className="text-sm bg-muted p-3 rounded print:bg-white print:border print:border-gray-200">{item.description || '—'}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
        </div>

        {/* Acción crear recepción — oculta en impresión */}
        {order.docstatus === 1 && (
          <div className="print:hidden">
            <Link href={`/dashboard/compras/recepciones/nueva?from_po=${order.name}`}>
              <Button className="min-h-[44px]">
                <IconTruck className="mr-2 h-4 w-4" />
                {t('purchase_order.create_receipt')}
              </Button>
            </Link>
          </div>
        )}

      {/* Footer de impresión — solo visible al imprimir */}
      <div className="hidden print:block mt-8 pt-6 border-t border-black">
        <div className="grid grid-cols-3 gap-8 text-sm text-gray-600 text-center">
          <div>
            <div className="border-t border-gray-400 pt-2 mt-12">
              {t('common:print_signature_1')}
            </div>
          </div>
          <div>
            <div className="border-t border-gray-400 pt-2 mt-12">
              {t('common:print_signature_2')}
            </div>
          </div>
          <div>
            <div className="border-t border-gray-400 pt-2 mt-12">
              {t('common:print_signature_3')}
            </div>
          </div>
        </div>
      </div>

      </div>
    </PageContainer>
  );
}
