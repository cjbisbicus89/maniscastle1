'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { IconArrowLeft } from '@tabler/icons-react';
import Link from 'next/link';
import { Alert, AlertDescription } from '@/components/ui/alert';
import PageContainer from '@/components/layout/page-container';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import { PurchaseReceipt, PurchaseReceiptFormData, PurchaseReceiptItem } from '@/features/compras/types/purchase.types';
import RelatedSelect from '@/features/compras/components/RelatedSelect';
import {
  DEFAULT_WAREHOUSE_DIRECTO,
  DEFAULT_WAREHOUSE_PROCESO,
  DESTINO_TAG_DIRECTO,
  DESTINO_TAG_PROCESO,
} from '@/features/compras/utils/batch-destination';

function isDirectoReceiptItem(item: PurchaseReceiptItem): boolean {
  const wh = String(item.warehouse || '').toUpperCase();
  const desc = String(item.description || '').toUpperCase();
  const batch = String(item.batch_no || '').toUpperCase();
  return (
    desc.includes(DESTINO_TAG_DIRECTO) ||
    desc.includes('DIRECTO A INVENTARIO') ||
    wh.includes('PT PRINCIPAL') ||
    batch.startsWith('INV-')
  );
}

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
          received_qty: item.received_qty || item.qty || 0,
          rejected_qty: item.rejected_qty || 0,
          warehouse: item.warehouse,
          batch_no: item.batch_no || undefined,
          description: item.description || undefined,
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

  if (loading) return <div className="p-3 sm:p-4 lg:p-6">{t('common:loading')}</div>;

  if (error) return <div className="p-3 sm:p-4 lg:p-6"><Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert></div>;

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

                        {/* Checklist: ¿Pasa por transformación / máquina o directo a inventario? */}
                        {(() => {
                          const pasaPorMaquina = !isDirectoReceiptItem(item);
                          return (
                            <div
                              className={
                                pasaPorMaquina
                                  ? 'mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2'
                                  : 'mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2'
                              }
                            >
                              <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-900">
                                <input
                                  type="checkbox"
                                  checked={pasaPorMaquina}
                                  onChange={(e) => {
                                    const checked = e.target.checked;
                                    const updatedItems = [...formData.items];
                                    updatedItems[index] = {
                                      ...updatedItems[index],
                                      warehouse: checked
                                        ? DEFAULT_WAREHOUSE_PROCESO
                                        : DEFAULT_WAREHOUSE_DIRECTO,
                                      description: checked
                                        ? `${DESTINO_TAG_PROCESO} Materia prima para transformación / máquina (empaque y sellos)`
                                        : `${DESTINO_TAG_DIRECTO} Producto ya procesado — ingreso directo a inventario para venta`,
                                    };
                                    setFormData({ ...formData, items: updatedItems });
                                  }}
                                  className="h-4 w-4 rounded border-emerald-500 text-emerald-700 accent-emerald-700"
                                />
                                <span>Pasa por transformación / máquina (empaque y sellos)</span>
                              </label>
                              <Badge
                                variant="outline"
                                className={
                                  pasaPorMaquina
                                    ? 'border-emerald-300 bg-white text-[11px] font-semibold text-emerald-800'
                                    : 'border-blue-300 bg-white text-[11px] font-semibold text-blue-800'
                                }
                              >
                                {pasaPorMaquina
                                  ? '✓ Transformación / Máquina (Lote MP)'
                                  : 'Directo a Inventario / Reventa (Lote INV)'}
                              </Badge>
                            </div>
                          );
                        })()}

                        {/* Grid compacto: item_code | almacén | lote | qty */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                          <div className="space-y-2">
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
                            <RelatedSelect
                              label={t('purchase_receipt.batch_no')}
                              value={item.batch_no || ''}
                              onChange={(value) => updateItem(index, 'batch_no', value)}
                              entityType="batch"
                              filters={{ item_code: item.item_code }}
                              placeholder="Automático (MP/INV)"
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
