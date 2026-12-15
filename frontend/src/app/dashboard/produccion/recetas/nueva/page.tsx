'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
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
import { BOMFormData, BOMItem } from '@/features/produccion/types/production.types';
import ItemSelect from '@/components/produccion/item-select';
import CompanySelect from '@/components/produccion/company-select';
import PriceListSelect from '@/components/produccion/price-list-select';
import CurrencySelect from '@/components/produccion/currency-select';
import UOMSelect from '@/components/produccion/uom-select';

export default function RecetasNuevaPage() {
  const router = useRouter();
  const { t } = useTranslation(['production', 'common']);
  const [loading, setLoading] = useState(false);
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

  const addItem = () => {
    setFormData({
      ...formData,
      items: [...formData.items, { 
        item_code: '', 
        item_name: '', 
        qty: 1, 
        uom: '',
        stock_qty: 1,
        rate: 0,
        do_not_explode: 0,
        allow_alternative_item: 0,
        include_item_in_manufacturing: 1
      } as BOMItem]
    });
  };

  const removeItem = (index: number) => {
    setFormData({
      ...formData,
      items: formData.items.filter((_, i) => i !== index)
    });
  };

  const updateItem = (index: number, field: keyof BOMItem, value: any) => {
    setFormData(prev => {
      const updatedItems = [...prev.items];
      updatedItems[index] = { ...updatedItems[index], [field]: value } as BOMItem;
      return { ...prev, items: updatedItems };
    });
  };

  const updateMultipleItemFields = (index: number, updates: Partial<BOMItem>) => {
    setFormData(prev => {
      const updatedItems = [...prev.items];
      updatedItems[index] = { ...updatedItems[index], ...updates } as BOMItem;
      return { ...prev, items: updatedItems };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Filtrar items y validar (protección para no enviar items vacíos y evitar el error de ERPNext)
    const invalidItems = formData.items.filter(item => !item.item_code || item.item_code.trim() === '');
    if (invalidItems.length > 0) {
      setError(t('production:bom.error_invalid_items'));
      return;
    }
    
    if (formData.items.length === 0) {
      setError(t('production:bom.error_no_items'));
      return;
    }
    
    console.log('Form data before submit:', JSON.stringify(formData, null, 2));
    
    try {
      setLoading(true);
      setError(null);
      
      let finalQuantity = formData.quantity;
      let finalLossPercentage = formData.process_loss_percentage || 0;
      let finalLossQty = formData.process_loss_qty || 0;

      // SOLUCIÓN DE RAÍZ DEFINITIVA ARQUITECTÓNICA Y MATEMÁTICA: 
      // Obtenemos si la unidad de medida configurada es un "Whole Number" (Número Entero Indivisible)
      // Esto fue consultado directamente a la Base de Datos de ERPNext. Cero "Strings Quemados".
      const isWholeNumberUOM = formData.must_be_whole_number === true;
      
      // Si el usuario ingresó un porcentaje y una cantidad de pérdida al mismo tiempo, mandan los números 
      // contradictorios (ej: 1% de 1 = 0.01, pero el user escribió 1 qty de pérdida).
      // Vamos a forzar a que matemáticamente hagan sentido:
      
      // Siempre le daremos prioridad a la cantidad exacta de pérdida tipeada si es > 0, 
      // o calcularemos a partir del porcentaje si no tipió cantidad.
      
      if (finalLossQty > 0) {
        // Recalculamos el porcentaje basado en la cantidad fija para que ERPNext no truene por disparidad.
        finalLossPercentage = (finalLossQty / finalQuantity) * 100;
      } else if (finalLossPercentage > 0) {
        // Recalculamos la cantidad fija basada en el porcentaje
        finalLossQty = (finalQuantity * finalLossPercentage) / 100;
      }
      
      if (isWholeNumberUOM) {
        finalQuantity = Math.round(finalQuantity);
        
        // La pérdida (en piezas) no puede ser decimal. 1.2 piezas perdidas es inválido.
        finalLossQty = Math.round(finalLossQty);
        
        // Recalculamos el porcentaje con la cantidad ya redondeada.
        finalLossPercentage = finalQuantity > 0 ? (finalLossQty / finalQuantity) * 100 : 0;
      }
      
      // Finalmente, limpiar decimales microscópicos de javascript (ej: 33.3333333%)
      finalLossPercentage = parseFloat(finalLossPercentage.toFixed(4));
      
      const submitData = {
        ...formData,
        quantity: finalQuantity,
        process_loss_percentage: finalLossPercentage,
        process_loss_qty: finalLossQty,
        items: formData.items.map(item => ({
          ...item,
          qty: item.qty,
          stock_qty: item.stock_qty || item.qty
        }))
      };

      // Limpiamos datos técnicos de front-end antes de enviar para evitar basura hacia ERPNext
      delete (submitData as any).must_be_whole_number;
      delete (submitData as any).stock_uom;

      console.log('Submitting data (Architectural Root Cause Fix):', JSON.stringify(submitData, null, 2));
      const response = await productionManagementService.createBOM(submitData);
      
      if (response.success) {
        toast.success(t('common:saved_successfully'));
        router.push('/dashboard/produccion/recetas');
      } else {
        setError(response.message || t('common:error'));
      }
    } catch (err) {
      console.error('Error submitting:', err);
      setError(err instanceof Error ? err.message : t('common:error'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageContainer scrollable>
      <div className="max-w-6xl mx-auto space-y-4">

        {/* Navegación */}
        <div className="flex items-center gap-2">
          <Link href="/dashboard/produccion/recetas">
            <Button variant="ghost" size="sm" className="min-h-[44px]">
              <IconArrowLeft className="mr-2 h-4 w-4" />
              {t('common:back')}
            </Button>
          </Link>
        </div>

        {/* Card única — formulario compacto */}
        <Card>
          <CardHeader>
            <CardTitle>{t('production:bom.new_title')}</CardTitle>
            <p className="text-sm text-muted-foreground">{t('production:bom.new_description')}</p>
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
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">{t('production:bom.section_general')}</CardTitle>
                  </CardHeader>
                  <Separator />
                  <CardContent className="p-4 sm:p-5 lg:p-6 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="sm:col-span-2 space-y-2">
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
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">{t('production:bom.section_production')}</CardTitle>
                  </CardHeader>
                  <Separator />
                  <CardContent className="p-4 sm:p-5 lg:p-6 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="sm:col-span-2 space-y-2">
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
                <CardHeader className="pb-3">
                  <div className="flex justify-between items-center">
                    <CardTitle className="text-base">{t('production:bom.section_items')}</CardTitle>
                    <Button type="button" onClick={addItem} size="sm" className="min-h-[44px]">
                      <IconPlus className="mr-2 h-4 w-4" /> {t('common:add')}
                    </Button>
                  </div>
                </CardHeader>
                <Separator />
                <CardContent className="p-4 sm:p-5 lg:p-6 space-y-4">
                  {formData.items.map((item, index) => (
                    <Card key={index} className="border border-border">
                      <CardContent className="p-4 sm:p-5">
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
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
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
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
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
                <Link href="/dashboard/produccion/recetas">
                  <Button type="button" variant="outline" className="min-h-[44px]">
                    {t('common:cancel')}
                  </Button>
                </Link>
                <Button type="submit" disabled={loading || formData.items.length === 0} className="min-h-[44px]">
                  {loading ? (
                    <><IconLoader className="mr-2 h-4 w-4 animate-spin" />{t('common:saving')}</>
                  ) : t('common:save')}
                </Button>
              </div>

            </form>
          </CardContent>
        </Card>

      </div>
    </PageContainer>
  );
}

