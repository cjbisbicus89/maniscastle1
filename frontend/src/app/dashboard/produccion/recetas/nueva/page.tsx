'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NumberInput } from '@/components/ui/number-input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { IconArrowLeft, IconCheck, IconFileText, IconPlus, IconTrash, IconLoader } from '@tabler/icons-react';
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
  const [highlightedIndex, setHighlightedIndex] = useState<number | null>(null);
  const itemRowRefs = useRef<Array<HTMLDivElement | null>>([]);
  const [childProcesses, setChildProcesses] = useState<
    Array<{ step: number; name: string; workstation: string; qty: number; time_mins: number; requires_validation: boolean }>
  >([
    { step: 1, name: 'Selección y Pesaje de Materia Prima', workstation: 'Estación Selección', qty: 1, time_mins: 15, requires_validation: true },
    { step: 2, name: 'Empaque y Sellado', workstation: 'Máquina Empacadora', qty: 1, time_mins: 20, requires_validation: true },
  ]);

  const applyRecipeTemplate = (tpl: 'TOSTADO_EMPAQUE' | 'MEZCLA_FRUTOS' | 'REEMPAQUE') => {
    if (tpl === 'TOSTADO_EMPAQUE') {
      setFormData((prev) => ({ ...prev, quantity: 10, process_loss_percentage: 3 }));
      setChildProcesses([
        { step: 1, name: 'Selección y Limpieza', workstation: 'Mesa Selección', qty: 10, time_mins: 15, requires_validation: true },
        { step: 2, name: 'Tostado / Horneado', workstation: 'Horno Tostador', qty: 10, time_mins: 35, requires_validation: true },
        { step: 3, name: 'Enfriamiento y Empaque con Sellos', workstation: 'Máquina Empacadora', qty: 10, time_mins: 20, requires_validation: true },
      ]);
      toast.success('Plantilla "Tostado + Empaque y Sellos" aplicada.');
    } else if (tpl === 'MEZCLA_FRUTOS') {
      setFormData((prev) => ({ ...prev, quantity: 20, process_loss_percentage: 2 }));
      setChildProcesses([
        { step: 1, name: 'Pesaje de Ingredientes (Hijos MP)', workstation: 'Báscula Industrial', qty: 20, time_mins: 10, requires_validation: true },
        { step: 2, name: 'Mezclado Homogéneo', workstation: 'Mezcladora Planta', qty: 20, time_mins: 15, requires_validation: true },
        { step: 3, name: 'Dosificado, Sellado y Etiquetado', workstation: 'Máquina Empacadora', qty: 20, time_mins: 25, requires_validation: true },
      ]);
      toast.success('Plantilla "Mezcla Frutos Secos + Empaque" aplicada.');
    } else {
      setFormData((prev) => ({ ...prev, quantity: 10, process_loss_percentage: 1 }));
      setChildProcesses([
        { step: 1, name: 'Verificación de Calidad y Lote', workstation: 'Control Calidad', qty: 10, time_mins: 10, requires_validation: true },
        { step: 2, name: 'Reempaque y Colocación de Sellos', workstation: 'Máquina Selladora', qty: 10, time_mins: 15, requires_validation: true },
      ]);
      toast.success('Plantilla "Reempaque y Sellado Directo" aplicada.');
    }
  };
  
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
    const nextIndex = formData.items.length;
    setFormData((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          item_code: '',
          item_name: '',
          qty: 1,
          uom: '',
          stock_qty: 1,
          rate: 0,
          do_not_explode: 0,
          allow_alternative_item: 0,
          include_item_in_manufacturing: 1,
        } as BOMItem,
      ],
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
      
      const processNotes =
        childProcesses.length > 0
          ? `[HIJOS_PROCESO] ${childProcesses
              .map(
                (cp, i) =>
                  `${i + 1}. ${cp.name} (Estación: ${cp.workstation}, Cant: ${cp.qty}, ${cp.time_mins} min${cp.requires_validation ? ', Validación OK' : ''})`,
              )
              .join(' | ')}`
          : '';
      const mergedDescription = [formData.description?.trim(), processNotes]
        .filter(Boolean)
        .join('\n');

      const submitData = {
        ...formData,
        description: mergedDescription,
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

      const response = await productionManagementService.createBOM(submitData);
      
      if (response.success) {
        toast.success(t('common:saved_successfully'));
        router.push('/dashboard/produccion/recetas/listado');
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
      <div className="w-full min-w-0 space-y-3">
        <form onSubmit={handleSubmit} className="space-y-3">
          {/* Encabezado corporativo compacto con acciones rápidas */}
          <div className="flex flex-col justify-between gap-2.5 rounded-xl border border-emerald-950/10 bg-white px-4 py-2.5 shadow-xs dark:bg-card sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <Link href="/dashboard/produccion/recetas/listado">
                <Button type="button" variant="outline" size="sm" className="h-8 gap-1.5 px-2.5 text-xs">
                  <IconArrowLeft className="h-3.5 w-3.5" />
                  {t('common:back')}
                </Button>
              </Link>
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70">
                <IconFileText className="h-4 w-4" />
              </span>
              <div>
                <h1 className="text-base font-bold leading-tight tracking-tight text-foreground">
                  {t('production:bom.new_title')}
                </h1>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <Link href="/dashboard/produccion/recetas/listado">
                <Button type="button" variant="outline" size="sm" className="h-8 px-3 text-xs">
                  {t('common:cancel')}
                </Button>
              </Link>
              <Button
                type="submit"
                size="sm"
                disabled={loading || formData.items.length === 0}
                className="h-8 gap-1.5 bg-emerald-700 px-4 text-xs text-white hover:bg-emerald-800"
              >
                {loading ? (
                  <>
                    <IconLoader className="h-3.5 w-3.5 animate-spin" />
                    {t('common:saving')}
                  </>
                ) : (
                  <>
                    <IconCheck className="h-3.5 w-3.5" />
                    Guardar Receta
                  </>
                )}
              </Button>
            </div>
          </div>

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Cinta única compacta a ancho completo: Información General + Configuración de Producción */}
          <div className="rounded-xl border border-emerald-950/10 bg-white px-4 py-3.5 shadow-xs dark:bg-card">
            {/* Fila 1: Producto, Cantidad, UOM, Empresa, Moneda */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
              <div className="lg:col-span-4 [&_button]:w-full">
                <ItemSelect
                  value={formData.item}
                  onChange={(value, item) => {
                    setFormData((prev) => ({
                      ...prev,
                      item: value,
                      uom: item?.stock_uom || prev.uom,
                      stock_uom: item?.stock_uom || prev.stock_uom,
                      description: item?.item_name || prev.description,
                    }));
                  }}
                  label="Producto Terminado (Ítem)"
                  placeholder={t('common:select_item')}
                  required
                />
              </div>

              <div className="space-y-1.5 lg:col-span-2">
                <Label htmlFor="quantity" className="text-xs font-semibold text-foreground">
                  {t('production:bom.quantity')} <span className="text-red-500">*</span>
                </Label>
                <NumberInput
                  id="quantity"
                  value={formData.quantity}
                  onChange={(value) => setFormData({ ...formData, quantity: value })}
                  decimals={2}
                  className="h-9 w-full bg-white"
                  required
                />
              </div>

              <div className="lg:col-span-2 [&_button]:w-full">
                <UOMSelect
                  value={formData.uom || ''}
                  onChange={(value, uomData) =>
                    setFormData({
                      ...formData,
                      uom: value,
                      must_be_whole_number: uomData?.must_be_whole_number === 1,
                    })
                  }
                  label={t('production:bom.uom')}
                  placeholder={t('common:select_uom')}
                />
              </div>

              <div className="lg:col-span-2 [&_button]:w-full">
                <CompanySelect
                  value={formData.company || ''}
                  onChange={(value) => setFormData({ ...formData, company: value })}
                  label="Empresa"
                  placeholder="Seleccionar..."
                />
              </div>

              <div className="lg:col-span-2 [&_button]:w-full">
                <CurrencySelect
                  value={formData.currency || ''}
                  onChange={(value) => setFormData({ ...formData, currency: value })}
                  label="Moneda"
                  placeholder="Seleccionar..."
                />
              </div>
            </div>

            {/* Fila 2: Lista de Precios, % Merma, Cant. Merma, Descripción */}
            <div className="mt-3 grid grid-cols-1 gap-3 border-t border-emerald-950/10 pt-3 sm:grid-cols-2 lg:grid-cols-12">
              <div className="lg:col-span-3 [&_button]:w-full">
                <PriceListSelect
                  value={formData.buying_price_list || ''}
                  onChange={(value) => setFormData({ ...formData, buying_price_list: value })}
                  label={t('production:bom.price_list')}
                  placeholder={t('common:select_price_list')}
                />
              </div>

              <div className="space-y-1.5 lg:col-span-2">
                <Label
                  htmlFor="process_loss_percentage"
                  className="text-xs font-semibold text-foreground"
                >
                  % Merma
                </Label>
                <NumberInput
                  id="process_loss_percentage"
                  value={formData.process_loss_percentage || 0}
                  onChange={(value) =>
                    setFormData({ ...formData, process_loss_percentage: value })
                  }
                  decimals={2}
                  className="h-9 w-full bg-white"
                />
              </div>

              <div className="space-y-1.5 lg:col-span-2">
                <Label
                  htmlFor="process_loss_qty"
                  className="text-xs font-semibold text-foreground"
                >
                  Cant. Merma
                </Label>
                <NumberInput
                  id="process_loss_qty"
                  value={formData.process_loss_qty || 0}
                  onChange={(value) => setFormData({ ...formData, process_loss_qty: value })}
                  decimals={2}
                  className="h-9 w-full bg-white"
                />
              </div>

              <div className="space-y-1.5 lg:col-span-5">
                <Label htmlFor="description" className="text-xs font-semibold text-foreground">
                  {t('common:description')}
                </Label>
                <Input
                  id="description"
                  value={formData.description || ''}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder={t('common:description_placeholder')}
                  className="h-9 w-full bg-white"
                />
              </div>
            </div>

            {/* Fila 3: Cinta horizontal compacta de opciones */}
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-emerald-950/10 pt-2.5">
              <label
                htmlFor="is_active"
                className="flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground"
              >
                <Checkbox
                  id="is_active"
                  checked={formData.is_active === 1 || formData.is_active === true}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, is_active: checked ? 1 : 0 })
                  }
                />
                <span>{t('production:bom.is_active')}</span>
              </label>

              <label
                htmlFor="is_default"
                className="flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground"
              >
                <Checkbox
                  id="is_default"
                  checked={formData.is_default === 1 || formData.is_default === true}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, is_default: checked ? 1 : 0 })
                  }
                />
                <span>{t('production:bom.is_default')}</span>
              </label>

              <label
                htmlFor="with_operations"
                className="flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground"
              >
                <Checkbox
                  id="with_operations"
                  checked={formData.with_operations === 1 || formData.with_operations === true}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, with_operations: checked ? 1 : 0 })
                  }
                />
                <span>{t('production:bom.with_operations')}</span>
              </label>

              <label
                htmlFor="allow_alternative_item"
                className="flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground"
              >
                <Checkbox
                  id="allow_alternative_item"
                  checked={
                    formData.allow_alternative_item === 1 ||
                    formData.allow_alternative_item === true
                  }
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, allow_alternative_item: checked ? 1 : 0 })
                  }
                />
                <span>{t('production:bom.allow_alternative_item')}</span>
              </label>
            </div>
          </div>

          {/* Sección: Materias Primas — Tarjeta blanca compacta a ancho completo */}
          <div className="rounded-xl border border-emerald-950/10 bg-white shadow-xs dark:bg-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-950/10 px-4 py-2.5">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-foreground">
                  {t('production:bom.section_items')}
                </h2>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                  {formData.items.length} {formData.items.length === 1 ? 'insumo' : 'insumos'}
                </span>
              </div>
              <Button
                type="button"
                onClick={addItem}
                size="sm"
                className="h-8 gap-1.5 bg-emerald-700 px-3 text-xs text-white hover:bg-emerald-800"
              >
                <IconPlus className="h-3.5 w-3.5" /> Agregar Materia Prima
              </Button>
            </div>

            <div className="space-y-2.5 p-3.5">
              {formData.items.length === 0 ? (
                <div className="rounded-lg border border-dashed border-emerald-950/15 bg-muted/20 px-4 py-6 text-center text-xs text-muted-foreground">
                  Aún no has agregado materias primas. Haz clic en <strong>+ Agregar Materia Prima</strong> para añadir los insumos de la receta.
                </div>
              ) : (
                formData.items.map((item, index) => (
                  <div
                    key={index}
                    ref={(el) => {
                      itemRowRefs.current[index] = el;
                    }}
                    className={
                      highlightedIndex === index
                        ? 'rounded-lg border border-emerald-500 bg-emerald-50/30 p-3 shadow-xs ring-2 ring-emerald-400/40 transition-all'
                        : 'rounded-lg border border-emerald-950/10 bg-white p-3 shadow-2xs transition-all'
                    }
                  >
                    {/* Fila compacta principal en 12 columnas */}
                    <div className="grid grid-cols-1 items-end gap-2.5 sm:grid-cols-2 lg:grid-cols-12">
                      <div className="space-y-1 lg:col-span-4 [&_button]:w-full">
                        <Label className="text-[11px] font-semibold text-foreground">
                          Insumo #{index + 1} ({t('production:bom.item_code')}){' '}
                          <span className="text-red-500">*</span>
                        </Label>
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

                      <div className="space-y-1 lg:col-span-1">
                        <Label className="text-[11px] font-semibold text-foreground">
                          Cant. <span className="text-red-500">*</span>
                        </Label>
                        <NumberInput
                          value={item.qty}
                          onChange={(value) => updateItem(index, 'qty', value)}
                          decimals={2}
                          className="h-9 w-full bg-white"
                          required
                        />
                      </div>

                      <div className="space-y-1 lg:col-span-2 [&_button]:w-full">
                        <Label className="text-[11px] font-semibold text-foreground">UOM</Label>
                        <UOMSelect
                          value={item.uom || ''}
                          onChange={(value) => updateItem(index, 'uom', value)}
                          placeholder={t('common:select_uom')}
                        />
                      </div>

                      <div className="space-y-1 lg:col-span-2">
                        <Label className="text-[11px] font-semibold text-foreground">
                          {t('production:bom.rate')}
                        </Label>
                        <NumberInput
                          value={item.rate || 0}
                          onChange={(value) => updateItem(index, 'rate', value)}
                          decimals={2}
                          className="h-9 w-full bg-white"
                        />
                      </div>

                      <div className="space-y-1 lg:col-span-2">
                        <Label className="text-[11px] font-semibold text-foreground">
                          {t('common:description')}
                        </Label>
                        <Input
                          value={item.description || ''}
                          onChange={(e) => updateItem(index, 'description', e.target.value)}
                          placeholder="Nota..."
                          className="h-9 w-full bg-white text-xs"
                        />
                      </div>

                      <div className="flex justify-end lg:col-span-1">
                        <Button
                          type="button"
                          onClick={() => removeItem(index)}
                          variant="outline"
                          size="sm"
                          title="Quitar materia prima"
                          className="h-9 w-9 border-red-300 p-0 text-red-700 hover:bg-red-50"
                        >
                          <IconTrash className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>

                    {/* Opciones compactas en línea */}
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-emerald-950/5 pt-2">
                      <label
                        htmlFor={`do_not_explode_${index}`}
                        className="flex cursor-pointer items-center gap-1.5 text-[11px] text-muted-foreground"
                      >
                        <Checkbox
                          id={`do_not_explode_${index}`}
                          checked={!!item.do_not_explode}
                          onCheckedChange={(checked) =>
                            updateItem(index, 'do_not_explode', checked ? 1 : 0)
                          }
                        />
                        <span>{t('production:bom.do_not_explode')}</span>
                      </label>
                      <label
                        htmlFor={`allow_alt_${index}`}
                        className="flex cursor-pointer items-center gap-1.5 text-[11px] text-muted-foreground"
                      >
                        <Checkbox
                          id={`allow_alt_${index}`}
                          checked={!!item.allow_alternative_item}
                          onCheckedChange={(checked) =>
                            updateItem(index, 'allow_alternative_item', checked ? 1 : 0)
                          }
                        />
                        <span>{t('production:bom.allow_alternative_item')}</span>
                      </label>
                      <label
                        htmlFor={`include_mfg_${index}`}
                        className="flex cursor-pointer items-center gap-1.5 text-[11px] text-muted-foreground"
                      >
                        <Checkbox
                          id={`include_mfg_${index}`}
                          checked={!!item.include_item_in_manufacturing}
                          onCheckedChange={(checked) =>
                            updateItem(index, 'include_item_in_manufacturing', checked ? 1 : 0)
                          }
                        />
                        <span>{t('production:bom.include_item_in_manufacturing')}</span>
                      </label>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Plantilla de Recetas e Hijos de Procesos (Sub-procesos por Estación) */}
          <Card className="rounded-xl border-emerald-950/10 bg-white shadow-xs dark:bg-card">
            <CardHeader className="flex flex-col gap-2 border-b border-emerald-950/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-sm font-semibold text-emerald-950">
                  Plantilla de Receta e Hijos de Procesos (Estaciones)
                </CardTitle>
                <p className="text-[11px] text-muted-foreground">
                  Aplica una plantilla predefinida o configura los sub-procesos hijos, cantidades y validación por estación.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button type="button" size="sm" variant="outline" className="h-8 text-xs" onClick={() => applyRecipeTemplate('TOSTADO_EMPAQUE')}>
                  Tostado + Empaque
                </Button>
                <Button type="button" size="sm" variant="outline" className="h-8 text-xs" onClick={() => applyRecipeTemplate('MEZCLA_FRUTOS')}>
                  Mezcla Frutos Secos
                </Button>
                <Button type="button" size="sm" variant="outline" className="h-8 text-xs" onClick={() => applyRecipeTemplate('REEMPAQUE')}>
                  Reempaque y Sellos
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 p-4">
              {childProcesses.map((cp, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 gap-2 rounded-lg border border-emerald-950/10 bg-slate-50/60 p-2.5 sm:grid-cols-12 sm:items-end"
                >
                  <div className="sm:col-span-4">
                    <Label className="text-[11px]">Hijo / Sub-proceso #{idx + 1}</Label>
                    <Input
                      value={cp.name}
                      onChange={(e) => {
                        const next = [...childProcesses];
                        next[idx] = { ...next[idx], name: e.target.value };
                        setChildProcesses(next);
                      }}
                      placeholder="Ej. Empaque y sellado"
                      className="h-8 bg-white text-xs"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <Label className="text-[11px]">Estación de Trabajo</Label>
                    <Input
                      value={cp.workstation}
                      onChange={(e) => {
                        const next = [...childProcesses];
                        next[idx] = { ...next[idx], workstation: e.target.value };
                        setChildProcesses(next);
                      }}
                      placeholder="Máquina / Estación"
                      className="h-8 bg-white text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label className="text-[11px]">Cantidad</Label>
                    <Input
                      type="number"
                      min={0}
                      value={cp.qty}
                      onChange={(e) => {
                        const next = [...childProcesses];
                        next[idx] = { ...next[idx], qty: Number(e.target.value || 0) };
                        setChildProcesses(next);
                      }}
                      className="h-8 bg-white text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <Label className="text-[11px]">Minutos</Label>
                    <Input
                      type="number"
                      min={1}
                      value={cp.time_mins}
                      onChange={(e) => {
                        const next = [...childProcesses];
                        next[idx] = { ...next[idx], time_mins: Number(e.target.value || 1) };
                        setChildProcesses(next);
                      }}
                      className="h-8 bg-white text-xs"
                    />
                  </div>
                  <div className="flex justify-end sm:col-span-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setChildProcesses(childProcesses.filter((_, i) => i !== idx))}
                      className="h-8 w-8 border-red-200 p-0 text-red-700 hover:bg-red-50"
                    >
                      <IconTrash className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 border-emerald-700/30 text-xs text-emerald-800 hover:bg-emerald-50"
                onClick={() =>
                  setChildProcesses([
                    ...childProcesses,
                    {
                      step: childProcesses.length + 1,
                      name: '',
                      workstation: 'Estación Planta',
                      qty: Number(formData.quantity || 1),
                      time_mins: 15,
                      requires_validation: true,
                    },
                  ])
                }
              >
                <IconPlus className="h-3.5 w-3.5" />
                Agregar Hijo de Proceso
              </Button>
            </CardContent>
          </Card>
        </form>
      </div>
    </PageContainer>
  );
}

