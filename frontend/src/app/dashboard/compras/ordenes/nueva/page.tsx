'use client';

import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NumberInput } from '@/components/ui/number-input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  IconArrowLeft,
  IconBook,
  IconBuilding,
  IconCalendar,
  IconCheck,
  IconChevronDown,
  IconChevronUp,
  IconCoin,
  IconFileText,
  IconMail,
  IconMapPin,
  IconPlus,
  IconReceipt,
  IconTrash,
  IconTruck,
  IconWorld,
} from '@tabler/icons-react';
import PageContainer from '@/components/layout/page-container';
import purchaseManagementService from '@/features/compras/services/purchase-management.service';
import { PurchaseOrderFormData, PurchaseOrderItem } from '@/features/compras/types/purchase.types';
import RelatedSelect from '@/features/compras/components/RelatedSelect';
import UOMSelect from '@/components/produccion/uom-select';
import { fetchClient } from '@/lib/api/fetch-client';

export default function NuevaOrdenPage() {
  const router = useRouter();
  const { t } = useTranslation(['purchases', 'common']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [incoterms, setIncoterms] = useState<{ code: string; label: string }[]>([]);
  const [showOrderDetails, setShowOrderDetails] = useState<boolean>(true);
  const itemCardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const [highlightedItemIndex, setHighlightedItemIndex] = useState<number | null>(null);
  const [orderType, setOrderType] = useState<'PROCESO' | 'DIRECTO'>('PROCESO');

  const handleOrderTypeChange = (nextType: 'PROCESO' | 'DIRECTO') => {
    if (nextType === orderType) return;
    setOrderType(nextType);
    const targetWh = nextType === 'DIRECTO' ? 'Bodega PT Principal - MC' : 'Bodega MP Principal - MC';
    setFormData((prev) => ({
      ...prev,
      items: prev.items.map((it) => ({
        ...it,
        warehouse: !it.warehouse || it.warehouse.includes('Principal') ? targetWh : it.warehouse,
      })),
    }));
    toast.info(
      nextType === 'DIRECTO'
        ? 'Modo Directo activo: bodega cambiada a Bodega PT Principal (Lote INV-*).'
        : 'Modo Proceso / Empaque activo: bodega cambiada a Bodega MP Principal (Lote MP-*).',
    );
  };

  const handleSupplierChange = async (supplierValue: string) => {
    setFormData((prev) => ({ ...prev, supplier: supplierValue }));
    if (!supplierValue) return;
    try {
      const supRes = await fetchClient<any>(`/api/resource/Supplier/${encodeURIComponent(supplierValue)}`);
      const supDoc = supRes?.data?.data || supRes?.data || supRes;
      const foundEmail = String(supDoc?.email_id || '').trim();
      if (foundEmail) {
        setFormData((prev) => ({
          ...prev,
          contact_email: prev.contact_email?.trim() ? prev.contact_email : foundEmail,
        }));
      }
    } catch {
      // Si el proveedor no tiene correo registrado, el usuario puede escribirlo manualmente
    }
  };

  const [formData, setFormData] = useState<PurchaseOrderFormData>({
    supplier: '',
    transaction_date: new Date().toISOString().split('T')[0],
    schedule_date: new Date().toISOString().split('T')[0],
    currency: 'COP',
    company: 'manis castle',
    terms: '',
    contact_email: '',
    incoterm: '',
    remarks: '',
    customer_notes: '',
    shipping_address_name: '',
    billing_address_name: '',
    transporter: '',
    transporter_contact_no: '',
    items: [
      {
        item_code: '',
        qty: 1,
        rate: 0,
        amount: 0,
        warehouse: 'Bodega MP Principal - MC',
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
        margin_rate_or_amount: 0,
      },
    ],
  });

  const addItem = () => {
    const newIndex = formData.items.length;
    setFormData((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          item_code: '',
          qty: 1,
          rate: 0,
          amount: 0,
          warehouse: orderType === 'DIRECTO' ? 'Bodega PT Principal - MC' : 'Bodega MP Principal - MC',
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
          margin_rate_or_amount: 0,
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

  const updateItem = (index: number, field: keyof PurchaseOrderItem, value: any) => {
    const updatedItems = [...formData.items];
    updatedItems[index] = { ...updatedItems[index], [field]: value };

    if (field === 'qty' || field === 'rate') {
      updatedItems[index].amount =
        (Number(updatedItems[index].qty) || 0) * (Number(updatedItems[index].rate) || 0);
    }

    setFormData({ ...formData, items: updatedItems });
  };

  // Cargar incoterms y empresa por defecto desde Frappe vía BFF
  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        const [incotermsRes, companyRes] = await Promise.allSettled([
          purchaseManagementService.getIncoterms(),
          fetchClient<any>('/api/resource/company?limit_page_length=1'),
        ]);

        if (incotermsRes.status === 'fulfilled' && incotermsRes.value.success && incotermsRes.value.data) {
          const incotermsList = Array.isArray(incotermsRes.value.data) ? incotermsRes.value.data : [];
          setIncoterms(
            incotermsList.map((incoterm: any) => ({
              code: incoterm.name || incoterm.code,
              label: `${incoterm.name || incoterm.code} - ${incoterm.title || ''}`,
            })),
          );
        }

        if (companyRes.status === 'fulfilled') {
          const raw = companyRes.value?.data;
          const list = Array.isArray(raw) ? raw : Array.isArray(raw?.data) ? raw.data : [];
          const defaultCompany = list[0]?.name || list[0]?.company_name;
          if (defaultCompany) {
            setFormData((prev) => ({ ...prev, company: defaultCompany }));
          }
        }
      } catch (err) {
        console.error('Error cargando datos iniciales de Orden de Compra:', err);
      }
    };
    fetchInitialData();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.supplier || !formData.supplier.trim()) {
      const msg = 'Selecciona un proveedor antes de crear la Orden de Compra.';
      setError(msg);
      toast.error(msg);
      return;
    }

    const validItems = formData.items.filter(
      (item) => item.item_code && item.item_code.trim().length > 0 && Number(item.qty) > 0,
    );
    if (validItems.length === 0) {
      const msg = 'Agrega al menos un producto (ítem) con cantidad mayor a 0 en la sección de Ítems.';
      setError(msg);
      toast.error(msg);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const typeTag =
        orderType === 'DIRECTO'
          ? '[TIPO_OC:DIRECTO] Producto ya procesado — ingreso directo a inventario'
          : '[TIPO_OC:PROCESO] Materia prima para transformación / empaque y sellos';
      const defaultWh =
        orderType === 'DIRECTO' ? 'Bodega PT Principal - MC' : 'Bodega MP Principal - MC';
      const cleanRemarks = String(formData.remarks || '').trim();
      const taggedRemarks = cleanRemarks.includes('[TIPO_OC:')
        ? cleanRemarks
        : cleanRemarks
          ? `${typeTag} | ${cleanRemarks}`
          : typeTag;

      const response = await purchaseManagementService.createPurchaseOrder({
        ...formData,
        remarks: taggedRemarks,
        items: validItems.map((it) => ({
          ...it,
          warehouse: it.warehouse || defaultWh,
        })),
      });
      if (response.success) {
        const createdPo = (response as any)?.data;
        const poName = createdPo?.name || '';
        const autoReceipt = createdPo?._auto_receipt || (response as any)?._auto_receipt;
        const autoReceiptName = autoReceipt?.name;
        const sentEmail = autoReceipt?.supplier_email || formData.contact_email?.trim();
        if (autoReceiptName) {
          toast.success(
            `Orden ${poName} creada${sentEmail ? ` · Correo enviado a ${sentEmail}` : ''} · Recepción ${autoReceiptName} iniciada automáticamente.`,
          );
        } else {
          toast.success(t('common:saved_successfully'));
        }
        router.push('/dashboard/compras/ordenes/listado');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('purchase_order.error_create');
      setError(msg);
      toast.error(msg);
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
        {/* Barra superior ejecutiva a ancho completo */}
        <div className="flex flex-col gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <Link href="/dashboard/compras/ordenes/listado">
              <Button variant="outline" size="sm" className="h-9 gap-1.5 whitespace-nowrap">
                <IconArrowLeft className="h-4 w-4" /> {t('common:back')}
              </Button>
            </Link>
            <h1 className="text-lg font-bold tracking-tight text-foreground">
              {t('purchase_order.new_title')}
            </h1>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <div className="flex items-center gap-2.5 rounded-lg border border-emerald-200/80 bg-emerald-50/40 px-3 py-1.5 text-xs whitespace-nowrap">
              <span className="text-muted-foreground">
                Ítems: <strong className="text-foreground">{formData.items.length}</strong>
              </span>
              <span className="text-muted-foreground/50">·</span>
              <span className="text-muted-foreground">
                Total estimado:{' '}
                <strong className="text-sm font-bold text-emerald-900">{formattedTotal}</strong>
              </span>
            </div>
            <Link href="/dashboard/compras/ordenes/listado">
              <Button type="button" variant="outline" size="sm" className="h-9 whitespace-nowrap">
                {t('common:cancel')}
              </Button>
            </Link>
            <Button
              type="submit"
              form="new-purchase-order-form"
              size="sm"
              disabled={loading}
              className="h-9 gap-1.5 whitespace-nowrap bg-emerald-700 text-white hover:bg-emerald-800"
            >
              <IconCheck className="h-4 w-4" />
              {loading ? t('common:loading') : t('purchase_order.create')}
            </Button>
          </div>
        </div>

        <form id="new-purchase-order-form" onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Bloque único compacto y colapsable: Información General de la Orden */}
          <Card className="relative z-20 rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 px-4 py-2.5">
              <CardTitle className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <IconFileText className="h-4 w-4 text-emerald-700" />
                Información General de la Orden
              </CardTitle>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
                onClick={() => setShowOrderDetails((v) => !v)}
              >
                {showOrderDetails ? (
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
            {showOrderDetails && (
              <>
                <Separator />
                <CardContent className="overflow-visible space-y-3 p-3.5 sm:p-4">
                  {/* Selector de Tipo de Orden de Compra + Aviso de Correo Automático */}
                  <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-emerald-950/10 bg-slate-50/80 p-2.5 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => handleOrderTypeChange('PROCESO')}
                      className={`flex cursor-pointer flex-col items-start rounded-lg border-2 px-3.5 py-2.5 text-left transition ${
                        orderType === 'PROCESO'
                          ? 'border-emerald-700 bg-emerald-50/90 shadow-xs ring-2 ring-emerald-600/20'
                          : 'border-slate-200 bg-white/80 opacity-80 hover:border-emerald-300 hover:bg-white hover:opacity-100'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="text-xs font-bold text-emerald-950">
                          Compra para Proceso / Empaque (MP)
                        </span>
                        {orderType === 'PROCESO' ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-700 px-2 py-0.5 text-[10px] font-bold text-white">
                            <IconCheck className="h-3 w-3" /> Seleccionado
                          </span>
                        ) : (
                          <span className="text-[10px] font-medium text-slate-400">Elegir</span>
                        )}
                      </div>
                      <span className="mt-1 text-[11px] text-slate-600">
                        Materia prima que pasa por máquina, receta y sellos → <strong>Bodega MP · Lote MP-*</strong>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOrderTypeChange('DIRECTO')}
                      className={`flex cursor-pointer flex-col items-start rounded-lg border-2 px-3.5 py-2.5 text-left transition ${
                        orderType === 'DIRECTO'
                          ? 'border-sky-700 bg-sky-50/90 shadow-xs ring-2 ring-sky-600/20'
                          : 'border-slate-200 bg-white/80 opacity-80 hover:border-sky-300 hover:bg-white hover:opacity-100'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="text-xs font-bold text-sky-950">
                          Compra Producto Ya Procesado (Directo a Inventario)
                        </span>
                        {orderType === 'DIRECTO' ? (
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-sky-700 px-2 py-0.5 text-[10px] font-bold text-white">
                            <IconCheck className="h-3 w-3" /> Seleccionado
                          </span>
                        ) : (
                          <span className="text-[10px] font-medium text-slate-400">Elegir</span>
                        )}
                      </div>
                      <span className="mt-1 text-[11px] text-slate-600">
                        Producto comprado listo para venta sin transformación → <strong>Bodega PT · Lote INV-*</strong>
                      </span>
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-x-3 gap-y-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                    {/* Fila 1 */}
                    <div className="space-y-1">
                      <RelatedSelect
                        label={t('purchase_order.supplier')}
                        value={formData.supplier}
                        onChange={handleSupplierChange}
                        entityType="supplier"
                        placeholder={t('purchase_order.select_supplier')}
                        required
                        className="h-9 w-full bg-white text-xs dark:bg-white"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="transaction_date" className="text-[11px] font-medium text-foreground">
                        {t('purchase_order.date')} <span className="text-destructive">*</span>
                      </Label>
                      <div className="relative">
                        <IconCalendar className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="transaction_date"
                          type="date"
                          value={formData.transaction_date}
                          onChange={(e) => setFormData({ ...formData, transaction_date: e.target.value })}
                          required
                          className="h-9 bg-white pl-8 text-xs dark:bg-white"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="currency" className="text-[11px] font-medium text-foreground">
                        {t('purchase_order.currency')}
                      </Label>
                      <div className="relative">
                        <IconCoin className="pointer-events-none absolute left-2.5 top-1/2 z-10 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                        <Select
                          value={formData.currency}
                          onValueChange={(value) => setFormData({ ...formData, currency: value })}
                        >
                          <SelectTrigger id="currency" className="h-9 w-full bg-white pl-8 text-xs dark:bg-white">
                            <SelectValue placeholder="Moneda..." />
                          </SelectTrigger>
                          <SelectContent className="max-h-[300px] overflow-y-auto">
                            <SelectItem value="COP">COP - Peso Colombiano</SelectItem>
                            <SelectItem value="USD">USD - Dólar Estadounidense</SelectItem>
                            <SelectItem value="EUR">EUR - Euro</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="incoterm" className="text-[11px] font-medium text-foreground">
                        {t('purchase_order.incoterm')}
                      </Label>
                      <div className="relative">
                        <IconWorld className="pointer-events-none absolute left-2.5 top-1/2 z-10 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                        <Select
                          value={formData.incoterm || ''}
                          onValueChange={(value) => setFormData({ ...formData, incoterm: value })}
                        >
                          <SelectTrigger id="incoterm" className="h-9 w-full bg-white pl-8 text-xs dark:bg-white">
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

                    <div className="space-y-1">
                      <Label htmlFor="terms" className="text-[11px] font-medium text-foreground">
                        {t('purchase_order.terms')}
                      </Label>
                      <Input
                        id="terms"
                        type="text"
                        value={formData.terms || ''}
                        onChange={(e) => setFormData({ ...formData, terms: e.target.value })}
                        placeholder="Condiciones de pago..."
                        className="h-9 bg-white text-xs dark:bg-white"
                      />
                    </div>

                    {/* Fila 2 */}
                    <div>
                      <RelatedSelect
                        label={t('purchase_order.company')}
                        value={formData.company || 'manis castle'}
                        onChange={(value) => setFormData({ ...formData, company: value })}
                        entityType="company"
                        placeholder="Seleccionar empresa..."
                        required
                        className="h-9 w-full bg-white text-xs dark:bg-white"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="schedule_date" className="text-[11px] font-medium text-foreground">
                        {t('purchase_order.delivery_date')} <span className="text-destructive">*</span>
                      </Label>
                      <div className="relative">
                        <IconCalendar className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="schedule_date"
                          type="date"
                          value={formData.schedule_date}
                          onChange={(e) => setFormData({ ...formData, schedule_date: e.target.value })}
                          required
                          className="h-9 bg-white pl-8 text-xs dark:bg-white"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="contact_email" className="text-[11px] font-medium text-foreground">
                        {t('purchase_order.contact_email')}
                      </Label>
                      <div className="relative">
                        <IconMail className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="contact_email"
                          type="email"
                          value={formData.contact_email || ''}
                          onChange={(e) => setFormData({ ...formData, contact_email: e.target.value })}
                          placeholder="ejemplo@empresa.com"
                          className="h-9 bg-white pl-8 text-xs dark:bg-white"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="transporter" className="text-[11px] font-medium text-foreground">
                        {t('purchase_order.transporter')}
                      </Label>
                      <div className="relative">
                        <IconTruck className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                        <Input
                          id="transporter"
                          type="text"
                          value={formData.transporter || ''}
                          onChange={(e) => setFormData({ ...formData, transporter: e.target.value })}
                          placeholder="Nombre transportador..."
                          className="h-9 bg-white pl-8 text-xs dark:bg-white"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="remarks" className="text-[11px] font-medium text-foreground">
                        Observaciones / Notas
                      </Label>
                      <Input
                        id="remarks"
                        type="text"
                        value={formData.remarks || ''}
                        onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                        placeholder="Observaciones adicionales..."
                        className="h-9 bg-white text-xs dark:bg-white"
                      />
                    </div>
                  </div>

                  {/* Fila amplia dedicada para Direcciones (Envío y Facturación) */}
                  <div className="mt-3 grid grid-cols-1 gap-3 border-t border-emerald-950/10 pt-3 md:grid-cols-2">
                    <div className="space-y-1">
                      <Label htmlFor="shipping_address_name" className="text-[11px] font-semibold text-foreground">
                        {t('purchase_order.shipping_address')}
                      </Label>
                      <div className="relative">
                        <IconMapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-700" />
                        <Input
                          id="shipping_address_name"
                          type="text"
                          value={formData.shipping_address_name || ''}
                          onChange={(e) => setFormData({ ...formData, shipping_address_name: e.target.value })}
                          placeholder="Dirección completa de entrega / bodega de recepción, ciudad, barrio y referencias..."
                          className="h-10 bg-white pl-9 text-xs dark:bg-white"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="billing_address_name" className="text-[11px] font-semibold text-foreground">
                        {t('purchase_order.billing_address')}
                      </Label>
                      <div className="relative">
                        <IconReceipt className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-700" />
                        <Input
                          id="billing_address_name"
                          type="text"
                          value={formData.billing_address_name || ''}
                          onChange={(e) => setFormData({ ...formData, billing_address_name: e.target.value })}
                          placeholder="Dirección fiscal / facturación completa de Mani's Castle S.A.S. (calle, oficina, ciudad)..."
                          className="h-10 bg-white pl-9 text-xs dark:bg-white"
                        />
                      </div>
                    </div>
                  </div>
                </CardContent>
              </>
            )}
          </Card>

          {/* Ítems de la Orden — visibles de inmediato en la misma pantalla */}
          <Card className="relative z-10 rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card">
            <CardHeader className="px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-base font-bold">Ítems de la Orden</CardTitle>
                    <Badge
                      variant="outline"
                      className={
                        orderType === 'DIRECTO'
                          ? 'border-sky-300 bg-sky-50 text-[11px] font-semibold text-sky-800'
                          : 'border-emerald-300 bg-emerald-50 text-[11px] font-semibold text-emerald-800'
                      }
                    >
                      {orderType === 'DIRECTO'
                        ? 'Destino: Bodega PT · Lote INV-* (Ya Procesado)'
                        : 'Destino: Bodega MP · Lote MP-* (Para Proceso)'}
                    </Badge>
                  </div>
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
                    <IconPlus className="mr-1.5 h-4 w-4" /> {t('purchase_order.add_item')}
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
                    {/* Cabecera compacta del Ítem */}
                    <div className="mb-2.5 flex items-center justify-between border-b pb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-foreground">
                          {t('purchase_order.item')} {index + 1}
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
                          <SelectTrigger id={`margin_type-${index}`} className="h-9 w-full bg-white text-xs dark:bg-white">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="max-h-[300px] overflow-y-auto">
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

          {/* Barra inferior de resumen y acciones */}
          <div className="flex flex-col items-stretch justify-between gap-3 rounded-xl border border-emerald-950/10 bg-white px-4 py-3 shadow-xs dark:bg-card sm:flex-row sm:items-center">
            <div className="flex items-center gap-3 text-sm">
              <span className="text-muted-foreground">
                Total ítems: <strong className="text-foreground">{formData.items.length}</strong>
              </span>
              <span className="text-muted-foreground/50">·</span>
              <span className="text-muted-foreground">
                Total estimado:{' '}
                <strong className="text-base font-bold text-emerald-900">{formattedTotal}</strong>
              </span>
            </div>
            <div className="flex justify-end gap-2.5">
              <Link href="/dashboard/compras/ordenes/listado">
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
                {loading ? t('common:loading') : t('purchase_order.create')}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </PageContainer>
  );
}
