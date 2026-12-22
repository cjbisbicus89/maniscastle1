'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { IconArrowLeft } from '@tabler/icons-react';
import Link from 'next/link';
import { Alert, AlertDescription } from '@/components/ui/alert';
import PageContainer from '@/components/layout/page-container';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import { PurchaseReceipt, PurchaseReceiptFormData, PurchaseReceiptItem } from '@/features/compras/types/purchase.types';
import RelatedSelect from '@/features/compras/components/RelatedSelect';

export default function ActualizarRecepcionPage() {
  const params = useParams();
  const router = useRouter();
  const { t } = useTranslation(['purchases', 'common']);
  const [receipt, setReceipt] = useState<PurchaseReceipt | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [formData, setFormData] = useState<PurchaseReceiptFormData>({
    supplier: '',
    posting_date: '',
    currency: 'COP',
    items: []
  });

  const loadReceipt = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await purchaseManagementService.getPurchaseReceipt(params.id as string);
      if (response.success && response.data) {
        const data = response.data;

        // Validar docstatus - solo permitir editar Draft (docstatus=0)
        if (data.docstatus !== 0) {
          setError(t('purchase_receipt.error_not_draft'));
          setLoading(false);
          return;
        }

        setReceipt(data);
        setFormData({
          supplier: data.supplier,
          posting_date: data.posting_date,
          currency: data.currency,
          items: data.items
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('purchase_receipt.error_load'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReceipt();
  }, [params.id]);

  const updateItem = (index: number, field: keyof PurchaseReceiptItem, value: any) => {
    const updatedItems = [...formData.items];
    updatedItems[index] = { ...updatedItems[index], [field]: value };
    setFormData({ ...formData, items: updatedItems });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setError(null);

      // Según proceso1.md - enviar campos especificados
      // received_qty y rejected_qty son requeridos por tipo TypeScript
      const updateData = {
        supplier: formData.supplier,
        posting_date: formData.posting_date,
        items: formData.items.map(item => ({
          item_code: item.item_code,
          item_name: item.item_name,
          qty: item.qty,
          received_qty: item.received_qty || 0,
          rejected_qty: item.rejected_qty || 0,
          warehouse: item.warehouse
        }))
      };

      const response = await purchaseManagementService.updatePurchaseReceipt(params.id as string, updateData);
      if (response.success) {
        toast.success(t('common:saved_successfully'));
        router.push(`/dashboard/compras/recepciones/detalle/${params.id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('purchase_receipt.error_update'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="p-6">{t('common:loading')}</div>;

  if (error) return <div className="p-6"><Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert></div>;

  return (
    <PageContainer scrollable>
      <div className="max-w-6xl mx-auto space-y-4">

        {/* Cabecera ejecutiva blanca */}
        <div className="flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Link href={`/dashboard/compras/recepciones/detalle/${params.id}`}>
              <Button variant="outline" size="sm" className="h-9 gap-1.5 whitespace-nowrap">
                <IconArrowLeft className="h-4 w-4" /> {t('common:back')}
              </Button>
            </Link>
            <h1 className="text-base font-bold tracking-tight text-foreground sm:text-lg">
              {t('purchase_receipt.update_title')}: {String(params.id || '')}
            </h1>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Dos secciones lado a lado (Patrón 6.1b) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

            {/* Card izquierda — Información Principal */}
            <Card className="rounded-xl border border-emerald-950/10 bg-white shadow-xs">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">{t('purchase_receipt.information')}</CardTitle>
              </CardHeader>
              <Separator />
              <CardContent className="p-4 sm:p-5 lg:p-6 space-y-4">
                {/* Campo principal: proveedor (100% de su card) */}
                <div className="space-y-2">
                  <RelatedSelect
                    label={t('purchase_receipt.supplier')}
                    value={formData.supplier}
                    onChange={(value) => setFormData({ ...formData, supplier: value })}
                    entityType="supplier"
                    placeholder={t('purchase_receipt.select_supplier')}
                    required
                  />
                </div>
                {/* Fecha */}
                <div className="space-y-2">
                  <Label htmlFor="posting_date">{t('purchase_receipt.date')} <span className="text-destructive">*</span></Label>
                  <Input
                    id="posting_date"
                    type="date"
                    value={formData.posting_date}
                    onChange={(e) => setFormData({ ...formData, posting_date: e.target.value })}
                    required
                    className="min-h-[44px]"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Card derecha — Items */}
            <Card className="rounded-xl border border-emerald-950/10 bg-white shadow-xs">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">{t('purchase_receipt.items')}</CardTitle>
              </CardHeader>
              <Separator />
              <CardContent className="p-4 sm:p-5 lg:p-6 space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">{formData.items.length} {t('purchase_receipt.items')}</span>
                </div>

                {/* Items compactos */}
                <div className="space-y-3">
                  {formData.items.map((item, index) => (
                    <Card key={index} className="border">
                      <CardContent className="p-4">
                        <div className="flex justify-between items-center mb-3">
                          <span className="text-sm font-semibold text-muted-foreground">
                            {t('purchase_receipt.item')} {index + 1}
                          </span>
                        </div>

                        {/* Grid compacto: item_code (50%) | almacén (25%) | qty (25%) */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                          <div className="sm:col-span-2 lg:col-span-2 space-y-2">
                            <RelatedSelect
                              label={t('purchase_receipt.item_code')}
                              value={item.item_code}
                              onChange={(value) => updateItem(index, 'item_code', value)}
                              entityType="item"
                              placeholder="Buscar item..."
                              required
                              useCombobox={true}
                            />
                          </div>
                          <div className="space-y-2">
                            <RelatedSelect
                              label={t('purchase_receipt.warehouse')}
                              value={item.warehouse}
                              onChange={(value) => updateItem(index, 'warehouse', value)}
                              entityType="warehouse"
                              placeholder={t('purchase_receipt.select_warehouse')}
                              required
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>{t('purchase_receipt.qty')} <span className="text-destructive">*</span></Label>
                            <Input
                              type="number"
                              value={item.qty}
                              onChange={(e) => updateItem(index, 'qty', parseFloat(e.target.value))}
                              required
                              className="min-h-[44px]"
                            />
                          </div>
                        </div>

                        {/* Item name (ancho completo) */}
                        <div className="mt-3 space-y-2">
                          <Label>{t('purchase_receipt.item_name')}</Label>
                          <Input
                            value={item.item_name}
                            onChange={(e) => updateItem(index, 'item_name', e.target.value)}
                            required
                            className="min-h-[44px]"
                          />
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
            <Link href={`/dashboard/compras/recepciones/detalle/${params.id}`}>
              <Button type="button" variant="outline" className="min-h-[44px]">
                {t('common:cancel')}
              </Button>
            </Link>
            <Button type="submit" disabled={submitting} className="min-h-[44px]">
              {submitting ? t('common:loading') : t('purchase_receipt.update_title')}
            </Button>
          </div>

        </form>

      </div>
    </PageContainer>
  );
}
