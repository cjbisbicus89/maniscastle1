'use client';

import { useEffect, useState } from 'react';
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
          company: (data as any).company || '',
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

  const addItem = () => {
    setFormData({
      ...formData,
      items: [...formData.items, { ...newItemTemplate }]
    });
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
      
      const updateData = {
        supplier: formData.supplier,
        transaction_date: formData.transaction_date,
        schedule_date: formData.schedule_date,
        company: formData.company,
        terms: formData.terms,
        contact_email: formData.contact_email,
        incoterm: formData.incoterm,
        remarks: formData.remarks,
        customer_notes: formData.customer_notes,
        shipping_address_name: formData.shipping_address_name,
        billing_address_name: formData.billing_address_name,
        transporter: formData.transporter,
        transporter_contact_no: formData.transporter_contact_no,
        items: formData.items.map(item => ({
          item_code: item.item_code,
          item_name: item.item_name,
          qty: item.qty,
          rate: item.rate,
          amount: item.qty * item.rate,
          warehouse: item.warehouse,
          description: item.description,
          uom: item.uom,
          stock_uom: item.stock_uom,
          conversion_factor: item.conversion_factor,
          weight_per_unit: item.weight_per_unit,
          total_weight: item.total_weight,
          page_break: item.page_break,
          is_free_item: item.is_free_item,
          delivered_by_supplier: item.delivered_by_supplier,
          include_exploded_items: item.include_exploded_items,
          discount_percentage: item.discount_percentage,
          discount_amount: item.discount_amount,
          margin_type: item.margin_type,
          margin_rate_or_amount: item.margin_rate_or_amount
        }))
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

  if (loading) return <div className="p-6">{t('common:loading')}</div>;

  return (
    <PageContainer scrollable>
      <div className="w-full space-y-4">
        {/* Barra superior ejecutiva unificada */}
        <div className="flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Link href={`/dashboard/compras/ordenes/detalle/${params.id}`}>
              <Button variant="outline" size="sm" className="h-9 gap-1.5">
                <IconArrowLeft className="h-4 w-4" /> {t('common:back')}
              </Button>
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-foreground sm:text-lg">
                  {t('purchase_order.update_title')}: {order?.name}
                </h1>
                <Badge
                  variant="outline"
                  className="border-amber-300 bg-amber-50 text-[11px] font-medium text-amber-900"
                >
                  Editando Borrador
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">{t('purchase_order.update_description')}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link href={`/dashboard/compras/ordenes/detalle/${params.id}`}>
              <Button type="button" variant="outline" size="sm" className="h-9">
                {t('common:cancel')}
              </Button>
            </Link>
            <Button
              type="submit"
              form="update-purchase-order-form"
              size="sm"
              disabled={submitting}
              className="h-9 gap-1.5 bg-emerald-700 text-white hover:bg-emerald-800"
            >
              <IconCheck className="h-4 w-4" />
              {submitting ? t('common:loading') : t('common:save')}
            </Button>
          </div>
        </div>

        <form id="update-purchase-order-form" onSubmit={handleSubmit} className="space-y-5">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <Card className="relative z-10 rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">{t('purchase_order.update_title')}: {order?.name}</CardTitle>
                <p className="text-sm text-muted-foreground">{t('purchase_order.update_description')}</p>
              </CardHeader>
              <Separator />
              <CardContent className="p-4 sm:p-5 lg:p-6 space-y-6 overflow-visible">
                <div className="space-y-2">
                  <RelatedSelect
                    label={t('purchase_order.supplier')}
                    value={formData.supplier}
                    onChange={(value) => setFormData({ ...formData, supplier: value })}
                    entityType="supplier"
                    placeholder={t('purchase_order.select_supplier')}
                    required
                    className="w-full min-h-[44px]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="transaction_date">{t('purchase_order.date')} <span className="text-destructive">*</span></Label>
                    <Input
                      id="transaction_date"
                      type="date"
                      value={formData.transaction_date}
                      onChange={(e) => setFormData({ ...formData, transaction_date: e.target.value })}
                      required
                      className="min-h-[44px]"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="schedule_date">{t('purchase_order.delivery_date')} <span className="text-destructive">*</span></Label>
                    <Input
                      id="schedule_date"
                      type="date"
                      value={formData.schedule_date}
                      onChange={(e) => setFormData({ ...formData, schedule_date: e.target.value })}
                      required
                      className="min-h-[44px]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="currency">{t('purchase_order.currency')}</Label>
                    <Select value={formData.currency} onValueChange={(value) => setFormData({ ...formData, currency: value })}>
                      <SelectTrigger id="currency" className="w-full min-h-[44px]">
                        <SelectValue placeholder="Seleccionar Moneda..." />
                      </SelectTrigger>
                      <SelectContent className="max-h-[300px] overflow-y-auto">
                        <SelectItem value="COP">COP - Peso Colombiano</SelectItem>
                        <SelectItem value="USD">USD - Dólar Estadounidense</SelectItem>
                        <SelectItem value="EUR">EUR - Euro</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="company">{t('purchase_order.company')}</Label>
                    <Input
                      id="company"
                      type="text"
                      value={formData.company || ''}
                      onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                      className="min-h-[44px]"
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="terms">{t('purchase_order.terms')}</Label>
                  <Textarea
                    id="terms"
                    value={formData.terms || ''}
                    onChange={(e) => setFormData({ ...formData, terms: e.target.value })}
                    placeholder="Condiciones de pago y entrega..."
                    className="min-h-[80px]"
                  />
                </div>
              </CardContent>
            </Card>

            <Card className="relative z-10">
              <CardHeader className="pb-3">
                <CardTitle className="text-base">{t('purchase_order.information')}</CardTitle>
                <p className="text-sm text-muted-foreground">{t('purchase_order.information_description')}</p>
              </CardHeader>
              <Separator />
              <CardContent className="p-4 sm:p-5 lg:p-6 space-y-6 overflow-visible">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="contact_email">{t('purchase_order.contact_email')}</Label>
                    <Input
                      id="contact_email"
                      type="email"
                      value={formData.contact_email || ''}
                      onChange={(e) => setFormData({ ...formData, contact_email: e.target.value })}
                      className="min-h-[44px]"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="incoterm">{t('purchase_order.incoterm')}</Label>
                    <Select value={formData.incoterm || ''} onValueChange={(value) => setFormData({ ...formData, incoterm: value })}>
                      <SelectTrigger id="incoterm" className="w-full min-h-[44px]">
                        <SelectValue placeholder="Seleccionar Incoterm..." />
                      </SelectTrigger>
                      <SelectContent className="max-h-[300px] overflow-y-auto">
                        {incoterms.map((incoterm) => (
                          <SelectItem key={incoterm.code} value={incoterm.code}>
                            {incoterm.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="shipping_address_name">{t('purchase_order.shipping_address')}</Label>
                    <Input
                      id="shipping_address_name"
                      type="text"
                      value={formData.shipping_address_name || ''}
                      onChange={(e) => setFormData({ ...formData, shipping_address_name: e.target.value })}
                      className="min-h-[44px]"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="billing_address_name">{t('purchase_order.billing_address')}</Label>
                    <Input
                      id="billing_address_name"
                      type="text"
                      value={formData.billing_address_name || ''}
                      onChange={(e) => setFormData({ ...formData, billing_address_name: e.target.value })}
                      className="min-h-[44px]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="transporter">{t('purchase_order.transporter')}</Label>
                    <Input
                      id="transporter"
                      type="text"
                      value={formData.transporter || ''}
                      onChange={(e) => setFormData({ ...formData, transporter: e.target.value })}
                      className="min-h-[44px]"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="transporter_contact_no">{t('purchase_order.transporter_phone')}</Label>
                    <Input
                      id="transporter_contact_no"
                      type="text"
                      value={formData.transporter_contact_no || ''}
                      onChange={(e) => setFormData({ ...formData, transporter_contact_no: e.target.value })}
                      className="min-h-[44px]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="remarks">{t('purchase_order.remarks')}</Label>
                    <Textarea
                      id="remarks"
                      value={formData.remarks || ''}
                      onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                      placeholder="Observaciones adicionales..."
                      className="min-h-[80px]"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="customer_notes">{t('purchase_order.customer_notes')}</Label>
                    <Textarea
                      id="customer_notes"
                      value={formData.customer_notes || ''}
                      onChange={(e) => setFormData({ ...formData, customer_notes: e.target.value })}
                      placeholder="Notas específicas del cliente..."
                      className="min-h-[80px]"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* ── Patrón 6.3: Items con grids lógicos (máximo 4 columnas) ── */}
          <Card className="relative z-10">
            <CardHeader className="pb-3">
              <div className="flex justify-between items-center">
                <div>
                  <CardTitle className="text-base">{t('purchase_order.items')}</CardTitle>
                  <p className="text-sm text-muted-foreground">{t('purchase_order.items_description')}</p>
                </div>
                <Button type="button" onClick={addItem} size="sm" className="min-h-[44px]">
                  <IconPlus className="mr-2 h-4 w-4" /> {t('purchase_order.add_item')}
                </Button>
              </div>
            </CardHeader>
            <Separator />
            <CardContent className="p-4 sm:p-5 lg:p-6 space-y-6 overflow-visible">
              {formData.items.map((item, index) => (
                <Card key={index} className="border border-border">
                  <CardContent className="p-4 sm:p-5 overflow-visible">

                    {/* Cabecera del Item con botón eliminar */}
                    <div className="flex justify-between items-center mb-4">
                      <span className="text-sm font-semibold text-muted-foreground">
                        {t('purchase_order.item')} {index + 1}
                      </span>
                      <Button
                        type="button"
                        onClick={() => removeItem(index)}
                        variant="ghost"
                        size="sm"
                        className="min-h-[44px] text-destructive hover:bg-destructive/10"
                      >
                        <IconTrash className="h-4 w-4" />
                      </Button>
                    </div>

                    {/* Fila 1 Lógica: Identificación (Códigos y Descripciones largas) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
                      <div className="sm:col-span-2 lg:col-span-2 space-y-2">
                        <RelatedSelect
                          label={t('purchase_order.item_code')}
                          value={item.item_code}
                          onChange={(value) => updateItem(index, 'item_code', value)}
                          entityType="item"
                          placeholder="Buscar item..."
                          required
                          useCombobox={true}
                          className="w-full min-h-[44px]"
                        />
                      </div>
                      <div className="sm:col-span-2 lg:col-span-2 space-y-2">
                        <Label htmlFor={`description-${index}`}>{t('purchase_order.description')}</Label>
                        <Input
                          id={`description-${index}`}
                          type="text"
                          value={item.description || ''}
                          onChange={(e) => updateItem(index, 'description', e.target.value)}
                          className="min-h-[44px]"
                        />
                      </div>
                    </div>

                    {/* Fila 2 Lógica: Cantidades y Logística */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
                      <div className="space-y-2">
                        <RelatedSelect
                          label={t('purchase_order.warehouse')}
                          value={item.warehouse}
                          onChange={(value) => updateItem(index, 'warehouse', value)}
                          entityType="warehouse"
                          placeholder={t('purchase_order.select_warehouse')}
                          required
                          className="w-full min-h-[44px]"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor={`qty-${index}`}>{t('purchase_order.qty')} <span className="text-destructive">*</span></Label>
                        <NumberInput
                          id={`qty-${index}`}
                          value={item.qty}
                          onChange={(value) => updateItem(index, 'qty', value)}
                          decimals={0}
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor={`uom-${index}`}>{t('purchase_order.uom')}</Label>
                        <Input
                          id={`uom-${index}`}
                          type="text"
                          value={item.uom || ''}
                          onChange={(e) => updateItem(index, 'uom', e.target.value)}
                          className="min-h-[44px]"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor={`stock_uom-${index}`}>{t('purchase_order.stock_uom')}</Label>
                        <Input
                          id={`stock_uom-${index}`}
                          type="text"
                          value={item.stock_uom || ''}
                          onChange={(e) => updateItem(index, 'stock_uom', e.target.value)}
                          className="min-h-[44px]"
                        />
                      </div>
                    </div>

                    {/* Fila 3 Lógica: Finanzas / Detalles Adicionales */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
                      <div className="space-y-2">
                        <Label htmlFor={`rate-${index}`}>{t('purchase_order.rate')} <span className="text-destructive">*</span></Label>
                        <NumberInput
                          id={`rate-${index}`}
                          value={item.rate}
                          onChange={(value) => updateItem(index, 'rate', value)}
                          decimals={2}
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor={`amount-${index}`}>{t('purchase_order.amount')}</Label>
                        <Input
                          id={`amount-${index}`}
                          type="number"
                          value={item.amount}
                          readOnly
                          className="bg-muted cursor-not-allowed min-h-[44px]"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor={`discount_percentage-${index}`}>{t('purchase_order.discount_percentage')}</Label>
                        <NumberInput
                          id={`discount_percentage-${index}`}
                          value={item.discount_percentage ?? 0}
                          onChange={(value) => updateItem(index, 'discount_percentage', value)}
                          decimals={2}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor={`conversion_factor-${index}`}>{t('purchase_order.conversion_factor')}</Label>
                        <NumberInput
                          id={`conversion_factor-${index}`}
                          value={item.conversion_factor ?? 1}
                          onChange={(value) => updateItem(index, 'conversion_factor', value)}
                          decimals={2}
                        />
                      </div>
                    </div>

                    {/* Fila 4 Lógica: Pesos y Márgenes */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor={`weight_per_unit-${index}`}>{t('purchase_order.weight_per_unit')}</Label>
                        <NumberInput
                          id={`weight_per_unit-${index}`}
                          value={item.weight_per_unit ?? 0}
                          onChange={(value) => updateItem(index, 'weight_per_unit', value)}
                          decimals={2}
                          className="min-h-[44px]"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor={`total_weight-${index}`}>{t('purchase_order.total_weight')}</Label>
                        <NumberInput
                          id={`total_weight-${index}`}
                          value={item.total_weight ?? 0}
                          onChange={(value) => updateItem(index, 'total_weight', value)}
                          decimals={2}
                          className="min-h-[44px]"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor={`margin_type-${index}`}>{t('purchase_order.margin_type')}</Label>
                        <Select
                          value={item.margin_type || 'none'}
                          onValueChange={(value) => updateItem(index, 'margin_type', value === 'none' ? '' : value)}
                        >
                          <SelectTrigger id={`margin_type-${index}`} className="w-full min-h-[44px]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="max-h-[300px] overflow-y-auto">
                            <SelectItem value="none">Ninguno</SelectItem>
                            <SelectItem value="percentage">Porcentaje</SelectItem>
                            <SelectItem value="amount">Monto</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor={`margin_rate_or_amount-${index}`}>{t('purchase_order.margin_rate_or_amount')}</Label>
                        <NumberInput
                          id={`margin_rate_or_amount-${index}`}
                          value={item.margin_rate_or_amount ?? 0}
                          onChange={(value) => updateItem(index, 'margin_rate_or_amount', value)}
                          decimals={2}
                          className="min-h-[44px]"
                        />
                      </div>
                    </div>

                  </CardContent>
                </Card>
              ))}
            </CardContent>
          </Card>

          <div className="flex justify-end gap-4">
            <Link href={`/dashboard/compras/ordenes/detalle/${params.id}`}>
              <Button type="button" variant="outline" className="min-h-[44px]">
                {t('common:cancel')}
              </Button>
            </Link>
            <Button type="submit" disabled={submitting} className="min-h-[44px]">
              {submitting ? t('common:loading') : t('purchase_order.update')}
            </Button>
          </div>
        </form>
      </div>
    </PageContainer>
  );
}
