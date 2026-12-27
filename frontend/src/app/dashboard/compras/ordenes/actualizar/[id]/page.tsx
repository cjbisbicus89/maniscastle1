'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { NumberInput } from '@/components/ui/number-input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { IconArrowLeft, IconCheck, IconPlus, IconTrash } from '@tabler/icons-react';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import PageContainer from '@/components/layout/page-container';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import { PurchaseOrder, PurchaseOrderFormData, PurchaseOrderItem } from '@/features/compras/types/purchase.types';
import RelatedSelect from '@/features/compras/components/RelatedSelect';
import UOMSelect from '@/components/produccion/uom-select';

export default function ActualizarOrdenPage() {
  const params = useParams();
  const router = useRouter();
  const { t } = useTranslation(['purchases', 'common']);
  const [order, setOrder] = useState<PurchaseOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [incoterms, setIncoterms] = useState<{ code: string; label: string }[]>([]);
  
  const [formData, setFormData] = useState<PurchaseOrderFormData>({
    supplier: '',
    transaction_date: '',
    schedule_date: '',
    currency: 'COP',
    company: '',
    terms: '',
    contact_email: '',
    incoterm: '',
    remarks: '',
    customer_notes: '',
    shipping_address_name: '',
    billing_address_name: '',
    transporter: '',
    transporter_contact_no: '',
    items: []
  });

  const newItemTemplate: PurchaseOrderItem = {
    item_code: '',
    item_name: '',
    qty: 1,
    rate: 0,
    amount: 0,
    warehouse: '',
    description: '',
    uom: 'Kg',
    stock_uom: 'Kg',
    conversion_factor: 1,
    weight_per_unit: 0,
    total_weight: 0,
    page_break: 0,
    is_free_item: 0,
    delivered_by_supplier: 0,
    include_exploded_items: 0,
    discount_percentage: 0,
    discount_amount: 0,
    margin_type: '',
    margin_rate_or_amount: 0
  };

  const loadOrder = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await purchaseManagementService.getPurchaseOrder(params.id as string);
      if (response.success && response.data) {
        const data = response.data;
        
        // Validar docstatus - solo permitir editar Draft (docstatus=0)
        if (data.docstatus !== 0) {
          setError('No se puede editar este documento porque no está en estado Iniciada');
          setLoading(false);
          return;
        }
        
        setOrder(data);
        setFormData({
          supplier: data.supplier,
          transaction_date: data.transaction_date,
          schedule_date: data.schedule_date,
          currency: data.currency,
          company: (data as any).company || 'manis castle',
          terms: (data as any).terms || '',
          contact_email: (data as any).contact_email || '',
          incoterm: (data as any).incoterm || '',
          remarks: (data as any).remarks || '',
          customer_notes: (data as any).customer_notes || '',
          shipping_address_name: (data as any).shipping_address_name || '',
          billing_address_name: (data as any).billing_address_name || '',
          transporter: (data as any).transporter || '',
          transporter_contact_no: (data as any).transporter_contact_no || '',
          items: data.items.map((item: any) => ({
            item_code: item.item_code,
            item_name: item.item_name || '',
            qty: item.qty,
            rate: item.rate,
            amount: item.amount,
            warehouse: item.warehouse,
            description: item.description || '',
            uom: item.uom || 'Kg',
            stock_uom: item.stock_uom || 'Kg',
            conversion_factor: item.conversion_factor || 1,
            weight_per_unit: item.weight_per_unit || 0,
            total_weight: item.total_weight || 0,
            page_break: item.page_break || 0,
            is_free_item: item.is_free_item || 0,
            delivered_by_supplier: item.delivered_by_supplier || 0,
            include_exploded_items: item.include_exploded_items || 0,
            discount_percentage: item.discount_percentage || 0,
            discount_amount: item.discount_amount || 0,
            margin_type: item.margin_type || '',
            margin_rate_or_amount: item.margin_rate_or_amount || 0
          }))
        });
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

  // Cargar incoterms desde BFF (endpoint público)
  useEffect(() => {
    const fetchIncoterms = async () => {
      try {
        const response = await purchaseManagementService.getIncoterms();
        if (response.success && response.data) {
          const incotermsList = Array.isArray(response.data) ? response.data : [];
          const incotermOptions = incotermsList.map((incoterm: any) => ({
            code: incoterm.name || incoterm.code,
            label: `${incoterm.name || incoterm.code} - ${incoterm.title || ''}`
          }));
          setIncoterms(incotermOptions);
        }
      } catch (error) {
        console.error('Error cargando incoterms:', error);
      }
    };
    fetchIncoterms();
  }, []);

  const [highlightedIndex, setHighlightedIndex] = useState<number | null>(null);
  const itemRowRefs = useRef<Array<HTMLDivElement | null>>([]);

  const addItem = () => {
    const nextIndex = formData.items.length;
    setFormData((prev) => ({
      ...prev,
      items: [...prev.items, { ...newItemTemplate }],
    }));
    setHighlightedIndex(nextIndex);
    window.setTimeout(() => {
      const targetRow = itemRowRefs.current[nextIndex];
      if (targetRow) {
        targetRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
        const firstFocusable = targetRow.querySelector<HTMLElement>(
          'button[role="combobox"], input:not([type="hidden"])',
        );
        firstFocusable?.focus();
      }
    }, 80);
    window.setTimeout(() => {
      setHighlightedIndex((curr) => (curr === nextIndex ? null : curr));
    }, 1800);
  };

  const removeItem = (index: number) => {
    setFormData({
      ...formData,
      items: formData.items.filter((_, i) => i !== index)
    });
  };

  const updateItem = (index: number, field: keyof PurchaseOrderItem, value: any) => {
    const updatedItems = [...formData.items];
    updatedItems[index] = { ...updatedItems[index], [field]: value };
    
    if (field === 'item_code') {
      updatedItems[index].item_name = value;
    }
    if (field === 'qty' || field === 'rate') {
      updatedItems[index].amount = updatedItems[index].qty * updatedItems[index].rate;
    }
    
    setFormData({ ...formData, items: updatedItems });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setError(null);
      
      const safeCurrency = formData.currency || 'COP';
      const conversionRate =
        safeCurrency === 'COP' ? 1 : safeCurrency === 'USD' ? 4000 : safeCurrency === 'EUR' ? 4300 : 1;

      const updateData = {
        supplier: formData.supplier,
        transaction_date: formData.transaction_date,
        schedule_date: formData.schedule_date,
        currency: safeCurrency,
        conversion_rate: conversionRate,
        company: formData.company?.trim() || 'manis castle',
        terms: formData.terms,
        contact_email: formData.contact_email,
        incoterm: formData.incoterm,
        remarks: formData.remarks,
        customer_notes: formData.customer_notes,
        shipping_address_name: formData.shipping_address_name,
        billing_address_name: formData.billing_address_name,
        transporter: formData.transporter,
        transporter_contact_no: formData.transporter_contact_no,
        items: formData.items.map((item) => {
          const safeItemName = item.item_name?.trim() || item.item_code;
          const safeUom = item.uom || 'Kg';
          const qty = Number(item.qty || 0);
          const rate = Number(item.rate || 0);
          const amount = qty * rate;
          return {
            item_code: item.item_code,
            item_name: safeItemName,
            schedule_date: formData.schedule_date,
            qty,
            rate,
            amount,
            base_rate: rate * conversionRate,
            base_amount: amount * conversionRate,
            warehouse: item.warehouse,
            description: item.description?.trim() || safeItemName,
            uom: safeUom,
            stock_uom: item.stock_uom || safeUom,
            conversion_factor: item.conversion_factor || 1,
            weight_per_unit: item.weight_per_unit ?? 0,
            total_weight: item.total_weight ?? 0,
            page_break: item.page_break ?? 0,
            is_free_item: item.is_free_item ?? 0,
            delivered_by_supplier: item.delivered_by_supplier ?? 0,
            include_exploded_items: item.include_exploded_items ?? 0,
            discount_percentage: item.discount_percentage ?? 0,
            discount_amount: item.discount_amount ?? 0,
            margin_type: item.margin_type || '',
            margin_rate_or_amount: item.margin_rate_or_amount ?? 0,
          };
        }),
      };
      
      const response = await purchaseManagementService.updatePurchaseOrder(params.id as string, updateData);
      if (response.success) {
        toast.success(t('purchase_order.update_success'));
        router.push(`/dashboard/compras/ordenes/detalle/${params.id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('purchase_order.error_update'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <PageContainer scrollable>
        <div className="py-12 text-center text-sm text-muted-foreground">{t('common:loading')}</div>
      </PageContainer>
    );
  }

  if (!order && error) {
    return (
      <PageContainer scrollable>
        <div className="mx-auto max-w-2xl space-y-4 py-8">
          <div className="rounded-xl border border-amber-200 bg-white p-3 sm:p-4 lg:p-6 shadow-xs">
            <h2 className="text-base font-bold text-foreground">
              Orden {String(params.id)} ya confirmada (no editable)
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">{error}</p>
            <div className="mt-5 flex flex-wrap items-center gap-2">
              <Link href={`/dashboard/compras/ordenes/detalle/${encodeURIComponent(String(params.id))}`}>
                <Button size="sm" className="h-9 bg-emerald-700 text-white hover:bg-emerald-800">
                  Ver Detalle de la Orden
                </Button>
              </Link>
              <Link href="/dashboard/compras/ordenes/listado">
                <Button variant="outline" size="sm" className="h-9">
                  Volver al Listado
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer scrollable>
      <div className="w-full space-y-4">
        {/* Barra superior ejecutiva unificada */}
        <div className="flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Link href={`/dashboard/compras/ordenes/detalle/${params.id}`}>
              <Button variant="outline" size="sm" className="h-9 gap-1.5 whitespace-nowrap">
                <IconArrowLeft className="h-4 w-4" /> {t('common:back')}
              </Button>
            </Link>
            <h1 className="text-base font-bold tracking-tight text-foreground sm:text-lg">
              {t('purchase_order.update_title')}: {order?.name}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/dashboard/compras/ordenes/detalle/${params.id}`}>
              <Button type="button" variant="outline" size="sm" className="h-9 whitespace-nowrap">
                {t('common:cancel')}
              </Button>
            </Link>
            <Button
              type="submit"
              form="update-purchase-order-form"
              size="sm"
              disabled={submitting}
              className="h-9 gap-1.5 whitespace-nowrap bg-emerald-700 text-white hover:bg-emerald-800"
            >
              <IconCheck className="h-4 w-4" />
              {submitting ? t('common:loading') : t('common:save')}
            </Button>
          </div>
        </div>

        <form id="update-purchase-order-form" onSubmit={handleSubmit} className="space-y-3.5">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Cinta única horizontal compacta: Datos de la Orden + Logística y Contacto */}
          <div className="relative z-10 rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card">
            {/* Fila 1: Proveedor, Fechas, Moneda, Empresa */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <RelatedSelect
                  label={t('purchase_order.supplier')}
                  value={formData.supplier}
                  onChange={(value) => setFormData({ ...formData, supplier: value })}
                  entityType="supplier"
                  placeholder={t('purchase_order.select_supplier')}
                  required
                  className="h-9 w-full bg-white"
                />
              </div>

              <div className="space-y-1.5 lg:col-span-2">
                <Label htmlFor="transaction_date" className="text-xs font-semibold text-foreground">
                  {t('purchase_order.date')} <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="transaction_date"
                  type="date"
                  value={formData.transaction_date}
                  onChange={(e) => setFormData({ ...formData, transaction_date: e.target.value })}
                  required
                  className="h-9 w-full bg-white"
                />
              </div>

              <div className="space-y-1.5 lg:col-span-2">
                <Label htmlFor="schedule_date" className="text-xs font-semibold text-foreground">
                  {t('purchase_order.delivery_date')} <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="schedule_date"
                  type="date"
                  value={formData.schedule_date}
                  onChange={(e) => setFormData({ ...formData, schedule_date: e.target.value })}
                  required
                  className="h-9 w-full bg-white"
                />
              </div>

              <div className="space-y-1.5 lg:col-span-2">
                <Label htmlFor="currency" className="text-xs font-semibold text-foreground">
                  {t('purchase_order.currency')}
                </Label>
                <Select
                  value={formData.currency}
                  onValueChange={(value) => setFormData({ ...formData, currency: value })}
                >
                  <SelectTrigger id="currency" className="h-9 w-full bg-white">
                    <SelectValue placeholder="Moneda..." />
                  </SelectTrigger>
                  <SelectContent className="max-h-[260px] overflow-y-auto">
                    <SelectItem value="COP">COP — Peso Colombiano</SelectItem>
                    <SelectItem value="USD">USD — Dólar</SelectItem>
                    <SelectItem value="EUR">EUR — Euro</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="lg:col-span-2">
                <RelatedSelect
                  label={t('purchase_order.company')}
                  value={formData.company || 'manis castle'}
                  onChange={(value) => setFormData({ ...formData, company: value })}
                  entityType="company"
                  placeholder="Seleccionar empresa..."
                  required
                  className="h-9 w-full bg-white"
                />
              </div>
            </div>

            {/* Fila 2: Contacto, Incoterm, Direcciones */}
            <div className="mt-3 grid grid-cols-1 gap-3 border-t border-emerald-950/10 pt-3 sm:grid-cols-2 lg:grid-cols-12">
              <div className="space-y-1.5 lg:col-span-3">
                <Label htmlFor="contact_email" className="text-xs font-semibold text-foreground">
                  {t('purchase_order.contact_email')}
                </Label>
                <Input
                  id="contact_email"
                  type="email"
                  value={formData.contact_email || ''}
                  onChange={(e) => setFormData({ ...formData, contact_email: e.target.value })}
                  className="h-9 w-full bg-white"
                />
              </div>

              <div className="space-y-1.5 lg:col-span-3">
                <Label htmlFor="incoterm" className="text-xs font-semibold text-foreground">
                  {t('purchase_order.incoterm')}
                </Label>
                <Select
                  value={formData.incoterm || ''}
                  onValueChange={(value) => setFormData({ ...formData, incoterm: value })}
                >
                  <SelectTrigger id="incoterm" className="h-9 w-full bg-white">
                    <SelectValue placeholder="Seleccionar Incoterm..." />
                  </SelectTrigger>
                  <SelectContent className="max-h-[260px] overflow-y-auto">
                    {incoterms.map((incoterm) => (
                      <SelectItem key={incoterm.code} value={incoterm.code}>
                        {incoterm.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5 lg:col-span-3">
                <Label htmlFor="shipping_address_name" className="text-xs font-semibold text-foreground">
                  {t('purchase_order.shipping_address')}
                </Label>
                <Input
                  id="shipping_address_name"
                  type="text"
                  value={formData.shipping_address_name || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, shipping_address_name: e.target.value })
                  }
                  placeholder="Dirección de envío..."
                  className="h-9 w-full bg-white"
                />
              </div>

              <div className="space-y-1.5 lg:col-span-3">
                <Label htmlFor="billing_address_name" className="text-xs font-semibold text-foreground">
                  {t('purchase_order.billing_address')}
                </Label>
                <Input
                  id="billing_address_name"
                  type="text"
                  value={formData.billing_address_name || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, billing_address_name: e.target.value })
                  }
                  placeholder="Dirección de facturación..."
                  className="h-9 w-full bg-white"
                />
              </div>
            </div>

            {/* Fila 3: Transporte, Términos y Notas */}
            <div className="mt-3 grid grid-cols-1 gap-3 border-t border-emerald-950/10 pt-3 sm:grid-cols-2 lg:grid-cols-12">
              <div className="space-y-1.5 lg:col-span-2">
                <Label htmlFor="transporter" className="text-xs font-semibold text-foreground">
                  {t('purchase_order.transporter')}
                </Label>
                <Input
                  id="transporter"
                  type="text"
                  value={formData.transporter || ''}
                  onChange={(e) => setFormData({ ...formData, transporter: e.target.value })}
                  placeholder="Transportador..."
                  className="h-9 w-full bg-white"
                />
              </div>

              <div className="space-y-1.5 lg:col-span-2">
                <Label htmlFor="transporter_contact_no" className="text-xs font-semibold text-foreground">
                  Teléfono Transp.
                </Label>
                <Input
                  id="transporter_contact_no"
                  type="text"
                  value={formData.transporter_contact_no || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, transporter_contact_no: e.target.value })
                  }
                  placeholder="Teléfono..."
                  className="h-9 w-full bg-white"
                />
              </div>

              <div className="space-y-1.5 lg:col-span-3">
                <Label htmlFor="terms" className="text-xs font-semibold text-foreground">
                  {t('purchase_order.terms')}
                </Label>
                <Textarea
                  id="terms"
                  rows={2}
                  value={formData.terms || ''}
                  onChange={(e) => setFormData({ ...formData, terms: e.target.value })}
                  placeholder="Condiciones de pago y entrega..."
                  className="min-h-[58px] bg-white text-xs"
                />
              </div>

              <div className="space-y-1.5 lg:col-span-3">
                <Label htmlFor="remarks" className="text-xs font-semibold text-foreground">
                  {t('purchase_order.remarks')}
                </Label>
                <Textarea
                  id="remarks"
                  rows={2}
                  value={formData.remarks || ''}
                  onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                  placeholder="Observaciones adicionales..."
                  className="min-h-[58px] bg-white text-xs"
                />
              </div>

              <div className="space-y-1.5 lg:col-span-2">
                <Label htmlFor="customer_notes" className="text-xs font-semibold text-foreground">
                  {t('purchase_order.customer_notes')}
                </Label>
                <Textarea
                  id="customer_notes"
                  rows={2}
                  value={formData.customer_notes || ''}
                  onChange={(e) => setFormData({ ...formData, customer_notes: e.target.value })}
                  placeholder="Notas del cliente..."
                  className="min-h-[58px] bg-white text-xs"
                />
              </div>
            </div>
          </div>

          {/* ── Ítems de la Orden ── */}
          <Card className="relative z-10 rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card">
            <CardHeader className="border-b border-emerald-950/10 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm font-bold">{t('purchase_order.items')}</CardTitle>
                </div>
                <Button
                  type="button"
                  onClick={addItem}
                  size="sm"
                  className="h-8 gap-1.5 bg-emerald-700 px-3 text-xs text-white hover:bg-emerald-800"
                >
                  <IconPlus className="h-3.5 w-3.5" /> {t('purchase_order.add_item')}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 overflow-visible p-3.5 sm:p-4">
              {formData.items.map((item, index) => (
                <div
                  key={index}
                  ref={(el) => {
                    itemRowRefs.current[index] = el;
                  }}
                >
                  <div
                    className={`rounded-xl border bg-white p-3.5 transition-all dark:bg-card ${
                      highlightedIndex === index
                        ? 'border-emerald-500 ring-2 ring-emerald-500/40'
                        : 'border-border/80'
                    }`}
                  >
                    {/* Cabecera compacta del Ítem */}
                    <div className="mb-2.5 flex items-center justify-between border-b pb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-foreground">
                          {t('purchase_order.item')} {index + 1}
                        </span>
                        <Badge
                          variant="outline"
                          className="h-5 border-emerald-200 bg-emerald-50 px-1.5 font-mono text-[10px] font-semibold text-emerald-800"
                        >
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

                    {/* Fila 1: Código | Descripción | Almacén | Unidad (UOM) */}
                    <div className="mb-2.5 grid grid-cols-1 gap-2.5 md:grid-cols-12">
                      <div className="space-y-1 md:col-span-4">
                        <RelatedSelect
                          label={t('purchase_order.item_code')}
                          value={item.item_code}
                          onChange={(value) => updateItem(index, 'item_code', value)}
                          entityType="item"
                          placeholder="Buscar ítem por código o nombre..."
                          required
                          useCombobox={true}
                          className="h-9 w-full bg-white text-xs dark:bg-white"
                        />
                      </div>
                      <div className="space-y-1 md:col-span-3">
                        <Label htmlFor={`description-${index}`} className="text-[11px] font-medium">
                          {t('purchase_order.description')}
                        </Label>
                        <Input
                          id={`description-${index}`}
                          type="text"
                          value={item.description || ''}
                          onChange={(e) => updateItem(index, 'description', e.target.value)}
                          placeholder="Descripción del producto..."
                          className="h-9 bg-white text-xs dark:bg-white"
                        />
                      </div>
                      <div className="space-y-1 md:col-span-3">
                        <RelatedSelect
                          label={t('purchase_order.warehouse')}
                          value={item.warehouse}
                          onChange={(value) => updateItem(index, 'warehouse', value)}
                          entityType="warehouse"
                          placeholder={t('purchase_order.select_warehouse')}
                          required
                          className="h-9 w-full bg-white text-xs dark:bg-white"
                        />
                      </div>
                      <div className="md:col-span-2">
                        <UOMSelect
                          label="Unidad (UOM)"
                          value={item.uom || 'Kg'}
                          onChange={(value) => {
                            const updatedItems = [...formData.items];
                            updatedItems[index] = {
                              ...updatedItems[index],
                              uom: value,
                              stock_uom: value,
                            };
                            setFormData({ ...formData, items: updatedItems });
                          }}
                          placeholder="Unidad..."
                        />
                      </div>
                    </div>

                    {/* Fila 2: 9 columnas compactas numéricas */}
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-9">
                      <div className="space-y-1">
                        <Label htmlFor={`qty-${index}`} className="text-[11px] font-medium">
                          {t('purchase_order.qty')} <span className="text-destructive">*</span>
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
                      <div className="space-y-1">
                        <Label htmlFor={`rate-${index}`} className="text-[11px] font-medium">
                          {t('purchase_order.rate')} <span className="text-destructive">*</span>
                        </Label>
                        <NumberInput
                          id={`rate-${index}`}
                          value={item.rate}
                          onChange={(value) => updateItem(index, 'rate', value)}
                          decimals={2}
                          required
                          className="h-9 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`amount-${index}`} className="text-[11px] font-medium">
                          {t('purchase_order.amount')}
                        </Label>
                        <NumberInput
                          id={`amount-${index}`}
                          value={item.amount}
                          onChange={() => {}}
                          decimals={2}
                          readOnly
                          className="h-9 bg-muted/50 text-xs font-semibold"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`discount_percentage-${index}`} className="text-[11px] font-medium">
                          Desc. (%)
                        </Label>
                        <NumberInput
                          id={`discount_percentage-${index}`}
                          value={item.discount_percentage ?? 0}
                          onChange={(value) => updateItem(index, 'discount_percentage', value)}
                          decimals={2}
                          className="h-9 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`conversion_factor-${index}`} className="text-[11px] font-medium">
                          Factor Conv.
                        </Label>
                        <NumberInput
                          id={`conversion_factor-${index}`}
                          value={item.conversion_factor ?? 1}
                          onChange={(value) => updateItem(index, 'conversion_factor', value)}
                          decimals={2}
                          className="h-9 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`weight_per_unit-${index}`} className="text-[11px] font-medium">
                          Peso/Und
                        </Label>
                        <NumberInput
                          id={`weight_per_unit-${index}`}
                          value={item.weight_per_unit ?? 0}
                          onChange={(value) => updateItem(index, 'weight_per_unit', value)}
                          decimals={2}
                          className="h-9 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`total_weight-${index}`} className="text-[11px] font-medium">
                          Peso Total
                        </Label>
                        <NumberInput
                          id={`total_weight-${index}`}
                          value={item.total_weight ?? 0}
                          onChange={(value) => updateItem(index, 'total_weight', value)}
                          decimals={2}
                          className="h-9 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`margin_type-${index}`} className="text-[11px] font-medium">
                          Tipo Margen
                        </Label>
                        <Select
                          value={item.margin_type || 'none'}
                          onValueChange={(value) =>
                            updateItem(index, 'margin_type', value === 'none' ? '' : value)
                          }
                        >
                          <SelectTrigger id={`margin_type-${index}`} className="h-9 w-full bg-white text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">Ninguno</SelectItem>
                            <SelectItem value="percentage">Porcentaje</SelectItem>
                            <SelectItem value="amount">Monto</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor={`margin_rate_or_amount-${index}`} className="text-[11px] font-medium">
                          Margen
                        </Label>
                        <NumberInput
                          id={`margin_rate_or_amount-${index}`}
                          value={item.margin_rate_or_amount ?? 0}
                          onChange={(value) => updateItem(index, 'margin_rate_or_amount', value)}
                          decimals={2}
                          className="h-9 text-xs"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="flex items-center justify-end gap-2.5 rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card">
            <Link href={`/dashboard/compras/ordenes/detalle/${params.id}`}>
              <Button type="button" variant="outline" size="sm" className="h-9 px-4">
                {t('common:cancel')}
              </Button>
            </Link>
            <Button
              type="submit"
              size="sm"
              disabled={submitting}
              className="h-9 gap-1.5 bg-emerald-700 px-5 text-white hover:bg-emerald-800"
            >
              <IconCheck className="h-4 w-4" />
              {submitting ? 'Guardando...' : 'Actualizar Orden'}
            </Button>
          </div>
        </form>
      </div>
    </PageContainer>
  );
}
