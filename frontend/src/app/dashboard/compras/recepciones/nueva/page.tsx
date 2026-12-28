'use client';

import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NumberInput } from '@/components/ui/number-input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  IconArrowLeft,
  IconBook,
  IconCalendar,
  IconCheck,
  IconChevronDown,
  IconChevronUp,
  IconClock,
  IconCoin,
  IconFileText,
  IconLink,
  IconPlus,
  IconTrash,
} from '@tabler/icons-react';
import PageContainer from '@/components/layout/page-container';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import { PurchaseReceiptFormData, PurchaseReceiptItem } from '@/features/compras/types/purchase.types';
import RelatedSelect from '@/features/compras/components/RelatedSelect';
import { QrProductLabel } from '@/features/inventario/components/QrProductLabel';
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

export default function NuevaRecepcionPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useTranslation(['purchases', 'common']);
  const [loading, setLoading] = useState(false);
  const [loadingContext, setLoadingContext] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showReceiptDetails, setShowReceiptDetails] = useState<boolean>(true);
  const fromPO = searchParams.get('from_po');

  const [formData, setFormData] = useState<PurchaseReceiptFormData>({
    supplier: '',
    posting_date: new Date().toISOString().split('T')[0],
    posting_time: new Date().toTimeString().split(' ')[0].substring(0, 5),
    currency: 'COP',
    items: [
      {
        item_code: '',
        item_name: '',
        qty: 1,
        warehouse: DEFAULT_WAREHOUSE_PROCESO,
        received_qty: undefined,
        rejected_qty: undefined,
        rate: undefined,
        amount: undefined,
        description: `${DESTINO_TAG_PROCESO} Materia prima para transformación / máquina (empaque y sellos)`,
      },
    ],
  });

  // Pre-llenar desde PO si viene el parámetro
  useEffect(() => {
    if (!fromPO) return;
    setLoadingContext(true);
    purchaseManagementService
      .preparePurchaseReceiptFromOrder(fromPO)
      .then((res) => {
        if (res.success && res.data) {
          setFormData((prev) => ({ ...prev, ...res.data }));
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoadingContext(false));
  }, [fromPO]);

  const itemCardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const [highlightedItemIndex, setHighlightedItemIndex] = useState<number | null>(null);

  const addItem = () => {
    const newIndex = formData.items.length;
    setFormData((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          item_code: '',
          item_name: '',
          qty: 1,
          warehouse: DEFAULT_WAREHOUSE_PROCESO,
          received_qty: 1,
          rejected_qty: 0,
          rate: 0,
          amount: 0,
          description: `${DESTINO_TAG_PROCESO} Materia prima para transformación / máquina (empaque y sellos)`,
        },
      ],
    }));

    setHighlightedItemIndex(newIndex);
    setTimeout(() => {
      const targetEl = itemCardRefs.current[newIndex];
      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const focusable = targetEl.querySelector<HTMLElement>(
          'button[role="combobox"], input:not([type="hidden"]), button',
        );
        focusable?.focus();
      }
    }, 80);
    setTimeout(() => {
      setHighlightedItemIndex((cur) => (cur === newIndex ? null : cur));
    }, 2000);
  };

  const removeItem = (index: number) => {
    setFormData({
      ...formData,
      items: formData.items.filter((_, i) => i !== index),
    });
  };

  const updateItem = (index: number, field: keyof PurchaseReceiptItem, value: any) => {
    const updatedItems = [...formData.items];
    updatedItems[index] = { ...updatedItems[index], [field]: value };
    if (field === 'qty' || field === 'rate') {
      updatedItems[index].amount =
        (Number(updatedItems[index].qty) || 0) * (Number(updatedItems[index].rate) || 0);
    }
    setFormData({ ...formData, items: updatedItems });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      setError(null);

      const dataToSubmit = {
        ...formData,
        docstatus: 0,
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

  const totalAmount = formData.items.reduce(
    (sum, item) => sum + (Number(item.qty) || 0) * (Number(item.rate) || 0),
    0,
  );

  const formattedTotal = (() => {
    try {
      return new Intl.NumberFormat('es-CO', {
        style: 'currency',
        currency: formData.currency || 'COP',
        maximumFractionDigits: 0,
      }).format(totalAmount);
    } catch {
      return `${formData.currency || 'COP'} ${totalAmount.toLocaleString('es-CO')}`;
    }
  })();

  return (
    <PageContainer scrollable>
      <div className="w-full space-y-4">
        {/* Barra superior ejecutiva unificada */}
        <div className="flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <Link href="/dashboard/compras/recepciones/listado">
              <Button variant="outline" size="sm" className="h-9 gap-1.5">
                <IconArrowLeft className="h-4 w-4" /> {t('common:back')}
              </Button>
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-foreground">
                  {t('purchase_receipt.new_title')}
                </h1>
                <Badge
                  variant="outline"
                  className="border-emerald-300 bg-emerald-50 text-[11px] font-medium text-emerald-800"
                >
                  Borrador
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Registra el ingreso físico de materia prima a bodega con etiquetas de código de barras por lote.
              </p>
            </div>
          </div>

          {!error && (
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-2.5 rounded-lg border border-emerald-200/80 bg-emerald-50/40 px-3 py-1.5 text-xs">
                <span className="text-muted-foreground">
                  Ítems: <strong className="text-foreground">{formData.items.length}</strong>
                </span>
                <span className="text-muted-foreground/50">·</span>
                <span className="text-muted-foreground">
                  Total:{' '}
                  <strong className="text-sm font-bold text-emerald-900">{formattedTotal}</strong>
                </span>
              </div>
              <Link href="/dashboard/compras/recepciones/listado">
                <Button type="button" variant="outline" size="sm" className="h-9">
                  {t('common:cancel')}
                </Button>
              </Link>
              <Button
                type="submit"
                form="new-purchase-receipt-form"
                size="sm"
                disabled={loading}
                className="h-9 gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800"
              >
                <IconCheck className="h-4 w-4" />
                {loading ? t('common:loading') : t('purchase_receipt.create')}
              </Button>
            </div>
          )}
        </div>

        {/* Caso de Error Crítico (Ej: Orden ya recibida) */}
        {error && fromPO && (
          <Card className="border-destructive/50 bg-destructive/5">
            <CardContent className="space-y-4 pt-6 text-center">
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
            {fromPO && !loadingContext && (
              <Alert className="border-emerald-200 bg-emerald-50/60">
                <IconLink className="h-4 w-4 text-emerald-700" />
                <AlertDescription className="text-xs text-emerald-950">
                  Pre-llenado desde Orden de Compra <strong>{fromPO}</strong>. Los ítems reflejan la
                  cantidad pendiente por recibir.
                </AlertDescription>
              </Alert>
            )}

            <form id="new-purchase-receipt-form" onSubmit={handleSubmit} className="space-y-4">
              {/* Bloque único compacto y colapsable: Información General de la Recepción */}
              <Card className="relative z-20 rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card">
                <CardHeader className="flex flex-row items-center justify-between px-4 py-2.5">
                  <CardTitle className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <IconFileText className="h-4 w-4 text-emerald-700" />
                    Información General de la Recepción
                  </CardTitle>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
                    onClick={() => setShowReceiptDetails((v) => !v)}
                  >
                    {showReceiptDetails ? (
                      <>
                        <IconChevronUp className="h-3.5 w-3.5" />
                        Ocultar detalles
                      </>
                    ) : (
                      <>
                        <IconChevronDown className="h-3.5 w-3.5" />
                        Mostrar detalles
                      </>
                    )}
                  </Button>
                </CardHeader>
                {showReceiptDetails && (
                  <>
                    <Separator />
                    <CardContent className="overflow-visible p-3.5 sm:p-4">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <div className="space-y-1">
                          <RelatedSelect
                            label={t('purchase_receipt.supplier')}
                            value={formData.supplier}
                            onChange={(value) => setFormData({ ...formData, supplier: value })}
                            entityType="supplier"
                            placeholder={t('purchase_receipt.select_supplier')}
                            required
                            className="h-9 w-full bg-white text-xs dark:bg-white"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor="posting_date" className="text-[11px] font-medium">
                            {t('purchase_receipt.date')} <span className="text-destructive">*</span>
                          </Label>
                          <div className="relative">
                            <IconCalendar className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                            <Input
                              id="posting_date"
                              type="date"
                              value={formData.posting_date}
                              onChange={(e) => setFormData({ ...formData, posting_date: e.target.value })}
                              required
                              className="h-9 bg-white pl-8 text-xs dark:bg-white"
                            />
                          </div>
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor="posting_time" className="text-[11px] font-medium">
                            {t('purchase_receipt.time')}
                          </Label>
                          <div className="relative">
                            <IconClock className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                            <Input
                              id="posting_time"
                              type="time"
                              value={formData.posting_time}
                              onChange={(e) => setFormData({ ...formData, posting_time: e.target.value })}
                              className="h-9 bg-white pl-8 text-xs dark:bg-white"
                            />
                          </div>
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor="currency" className="text-[11px] font-medium">
                            {t('purchase_receipt.currency')}
                          </Label>
                          <div className="relative">
                            <IconCoin className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                            <Input
                              id="currency"
                              value={formData.currency}
                              onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                              className="h-9 bg-white pl-8 text-xs dark:bg-white"
                            />
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </>
                )}
              </Card>

              {/* Ítems de la Recepción — ancho completo inmediato */}
              <Card className="relative z-10 rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card">
                <CardHeader className="px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle className="text-base font-bold">Ítems de la Recepción</CardTitle>
                      <p className="text-xs text-muted-foreground">
                        Verifica cantidades recibidas, asigna lote y genera tu etiqueta de código de barras.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href="/dashboard/inventario/productos" target="_blank">
                        <Button type="button" variant="outline" size="sm" className="h-9 gap-1.5 text-xs">
                          <IconBook className="h-3.5 w-3.5" />
                          Catálogo de Productos
                        </Button>
                      </Link>
                      <Button
                        type="button"
                        onClick={addItem}
                        size="sm"
                        className="h-9 bg-emerald-700 text-white hover:bg-emerald-800"
                      >
                        <IconPlus className="mr-1.5 h-4 w-4" /> {t('purchase_receipt.add_item')}
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <Separator />
                <CardContent className="space-y-3 overflow-visible p-3.5 sm:p-4">
                  {formData.items.map((item, index) => (
                    <div
                      key={index}
                      ref={(el) => {
                        itemCardRefs.current[index] = el;
                      }}
                    >
                      <div
                        className={`rounded-xl border bg-white p-3.5 transition-all dark:bg-card ${
                          highlightedItemIndex === index
                            ? 'border-emerald-500 ring-2 ring-emerald-500/40'
                            : 'border-border/80'
                        }`}
                      >
                        <div className="mb-2.5 flex items-center justify-between border-b pb-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-foreground">
                              {t('purchase_receipt.item')} {index + 1}
                            </span>
                            <Badge variant="secondary" className="h-5 px-1.5 font-mono text-[10px]">
                              #{index + 1}
                            </Badge>
                          </div>
                          <Button
                            type="button"
                            onClick={() => removeItem(index)}
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-destructive hover:bg-destructive/10"
                            title="Quitar ítem"
                          >
                            <IconTrash className="h-3.5 w-3.5" />
                          </Button>
                        </div>

                        <input type="hidden" name={`items[${index}].purchase_order`} value={item.purchase_order || ''} />
                        <input type="hidden" name={`items[${index}].purchase_order_item`} value={item.purchase_order_item || ''} />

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
                                    setFormData((prev) => {
                                      const nextItems = [...prev.items];
                                      nextItems[index] = {
                                        ...nextItems[index],
                                        warehouse: checked
                                          ? DEFAULT_WAREHOUSE_PROCESO
                                          : DEFAULT_WAREHOUSE_DIRECTO,
                                        description: checked
                                          ? `${DESTINO_TAG_PROCESO} Materia prima para transformación / máquina (empaque y sellos)`
                                          : `${DESTINO_TAG_DIRECTO} Producto ya procesado — ingreso directo a inventario para venta`,
                                      };
                                      return { ...prev, items: nextItems };
                                    });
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

                        {/* Fila 1: Código | Nombre | Almacén | Lote */}
                        <div className="mb-2.5 grid grid-cols-1 gap-2.5 md:grid-cols-12">
                          <div className="space-y-1 md:col-span-3">
                            <RelatedSelect
                              label={t('purchase_receipt.item_code')}
                              value={item.item_code}
                              onChange={(value) => updateItem(index, 'item_code', value)}
                              entityType="item"
                              placeholder="Buscar ítem..."
                              required
                              useCombobox={true}
                              className="h-9 w-full bg-white text-xs dark:bg-white"
                            />
                          </div>
                          <div className="space-y-1 md:col-span-3">
                            <Label htmlFor={`item_name-${index}`} className="text-[11px] font-medium">
                              {t('purchase_receipt.item_name')}
                            </Label>
                            <Input
                              id={`item_name-${index}`}
                              value={item.item_name}
                              onChange={(e) => updateItem(index, 'item_name', e.target.value)}
                              required
                              className="h-9 bg-white text-xs dark:bg-white"
                            />
                          </div>
                          <div className="space-y-1 md:col-span-3">
                            <RelatedSelect
                              label={t('purchase_receipt.warehouse')}
                              value={item.warehouse}
                              onChange={(value) => updateItem(index, 'warehouse', value)}
                              entityType="warehouse"
                              placeholder={t('purchase_receipt.select_warehouse')}
                              required
                              className="h-9 w-full bg-white text-xs dark:bg-white"
                            />
                          </div>
                          <div className="space-y-1 md:col-span-3">
                            <RelatedSelect
                              label={t('purchase_receipt.batch_no')}
                              value={item.batch_no || ''}
                              onChange={(value) => updateItem(index, 'batch_no', value)}
                              entityType="batch"
                              filters={{ item_code: item.item_code }}
                              placeholder="Automático (MP/INV) si vacío"
                              className="h-9 w-full bg-white text-xs dark:bg-white"
                            />
                          </div>
                        </div>

                        {/* Fila 2: Cantidad | Recibida | Rechazada | Tarifa | Monto | Descripción */}
                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-12">
                          <div className="space-y-1 lg:col-span-2">
                            <Label htmlFor={`qty-${index}`} className="text-[11px] font-medium">
                              {t('purchase_receipt.qty')} <span className="text-destructive">*</span>
                            </Label>
                            <NumberInput
                              id={`qty-${index}`}
                              value={item.qty}
                              onChange={(value) => updateItem(index, 'qty', value)}
                              decimals={0}
                              required
                              className="h-9 text-xs"
                            />
                          </div>
                          <div className="space-y-1 lg:col-span-2">
                            <Label htmlFor={`received_qty-${index}`} className="text-[11px] font-medium">
                              {t('purchase_receipt.received_qty')}
                            </Label>
                            <NumberInput
                              id={`received_qty-${index}`}
                              value={item.received_qty ?? 0}
                              onChange={(value) => updateItem(index, 'received_qty', value ?? 0)}
                              decimals={0}
                              className="h-9 text-xs"
                            />
                          </div>
                          <div className="space-y-1 lg:col-span-2">
                            <Label htmlFor={`rejected_qty-${index}`} className="text-[11px] font-medium">
                              {t('purchase_receipt.rejected_qty')}
                            </Label>
                            <NumberInput
                              id={`rejected_qty-${index}`}
                              value={item.rejected_qty ?? 0}
                              onChange={(value) => updateItem(index, 'rejected_qty', value ?? 0)}
                              decimals={0}
                              className="h-9 text-xs"
                            />
                          </div>
                          <div className="space-y-1 lg:col-span-2">
                            <Label htmlFor={`rate-${index}`} className="text-[11px] font-medium">
                              {t('purchase_receipt.rate')}
                            </Label>
                            <NumberInput
                              id={`rate-${index}`}
                              value={item.rate ?? 0}
                              onChange={(value) => updateItem(index, 'rate', value ?? 0)}
                              decimals={2}
                              className="h-9 text-xs"
                            />
                          </div>
                          <div className="space-y-1 lg:col-span-2">
                            <Label htmlFor={`amount-${index}`} className="text-[11px] font-medium">
                              {t('purchase_receipt.amount')}
                            </Label>
                            <NumberInput
                              id={`amount-${index}`}
                              value={item.amount ?? 0}
                              onChange={(value) => updateItem(index, 'amount', value ?? 0)}
                              decimals={2}
                              className="h-9 bg-muted/40 text-xs font-semibold"
                            />
                          </div>
                          <div className="space-y-1 lg:col-span-2">
                            <Label htmlFor={`description-${index}`} className="text-[11px] font-medium">
                              {t('purchase_receipt.description')}
                            </Label>
                            <Input
                              id={`description-${index}`}
                              value={item.description || ''}
                              onChange={(e) => updateItem(index, 'description', e.target.value)}
                              placeholder="Nota del ítem..."
                              className="h-9 bg-white text-xs dark:bg-white"
                            />
                          </div>
                        </div>

                        {/* Código QR Personalizado (Láser / Térmica) + Consulta de Stock y Suma/Resta por Lote */}
                        {item.item_code && (
                          <QrProductLabel
                            itemCode={item.item_code}
                            itemName={item.item_name}
                            batchNo={item.batch_no}
                            warehouse={item.warehouse}
                            defaultClient={formData.supplier}
                            quantity={item.qty}
                          />
                        )}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              {/* Barra inferior de resumen y acciones */}
              <div className="flex flex-col items-stretch justify-between gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card sm:flex-row sm:items-center">
                <div className="flex items-center gap-3 text-sm">
                  <span className="text-muted-foreground">
                    Total ítems: <strong className="text-foreground">{formData.items.length}</strong>
                  </span>
                  <span className="text-muted-foreground/50">·</span>
                  <span className="text-muted-foreground">
                    Total:{' '}
                    <strong className="text-base font-bold text-emerald-900">{formattedTotal}</strong>
                  </span>
                </div>
                <div className="flex justify-end gap-2.5">
                  <Link href="/dashboard/compras/recepciones/listado">
                    <Button type="button" variant="outline" className="h-9">
                      {t('common:cancel')}
                    </Button>
                  </Link>
                  <Button
                    type="submit"
                    disabled={loading}
                    className="h-9 bg-emerald-700 text-white hover:bg-emerald-800"
                  >
                    <IconCheck className="mr-1.5 h-4 w-4" />
                    {loading ? t('common:loading') : t('purchase_receipt.create')}
                  </Button>
                </div>
              </div>
            </form>
          </>
        )}
      </div>
    </PageContainer>
  );
}
