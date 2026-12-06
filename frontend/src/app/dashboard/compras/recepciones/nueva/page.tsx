'use client';

import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NumberInput } from '@/components/ui/number-input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { IconArrowLeft, IconPlus, IconTrash, IconLink } from '@tabler/icons-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Alert, AlertDescription } from '@/components/ui/alert';
import PageContainer from '@/components/layout/page-container';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import { PurchaseReceiptFormData, PurchaseReceiptItem } from '@/features/compras/types/purchase.types';
import RelatedSelect from '@/features/compras/components/RelatedSelect';
import dynamic from 'next/dynamic';
import Image from 'next/image';

const Barcode = dynamic(() => import('react-barcode'), { ssr: false });

export default function NuevaRecepcionPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useTranslation(['purchases', 'common']);
  const [loading, setLoading] = useState(false);
  const [loadingContext, setLoadingContext] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fromPO = searchParams.get('from_po');
  
  const [formData, setFormData] = useState<PurchaseReceiptFormData>({
    supplier: '',
    posting_date: new Date().toISOString().split('T')[0],
    posting_time: new Date().toTimeString().split(' ')[0].substring(0, 5),
    currency: 'COP',
    items: [{ item_code: '', item_name: '', qty: 1, warehouse: '', received_qty: undefined, rejected_qty: undefined, rate: undefined, amount: undefined, description: undefined }]
  });

  // Pre-llenar desde PO si viene el parámetro
  useEffect(() => {
    if (!fromPO) return;
    setLoadingContext(true);
    purchaseManagementService.preparePurchaseReceiptFromOrder(fromPO)
      .then(res => {
        if (res.success && res.data) {
          setFormData(prev => ({ ...prev, ...res.data }));
        }
      })
      .catch(err => setError(err.message))
      .finally(() => setLoadingContext(false));
  }, [fromPO]);

  const addItem = () => {
    setFormData({
      ...formData,
      items: [...formData.items, { item_code: '', item_name: '', qty: 1, warehouse: '', received_qty: 1, rejected_qty: 0, rate: 0, amount: 0, description: '' }]
    });
  };

  const removeItem = (index: number) => {
    setFormData({
      ...formData,
      items: formData.items.filter((_, i) => i !== index)
    });
  };

  const updateItem = (index: number, field: keyof PurchaseReceiptItem, value: any) => {
    const updatedItems = [...formData.items];
    updatedItems[index] = { ...updatedItems[index], [field]: value };
    setFormData({ ...formData, items: updatedItems });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError(null);

      // Asegurar que se guarda como Borrador (docstatus: 0)
      const dataToSubmit = {
        ...formData,
        docstatus: 0
      };

      const response = await purchaseManagementService.createPurchaseReceipt(dataToSubmit);
      if (response.success) {
        toast.success(t('purchase_receipt.draft_saved_success'));
        router.push('/dashboard/compras/recepciones/listado');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('purchase_receipt.error_create'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageContainer scrollable>
      <div className="max-w-6xl mx-auto space-y-4">

        {/* Navegación */}
        <div className="flex items-center gap-2">
          <Link href="/dashboard/compras/recepciones/listado">
            <Button variant="ghost" size="sm" className="min-h-[44px]">
              <IconArrowLeft className="mr-2 h-4 w-4" /> {t('common:back')}
            </Button>
          </Link>
        </div>

        {/* Caso de Error Crítico (Ej: Orden ya recibida) */}
        {error && fromPO && (
          <Card className="border-destructive/50 bg-destructive/5">
            <CardContent className="pt-6 text-center space-y-4">
              <div className="flex justify-center">
                <IconTrash className="h-12 w-12 text-destructive opacity-50" />
              </div>
              <div className="space-y-2">
                <h3 className="text-lg font-bold text-destructive">No se puede crear la recepción</h3>
                <p className="text-muted-foreground">{error}</p>
              </div>
              <Link href="/dashboard/compras/ordenes/listado">
                <Button variant="outline" className="mt-4">
                  Volver a Órdenes de Compra
                </Button>
              </Link>
            </CardContent>
          </Card>
        )}

        {!error && (
          <>
            {/* Alert de contexto si viene de PO */}
            {fromPO && !loadingContext && (
              <Alert className="bg-primary/5 border-primary/20">
                <IconLink className="h-4 w-4 text-primary" />
                <AlertDescription>
                  Pre-llenado desde Orden de Compra <strong>{fromPO}</strong>. Los ítems reflejan la cantidad pendiente por recibir.
                </AlertDescription>
              </Alert>
            )}

            <form onSubmit={handleSubmit} className="space-y-8">
              {/* ... resto del formulario ... */}

          {/* Dos secciones lado a lado (Patrón 6.1b) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

            {/* Card izquierda — Información Principal */}
            <Card className="relative z-10">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">{t('purchase_receipt.information')}</CardTitle>
              </CardHeader>
              <Separator />
              <CardContent className="p-4 sm:p-5 lg:p-6 space-y-6 overflow-visible">
                {/* Campo principal: proveedor (100% de su card) */}
                <div className="space-y-2">
                  <RelatedSelect
                    label={t('purchase_receipt.supplier')}
                    value={formData.supplier}
                    onChange={(value) => setFormData({ ...formData, supplier: value })}
                    entityType="supplier"
                    placeholder={t('purchase_receipt.select_supplier')}
                    required
                    className="w-full min-h-[44px]"
                  />
                </div>
                {/* Fecha y Hora */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
                  <div className="space-y-2">
                    <Label htmlFor="posting_time">{t('purchase_receipt.time')}</Label>
                    <Input
                      id="posting_time"
                      type="time"
                      value={formData.posting_time}
                      onChange={(e) => setFormData({ ...formData, posting_time: e.target.value })}
                      className="min-h-[44px]"
                    />
                  </div>
                </div>
                {/* Moneda */}
                <div className="space-y-2">
                  <Label htmlFor="currency">{t('purchase_receipt.currency')}</Label>
                  <Input
                    id="currency"
                    value={formData.currency}
                    onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                    className="min-h-[44px]"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Card derecha — Items */}
            <Card className="relative z-10">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">{t('purchase_receipt.items')}</CardTitle>
              </CardHeader>
              <Separator />
              <CardContent className="p-4 sm:p-5 lg:p-6 space-y-6 overflow-visible">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">{formData.items.length} {t('purchase_receipt.items')}</span>
                  <Button type="button" onClick={addItem} size="sm" className="min-h-[44px]">
                    <IconPlus className="mr-2 h-4 w-4" /> {t('purchase_receipt.add_item')}
                  </Button>
                </div>

                {/* Items compactos */}
                <div className="space-y-4">
                  {formData.items.map((item, index) => (
                    <Card key={index} className="border">
                      <CardContent className="p-4 sm:p-5 overflow-visible">
                        <div className="flex justify-between items-center mb-3">
                          <span className="text-sm font-semibold text-muted-foreground">
                            {t('purchase_receipt.item')} {index + 1}
                          </span>
                          <Button type="button" onClick={() => removeItem(index)} variant="ghost" size="sm" className="min-h-[44px] text-destructive hover:text-destructive">
                            <IconTrash className="h-4 w-4" />
                          </Button>
                        </div>

                        {/* Campos ocultos de vinculación con Purchase Order */}
                        <input type="hidden" name={`items[${index}].purchase_order`} value={item.purchase_order || ''} />
                        <input type="hidden" name={`items[${index}].purchase_order_item`} value={item.purchase_order_item || ''} />

                        {/* Fila 1: item_code (50%) | warehouse (25%) | qty (25%) */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
                          <div className="sm:col-span-2 lg:col-span-2 space-y-2">
                            <RelatedSelect
                              label={t('purchase_receipt.item_code')}
                              value={item.item_code}
                              onChange={(value) => updateItem(index, 'item_code', value)}
                              entityType="item"
                              placeholder="Buscar item..."
                              required
                              useCombobox={true}
                              className="w-full min-h-[44px]"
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
                              className="w-full min-h-[44px]"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor={`qty-${index}`}>{t('purchase_receipt.qty')} <span className="text-destructive">*</span></Label>
                            <NumberInput
                              id={`qty-${index}`}
                              value={item.qty}
                              onChange={(value) => updateItem(index, 'qty', value)}
                              decimals={0}
                              required
                              className="min-h-[44px]"
                            />
                          </div>
                        </div>

                        {/* Fila 2: received_qty | rejected_qty | batch_no */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
                          <div className="space-y-2">
                            <Label htmlFor={`received_qty-${index}`}>{t('purchase_receipt.received_qty')}</Label>
                            <NumberInput
                              id={`received_qty-${index}`}
                              value={item.received_qty ?? 0}
                              onChange={(value) => updateItem(index, 'received_qty', value ?? 0)}
                              decimals={0}
                              className="min-h-[44px]"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor={`rejected_qty-${index}`}>{t('purchase_receipt.rejected_qty')}</Label>
                            <NumberInput
                              id={`rejected_qty-${index}`}
                              value={item.rejected_qty ?? 0}
                              onChange={(value) => updateItem(index, 'rejected_qty', value ?? 0)}
                              decimals={0}
                              className="min-h-[44px]"
                            />
                          </div>
                          <div className="sm:col-span-2 lg:col-span-2 space-y-2">
                            <RelatedSelect
                              label={t('purchase_receipt.batch_no')}
                              value={item.batch_no || ''}
                              onChange={(value) => updateItem(index, 'batch_no', value)}
                              entityType="batch"
                              filters={{ item_code: item.item_code }}
                              placeholder="Seleccionar o crear lote..."
                              className="w-full min-h-[44px]"
                            />
                          </div>
                        </div>

                        {/* Fila 3: rate | amount */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
                          <div className="space-y-2">
                            <Label htmlFor={`rate-${index}`}>{t('purchase_receipt.rate')}</Label>
                            <NumberInput
                              id={`rate-${index}`}
                              value={item.rate ?? 0}
                              onChange={(value) => updateItem(index, 'rate', value ?? 0)}
                              decimals={2}
                              className="min-h-[44px]"
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor={`amount-${index}`}>{t('purchase_receipt.amount')}</Label>
                            <NumberInput
                              id={`amount-${index}`}
                              value={item.amount ?? 0}
                              onChange={(value) => updateItem(index, 'amount', value ?? 0)}
                              decimals={2}
                              className="min-h-[44px]"
                            />
                          </div>
                        </div>

                        {/* Item name (ancho completo) */}
                        <div className="space-y-2">
                          <Label htmlFor={`item_name-${index}`}>{t('purchase_receipt.item_name')}</Label>
                          <Input
                            id={`item_name-${index}`}
                            value={item.item_name}
                            onChange={(e) => updateItem(index, 'item_name', e.target.value)}
                            required
                            className="min-h-[44px]"
                          />
                        </div>

                        {/* Descripción (ancho completo) */}
                        <div className="space-y-2">
                          <Label htmlFor={`description-${index}`}>{t('purchase_receipt.description')}</Label>
                          <Input
                            id={`description-${index}`}
                            value={item.description}
                            onChange={(e) => updateItem(index, 'description', e.target.value)}
                            className="min-h-[44px]"
                          />
                        </div>

                        {/* Código de Barras — visible cuando hay item_code */}
                        {item.item_code && (
                          <div className="mt-4 p-3 rounded-md border border-dashed border-amber-300 bg-amber-50/50 dark:bg-amber-950/20 dark:border-amber-700 flex flex-col items-center gap-2">
                            <div className="flex items-center gap-3 mb-1">
                              <Image 
                                src="/logo-real.png" 
                                alt="Logo" 
                                width={40} 
                                height={40} 
                                className="object-contain"
                              />
                              <div className="flex flex-col">
                                <p className="text-[12px] text-amber-900 font-black uppercase tracking-widest leading-none">Mani's Castle</p>
                                <p className="text-[10px] text-amber-800 font-medium italic">Crocantes a tu paladar</p>
                              </div>
                            </div>
                            <Barcode
                              value={item.item_code}
                              format="CODE128"
                              width={1.4}
                              height={48}
                              fontSize={11}
                              margin={4}
                              background="transparent"
                              lineColor="#3B2313"
                            />
                            {item.batch_no && (
                              <p className="text-xs text-muted-foreground">Lote: <span className="font-semibold text-amber-700">{item.batch_no}</span></p>
                            )}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </CardContent>
            </Card>

          </div>

          {/* Botones SIEMPRE al final, fuera de las cards */}
          <div className="flex justify-end gap-4">
            <Link href="/dashboard/compras/recepciones/listado">
              <Button type="button" variant="outline" className="min-h-[44px]">
                {t('common:cancel')}
              </Button>
            </Link>
            <Button type="submit" disabled={loading} className="min-h-[44px]">
              {loading ? t('common:loading') : t('purchase_receipt.create')}
            </Button>
          </div>
        </form>
      </>
    )}
  </div>
</PageContainer>
  );
}

