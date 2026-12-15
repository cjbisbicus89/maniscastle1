'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NumberInput } from '@/components/ui/number-input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { IconArrowLeft, IconPlus, IconTrash, IconLoader } from '@tabler/icons-react';
import Link from 'next/link';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Checkbox } from '@/components/ui/checkbox';
import { Separator } from '@/components/ui/separator';
import PageContainer from '@/components/layout/page-container';
import productionManagementService from '@/features/produccion/services/production-management.service';
import { BOM, BOMFormData, BOMItem } from '@/features/produccion/types/production.types';
import ItemSelect from '@/components/produccion/item-select';
import CompanySelect from '@/components/produccion/company-select';
import PriceListSelect from '@/components/produccion/price-list-select';
import CurrencySelect from '@/components/produccion/currency-select';
import UOMSelect from '@/components/produccion/uom-select';

export default function ActualizarRecetaPage() {
  const { t } = useTranslation(['production', 'common']);
  const params = useParams();
  const router = useRouter();
  const [bom, setBom] = useState<BOM | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const [formData, setFormData] = useState<BOMFormData>({
    item: '',
    quantity: 1,
    uom: '',
    stock_uom: '',
    must_be_whole_number: false,
    description: '',
    is_active: true,
    is_default: false,
    with_operations: false,
    company: 'manis castle',
    allow_alternative_item: false,
    buying_price_list: 'Compra estandar',
    currency: 'COP',
    process_loss_percentage: 0,
    process_loss_qty: 0,
    items: []
  });

  const loadBOM = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await productionManagementService.getBOM(params.id as string);
      if (response.success && response.data) {
        const data = response.data;
        
        if (data.docstatus !== 0) {
          setError(t('production:bom.error_not_draft'));
          setLoading(false);
          return;
        }
        
        setBom(data);
        setFormData({
          item: data.item,
          quantity: data.quantity,
          uom: data.uom,
          stock_uom: data.uom, // Asumimos inicialmente el UOM como stock UOM
          must_be_whole_number: false, // Se actualizará al cargar UOMSelect
          description: data.description || '',
          is_active: data.is_active === 1,
          is_default: data.is_default === 1,
          with_operations: data.with_operations === 1,
          company: data.company,
          allow_alternative_item: data.allow_alternative_item === 1,
          buying_price_list: data.buying_price_list || 'Compra estandar',
          currency: data.currency || 'COP',
          process_loss_percentage: data.process_loss_percentage || 0,
          process_loss_qty: data.process_loss_qty || 0,
          items: data.items.map(item => ({
            ...item,
            stock_qty: item.stock_qty || item.qty,
            rate: item.rate || 0,
            do_not_explode: item.do_not_explode || 0,
            allow_alternative_item: item.allow_alternative_item || 0,
            include_item_in_manufacturing: item.include_item_in_manufacturing || 0
          }))
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common:error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBOM();
  }, [params.id]);

  const addItem = () => {
    setFormData(prev => ({
      ...prev,
      items: [...prev.items, { 
        item_code: '', 
        item_name: '', 
        qty: 1, 
        uom: '',
        stock_qty: 1,
        rate: 0,
        do_not_explode: 0,
        allow_alternative_item: 0,
        include_item_in_manufacturing: 1
      }]
    }));
  };

  const removeItem = (index: number) => {
    setFormData(prev => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index)
    }));
  };

  const updateItem = (index: number, field: keyof BOMItem, value: any) => {
    setFormData(prev => {
      const updatedItems = [...prev.items];
      updatedItems[index] = { ...updatedItems[index], [field]: value };
      return { ...prev, items: updatedItems };
    });
  };

  const updateMultipleItemFields = (index: number, updates: Partial<BOMItem>) => {
    setFormData(prev => {
      const updatedItems = [...prev.items];
      updatedItems[index] = { ...updatedItems[index], ...updates };
      return { ...prev, items: updatedItems };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      setError(null);
      
      let finalQuantity = formData.quantity;
      let finalLossPercentage = formData.process_loss_percentage || 0;
      let finalLossQty = formData.process_loss_qty || 0;

      // SOLUCIÓN DE RAÍZ DEFINITIVA ARQUITECTÓNICA Y MATEMÁTICA: 
      const isWholeNumberUOM = formData.must_be_whole_number === true;
      
      if (finalLossQty > 0) {
        finalLossPercentage = (finalLossQty / finalQuantity) * 100;
      } else if (finalLossPercentage > 0) {
        finalLossQty = (finalQuantity * finalLossPercentage) / 100;
      }
      
      if (isWholeNumberUOM) {
        finalQuantity = Math.round(finalQuantity);
        finalLossQty = Math.round(finalLossQty);
        finalLossPercentage = finalQuantity > 0 ? (finalLossQty / finalQuantity) * 100 : 0;
      }
      
      finalLossPercentage = parseFloat(finalLossPercentage.toFixed(4));
      
      const submitData = {
        item: formData.item,
        quantity: finalQuantity,
        uom: formData.uom,
        description: formData.description,
        company: formData.company,
        buying_price_list: formData.buying_price_list,
        currency: formData.currency,
        process_loss_percentage: finalLossPercentage,
        process_loss_qty: finalLossQty,
        // Conversión explícita de booleanos a 0/1 para Frappe
        is_active: formData.is_active ? 1 : 0,
        is_default: formData.is_default ? 1 : 0,
        with_operations: formData.with_operations ? 1 : 0,
        allow_alternative_item: formData.allow_alternative_item ? 1 : 0,
        items: formData.items.map(item => {
          // RIGOR ABSOLUTO: Solo enviar lo que es editable y necesario para ERPNext
          // Mantenemos 'name' para actualizar la fila, de lo contrario Frappe la borraría y crearía una nueva.
          // ELIMINAMOS bom_no porque puede causar CancelledLinkError si la sub-receta está cancelada
          const cleanItem: any = {
            item_code: item.item_code,
            qty: item.qty,
            uom: item.uom,
            rate: item.rate || 0,
            do_not_explode: item.do_not_explode ? 1 : 0,
            allow_alternative_item: item.allow_alternative_item ? 1 : 0,
            include_item_in_manufacturing: item.include_item_in_manufacturing ? 1 : 0,
            description: item.description || ''
          };

          // Si es una edición de fila existente, incluimos el name (ID interno de la fila)
          if ((item as any).name) {
            cleanItem.name = (item as any).name;
          }
          
          return cleanItem;
        })
      };

      console.log('Submitting data (Rigorous Fix):', JSON.stringify(submitData, null, 2));
      const response = await productionManagementService.updateBOM(params.id as string, submitData as any);
      if (response.success) {
        toast.success(t('common:saved_successfully'));
        router.push(`/dashboard/produccion/recetas/detalle/${params.id}`);
      } else {
        setError(response.message || t('common:error'));
      }
    } catch (err) {
      console.error('Error submitting:', err);
      setError(err instanceof Error ? err.message : t('common:error'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="p-6">{t('common:loading')}</div>;

  if (error) return <div className="p-6"><Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert></div>;

  return (
    <PageContainer scrollable>
      <div className="max-w-6xl mx-auto space-y-4">

        {/* Navegación */}
        <div className="flex items-center gap-2">
          <Link href={`/dashboard/produccion/recetas/detalle/${params.id}`}>
            <Button variant="ghost" size="sm" className="min-h-[44px]">
              <IconArrowLeft className="mr-2 h-4 w-4" />
              {t('common:back')}
            </Button>
          </Link>
          <Button 
            variant="destructive" 
            size="sm"
            className="min-h-[44px]"
            onClick={async () => {
              if (window.confirm(t('production:bom.confirm_delete'))) {
                try {
                  const response = await productionManagementService.deleteBOM(params.id as string);
                  if (response.success) {
                    router.push('/dashboard/produccion/recetas');
                  } else {
                    setError(response.message || t('common:error'));
                  }
                } catch (err) {
                  setError(err instanceof Error ? err.message : t('common:error'));
                }
              }
            }}
          >
            <IconTrash className="mr-2 h-4 w-4" /> {t('common:delete')}
          </Button>
        </div>

        {/* Card única — formulario compacto */}
        <Card>
          <CardHeader>
            <CardTitle>{t('production:bom.update_title')}: {bom?.name}</CardTitle>
            <p className="text-sm text-muted-foreground">{t('production:bom.update_description')}</p>
          </CardHeader>
          <Separator />
          <CardContent className="p-4 sm:p-5 lg:p-6">
            <form onSubmit={handleSubmit} className="space-y-8">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

              {/* Dos secciones lado a lado: Información General y Configuración de Producción */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

                {/* Card izquierda — Sección General */}
                <Card>
                  <CardHeader>
                    <CardTitle>{t('production:bom.section_general')}</CardTitle>
                  </CardHeader>
                  <Separator />
                  <CardContent className="p-4 sm:p-5 lg:p-6 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      <div className="sm:col-span-2 lg:col-span-2 space-y-2">
                        <ItemSelect
                          value={formData.item}
                          onChange={(value, item) => {
                            setFormData(prev => ({ 
                              ...prev, 
                              item: value,
                              uom: item?.stock_uom || prev.uom,
                              stock_uom: item?.stock_uom || prev.stock_uom,
                              description: item?.item_name || prev.description
                            }));
                          }}
                          label={t('production:bom.item')}
                          placeholder={t('common:select_item')}
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="quantity">{t('production:bom.quantity')} <span className="text-destructive">*</span></Label>
                        <NumberInput
                          id="quantity"
                          value={formData.quantity}
                          onChange={(value) => setFormData({ ...formData, quantity: value })}
                          decimals={2}
                          className="min-h-[44px]"
                          required
                        />
                      </div>
                      <div className="space-y-2">
                        <UOMSelect
                          value={formData.uom || ''}
                          onChange={(value, uomData) => setFormData({ 
                            ...formData, 
                            uom: value,
                            must_be_whole_number: uomData?.must_be_whole_number === 1
                          })}
                          label={t('production:bom.uom')}
                          placeholder={t('common:select_uom')}
                        />
                      </div>
                      <div className="sm:col-span-2 space-y-2">
                        <Label htmlFor="description">{t('common:description')}</Label>
                        <Input
                          id="description"
                          value={formData.description || ''}
                          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                          placeholder={t('common:description_placeholder')}
                          className="min-h-[44px]"
                        />
                      </div>
                      <div className="space-y-2">
                        <CompanySelect
                          value={formData.company || ''}
                          onChange={(value) => setFormData({ ...formData, company: value })}
                          label={t('common:company')}
                          placeholder={t('common:select_company')}
                        />
                      </div>
                      <div className="space-y-2">
                        <CurrencySelect
                          value={formData.currency || ''}
                          onChange={(value) => setFormData({ ...formData, currency: value })}
                          label={t('common:currency')}
                          placeholder={t('common:select_currency')}
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Card derecha — Sección Configuración de Producción */}
                <Card>
                  <CardHeader>
                    <CardTitle>{t('production:bom.section_production')}</CardTitle>
                  </CardHeader>
                  <Separator />
                  <CardContent className="p-4 sm:p-5 lg:p-6 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                      <div className="sm:col-span-2 lg:col-span-2 space-y-2">
                        <PriceListSelect
                          value={formData.buying_price_list || ''}
                          onChange={(value) => setFormData({ ...formData, buying_price_list: value })}
                          label={t('production:bom.price_list')}
                          placeholder={t('common:select_price_list')}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="process_loss_percentage">{t('production:bom.process_loss_percentage')}</Label>
                        <NumberInput
                          id="process_loss_percentage"
                          value={formData.process_loss_percentage || 0}
                          onChange={(value) => setFormData({ ...formData, process_loss_percentage: value })}
                          decimals={2}
                          className="min-h-[44px]"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="process_loss_qty">{t('production:bom.process_loss_qty')}</Label>
                        <NumberInput
                          id="process_loss_qty"
                          value={formData.process_loss_qty || 0}
                          onChange={(value) => setFormData({ ...formData, process_loss_qty: value })}
                          decimals={2}
                          className="min-h-[44px]"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="is_active">{t('production:bom.is_active')}</Label>
                        <div className="flex items-center space-x-2">
                          <Checkbox
                            id="is_active"
                            checked={formData.is_active === 1 || formData.is_active === true}
                            onCheckedChange={(checked) => setFormData({ ...formData, is_active: checked ? 1 : 0 })}
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="is_default">{t('production:bom.is_default')}</Label>
                        <div className="flex items-center space-x-2">
                          <Checkbox
                            id="is_default"
                            checked={formData.is_default === 1 || formData.is_default === true}
                            onCheckedChange={(checked) => setFormData({ ...formData, is_default: checked ? 1 : 0 })}
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="with_operations">{t('production:bom.with_operations')}</Label>
                        <div className="flex items-center space-x-2">
                          <Checkbox
                            id="with_operations"
                            checked={formData.with_operations === 1 || formData.with_operations === true}
                            onCheckedChange={(checked) => setFormData({ ...formData, with_operations: checked ? 1 : 0 })}
                          />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="allow_alternative_item">{t('production:bom.allow_alternative_item')}</Label>
                        <div className="flex items-center space-x-2">
                          <Checkbox
                            id="allow_alternative_item"
                            checked={formData.allow_alternative_item === 1 || formData.allow_alternative_item === true}
                            onCheckedChange={(checked) => setFormData({ ...formData, allow_alternative_item: checked ? 1 : 0 })}
                          />
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

              </div>

              {/* Sección: Materias Primas — Card completa debajo */}
              <Card>
                <CardHeader>
                  <div className="flex justify-between items-center">
                    <CardTitle>{t('production:bom.section_items')}</CardTitle>
                    <Button type="button" onClick={addItem} size="sm" className="min-h-[44px]">
                      <IconPlus className="mr-2 h-4 w-4" /> {t('common:add')}
                    </Button>
                  </div>
                </CardHeader>
                <Separator />
                <CardContent className="p-4 sm:p-5 lg:p-6 space-y-4">
                  {formData.items.map((item, index) => (
                    <Card key={index} className="border border-border">
                      <CardContent className="p-4 sm:p-5 lg:p-6">
                        {/* Cabecera del Item con botón eliminar */}
                        <div className="flex justify-between items-center mb-4">
                          <span className="text-sm font-semibold text-muted-foreground">
                            {t('production:bom.item')} {index + 1}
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

                        {/* Fila 1: Identificación (Códigos y Descripciones) */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                          <div className="sm:col-span-2 lg:col-span-2 space-y-2">
                            <Label>{t('production:bom.item_code')} <span className="text-destructive">*</span></Label>
                            <ItemSelect
                              value={item.item_code}
                              onChange={(value, selectedItem) => {
                                const updates: Partial<BOMItem> = { item_code: value };
                                if (selectedItem) {
                                  updates.item_name = selectedItem.item_name;
                                  updates.uom = selectedItem.stock_uom || item.uom;
                                }
                                updateMultipleItemFields(index, updates);
                              }}
                              placeholder={t('production:bom.select_item')}
                              required
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>{t('production:bom.qty')} <span className="text-destructive">*</span></Label>
                            <NumberInput
                              value={item.qty}
                              onChange={(value) => updateItem(index, 'qty', value)}
                              decimals={2}
                              className="min-h-[44px]"
                              required
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>{t('production:bom.stock_qty')}</Label>
                            <NumberInput
                              value={item.stock_qty || item.qty}
                              onChange={(value) => updateItem(index, 'stock_qty', value)}
                              decimals={2}
                              className="min-h-[44px]"
                            />
                          </div>
                        </div>

                        {/* Fila 2: Logística */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                          <div className="space-y-2">
                            <Label>{t('production:bom.uom')}</Label>
                            <UOMSelect
                              value={item.uom || ''}
                              onChange={(value) => updateItem(index, 'uom', value)}
                              placeholder={t('common:select_uom')}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label>{t('production:bom.rate')}</Label>
                            <NumberInput
                              value={item.rate || 0}
                              onChange={(value) => updateItem(index, 'rate', value)}
                              decimals={2}
                              className="min-h-[44px]"
                            />
                          </div>
                          <div className="sm:col-span-2 space-y-2">
                            <Label>{t('common:description')}</Label>
                            <Input
                              value={item.description || ''}
                              onChange={(e) => updateItem(index, 'description', e.target.value)}
                              placeholder={t('common:description_placeholder')}
                              className="min-h-[44px]"
                            />
                          </div>
                        </div>

                        {/* Fila 3: Opciones */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                          <div className="space-y-2">
                            <Label htmlFor={`do_not_explode_${index}`}>{t('production:bom.do_not_explode')}</Label>
                            <div className="flex items-center space-x-2">
                              <Checkbox
                                id={`do_not_explode_${index}`}
                                checked={!!item.do_not_explode}
                                onCheckedChange={(checked) => updateItem(index, 'do_not_explode', checked ? 1 : 0)}
                              />
                            </div>
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor={`allow_alt_${index}`}>{t('production:bom.allow_alternative_item')}</Label>
                            <div className="flex items-center space-x-2">
                              <Checkbox
                                id={`allow_alt_${index}`}
                                checked={!!item.allow_alternative_item}
                                onCheckedChange={(checked) => updateItem(index, 'allow_alternative_item', checked ? 1 : 0)}
                              />
                            </div>
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor={`include_mfg_${index}`}>{t('production:bom.include_item_in_manufacturing')}</Label>
                            <div className="flex items-center space-x-2">
                              <Checkbox
                                id={`include_mfg_${index}`}
                                checked={!!item.include_item_in_manufacturing}
                                onCheckedChange={(checked) => updateItem(index, 'include_item_in_manufacturing', checked ? 1 : 0)}
                              />
                            </div>
                          </div>
                        </div>

                      </CardContent>
                    </Card>
                  ))}

                </CardContent>
              </Card>

              {/* Botones */}
              <div className="flex justify-end gap-4 pt-2">
                <Link href={`/dashboard/produccion/recetas/detalle/${params.id}`}>
                  <Button type="button" variant="outline" className="min-h-[44px]">
                    {t('common:cancel')}
                  </Button>
                </Link>
                <Button type="submit" disabled={submitting} className="min-h-[44px]">
                  {submitting ? (
                    <><IconLoader className="mr-2 h-4 w-4 animate-spin" />{t('common:saving')}</>
                  ) : t('common:save')}
                </Button>
              </div>

            </form>
          </CardContent>
        </Card>

        {/* Card de Información de Auditoría - Solo lectura */}
        {bom && (
          <Card>
            <CardHeader>
              <CardTitle>{t('production:bom.section_audit')}</CardTitle>
            </CardHeader>
            <Separator />
            <CardContent className="p-4 sm:p-5 lg:p-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-2">
                  <Label>{t('production:bom.status')}</Label>
                  <Input value={bom.status || '-'} readOnly className="min-h-[44px] bg-muted" />
                </div>
                <div className="space-y-2">
                  <Label>{t('production:bom.docstatus')}</Label>
                  <Input value={bom.docstatus === 0 ? 'Draft' : bom.docstatus === 1 ? 'Submitted' : 'Cancelled'} readOnly className="min-h-[44px] bg-muted" />
                </div>
                <div className="space-y-2">
                  <Label>{t('common:creation')}</Label>
                  <Input value={bom.creation ? new Date(bom.creation).toLocaleString() : '-'} readOnly className="min-h-[44px] bg-muted" />
                </div>
                <div className="space-y-2">
                  <Label>{t('common:modified')}</Label>
                  <Input value={bom.modified ? new Date(bom.modified).toLocaleString() : '-'} readOnly className="min-h-[44px] bg-muted" />
                </div>
                <div className="space-y-2">
                  <Label>{t('common:owner')}</Label>
                  <Input value={bom.owner || '-'} readOnly className="min-h-[44px] bg-muted" />
                </div>
                <div className="space-y-2">
                  <Label>{t('common:modified_by')}</Label>
                  <Input value={bom.modified_by || '-'} readOnly className="min-h-[44px] bg-muted" />
                </div>
              </div>
            </CardContent>
          </Card>
        )}

      </div>
    </PageContainer>
  );
}
