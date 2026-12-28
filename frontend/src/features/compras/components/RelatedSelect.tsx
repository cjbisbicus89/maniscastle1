'use client';

import { useState, useEffect, useCallback } from 'react';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Check, ChevronsUpDown, Plus, Loader2, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import relatedDataService from '../services/related-data.service';
import purchaseManagementService from '../services/purchase-management.service';

interface RelatedSelectProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  entityType:
    | 'supplier'
    | 'item'
    | 'warehouse'
    | 'company'
    | 'purchase-order'
    | 'purchase-receipt'
    | 'quality-inspection-template'
    | 'batch';
  placeholder?: string;
  required?: boolean;
  filters?: { item_group?: string; item_code?: string };
  useCombobox?: boolean;
  className?: string;
}

export default function RelatedSelect({
  label,
  value,
  onChange,
  entityType,
  placeholder = 'Seleccionar...',
  required = false,
  filters,
  useCombobox = false,
  className = '',
}: RelatedSelectProps) {
  const [options, setOptions] = useState<Array<{ name: string; label: string; meta?: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  // Estado para creación rápida de Lote (cuando entityType === 'batch')
  const [creatingBatch, setCreatingBatch] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newBatchId, setNewBatchId] = useState('');
  const [newExpiryDate, setNewExpiryDate] = useState('');

  const itemCodeFilter = filters?.item_code || '';
  const itemGroupFilter = filters?.item_group || '';

  const loadOptions = useCallback(async () => {
    try {
      setLoading(true);
      let response;

      switch (entityType) {
        case 'supplier':
          response = await relatedDataService.getSuppliers();
          break;
        case 'item':
          response = await relatedDataService.getItems(
            itemGroupFilter ? { item_group: itemGroupFilter } : undefined,
          );
          break;
        case 'warehouse':
          response = await relatedDataService.getWarehouses();
          break;
        case 'company':
          response = await relatedDataService.getCompanies();
          break;
        case 'purchase-order':
          response = await relatedDataService.getPurchaseOrders();
          break;
        case 'purchase-receipt':
          response = await relatedDataService.getPurchaseReceipts();
          break;
        case 'quality-inspection-template':
          response = await relatedDataService.getQualityInspectionTemplates();
          break;
        case 'batch':
          if (!itemCodeFilter) {
            setOptions([]);
            setLoading(false);
            return;
          }
          response = await relatedDataService.getBatches(itemCodeFilter);
          break;
        default:
          return;
      }

      if (response.success && response.data?.data) {
        const formattedOptions = response.data.data.map((item: any) => {
          let name = item.name;
          let displayLabel;
          let meta: string | undefined;

          if (entityType === 'item') {
            const code = item.item_code || item.name;
            const itemName = item.item_name || '';
            displayLabel = itemName ? `${code} - ${itemName}` : code;
            name = code;
          } else if (entityType === 'batch') {
            displayLabel = item.batch_id || item.name;
            name = item.batch_id || item.name;
            const parts: string[] = [];
            if (typeof item.batch_qty === 'number') parts.push(`Stock: ${item.batch_qty}`);
            if (item.expiry_date) parts.push(`Vence: ${item.expiry_date}`);
            meta = parts.join(' · ') || undefined;
          } else if (entityType === 'purchase-order' || entityType === 'purchase-receipt') {
            displayLabel = item.supplier_name ? `${item.name} — ${item.supplier_name}` : item.name;
          } else if (entityType === 'company') {
            const rawCompany = item.company_name || item.name || '';
            displayLabel =
              rawCompany.trim().toLowerCase() === 'manis castle'
                ? "Mani's Castle"
                : rawCompany;
          } else {
            displayLabel =
              item.supplier_name ||
              item.item_name ||
              item.warehouse_name ||
              item.company_name ||
              item.template_name ||
              item.name;
          }

          return { name, label: displayLabel, meta };
        });

        const uniqueOptions = Array.from(
          new Map(formattedOptions.map((opt) => [opt.name, opt])).values(),
        );

        setOptions(uniqueOptions);
      } else {
        setOptions([]);
      }
    } catch (error) {
      console.error('Error loading options:', error);
      setOptions([]);
    } finally {
      setLoading(false);
    }
  }, [entityType, itemCodeFilter, itemGroupFilter]);

  useEffect(() => {
    loadOptions();
  }, [loadOptions]);

  const openQuickBatchCreate = () => {
    const today = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const prefix = (itemCodeFilter || 'LOTE').replace(/[^A-Za-z0-9-_]/g, '').slice(0, 18);
    setNewBatchId(`${prefix}-${today}`);
    setNewExpiryDate('');
    setShowCreateForm(true);
  };

  const handleQuickCreateBatch = async () => {
    if (!itemCodeFilter) {
      toast.error('Primero selecciona el Código de Ítem.');
      return;
    }
    const cleanId = newBatchId.trim();
    if (!cleanId) {
      toast.error('Ingresa un código de lote válido.');
      return;
    }

    setCreatingBatch(true);
    try {
      const payload: any = {
        batch_id: cleanId,
        item: itemCodeFilter,
        manufacturing_date: new Date().toISOString().slice(0, 10),
      };
      if (newExpiryDate.trim()) {
        payload.expiry_date = newExpiryDate.trim();
      }
      const res = await purchaseManagementService.createBatch(payload);
      const createdName = res?.data?.batch_id || res?.data?.name || cleanId;
      toast.success(`Lote ${createdName} creado y asignado.`);
      await loadOptions();
      onChange(createdName);
      setShowCreateForm(false);
      setOpen(false);
    } catch (err: any) {
      toast.error(err?.message || 'No se pudo crear el lote en el sistema.');
    } finally {
      setCreatingBatch(false);
    }
  };

  const selectedOption = options.find((option) => option.name === value);

  // Selector especializado para Lotes: buscar existente o crear nuevo lote en 1 clic
  if (entityType === 'batch') {
    return (
      <div className='space-y-1'>
        <Label htmlFor={label} className='text-[11px] font-medium'>
          {label} {required && <span className='text-red-500'>*</span>}
        </Label>
        <Popover
          open={open}
          onOpenChange={(nextOpen) => {
            setOpen(nextOpen);
            if (!nextOpen) setShowCreateForm(false);
          }}
        >
          <PopoverTrigger asChild>
            <button
              id={label}
              type='button'
              className={cn(
                'flex w-full items-center justify-between gap-2 rounded-md border border-input bg-white px-3 py-2 text-left text-xs font-normal transition-colors',
                'hover:bg-accent/50 focus:outline-none focus:ring-2 focus:ring-ring',
                'disabled:cursor-not-allowed disabled:opacity-50',
                className || 'h-9',
              )}
              disabled={loading}
            >
              <span className={cn('truncate', !value && 'text-muted-foreground')}>
                {loading
                  ? 'Cargando lotes...'
                  : selectedOption?.label || value || placeholder}
              </span>
              <span className='flex shrink-0 items-center gap-1'>
                {value && (
                  <span
                    role='button'
                    tabIndex={-1}
                    title='Limpiar lote'
                    onClick={(e) => {
                      e.stopPropagation();
                      onChange('');
                    }}
                    className='rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground'
                  >
                    <X className='h-3 w-3' />
                  </span>
                )}
                <ChevronsUpDown className='h-3.5 w-3.5 opacity-50' />
              </span>
            </button>
          </PopoverTrigger>
          <PopoverContent className='w-72 p-0' align='start'>
            {!itemCodeFilter ? (
              <div className='p-3 text-center text-xs text-muted-foreground'>
                Selecciona primero un <strong>Código de Ítem</strong> para ver o crear lotes.
              </div>
            ) : showCreateForm ? (
              <div className='space-y-2.5 p-3'>
                <div className='flex items-center justify-between border-b pb-1.5'>
                  <span className='text-xs font-semibold text-emerald-900'>
                    Crear lote para {itemCodeFilter}
                  </span>
                  <button
                    type='button'
                    onClick={() => setShowCreateForm(false)}
                    className='text-muted-foreground hover:text-foreground'
                  >
                    <X className='h-3.5 w-3.5' />
                  </button>
                </div>
                <div className='space-y-1'>
                  <Label className='text-[11px]'>Código de Lote *</Label>
                  <Input
                    value={newBatchId}
                    onChange={(e) => setNewBatchId(e.target.value)}
                    placeholder='Ej. ARA-002-20261215'
                    className='h-8 font-mono text-xs'
                  />
                </div>
                <div className='space-y-1'>
                  <Label className='text-[11px]'>Fecha de Vencimiento (opcional)</Label>
                  <Input
                    type='date'
                    value={newExpiryDate}
                    onChange={(e) => setNewExpiryDate(e.target.value)}
                    className='h-8 text-xs'
                  />
                </div>
                <div className='flex justify-end gap-1.5 pt-1'>
                  <Button
                    type='button'
                    variant='ghost'
                    size='sm'
                    className='h-7 px-2 text-xs'
                    onClick={() => setShowCreateForm(false)}
                    disabled={creatingBatch}
                  >
                    Cancelar
                  </Button>
                  <Button
                    type='button'
                    size='sm'
                    className='h-7 gap-1 bg-emerald-700 px-2.5 text-xs text-white hover:bg-emerald-800'
                    onClick={handleQuickCreateBatch}
                    disabled={creatingBatch}
                  >
                    {creatingBatch ? (
                      <Loader2 className='h-3 w-3 animate-spin' />
                    ) : (
                      <Plus className='h-3 w-3' />
                    )}
                    {creatingBatch ? 'Creando...' : 'Crear y asignar'}
                  </Button>
                </div>
              </div>
            ) : (
              <Command className='w-full'>
                <CommandInput placeholder='Buscar lote...' className='h-8 text-xs' />
                <CommandList className='max-h-56 overflow-y-auto'>
                  <CommandEmpty className='py-4 text-center text-xs text-muted-foreground'>
                    No hay lotes registrados para <strong>{itemCodeFilter}</strong>.
                  </CommandEmpty>
                  {options.length > 0 && (
                    <CommandGroup heading={`Lotes de ${itemCodeFilter}`}>
                      {options.map((option) => (
                        <CommandItem
                          key={option.name}
                          value={option.label}
                          onSelect={() => {
                            onChange(option.name);
                            setOpen(false);
                          }}
                          className='flex items-center justify-between text-xs'
                        >
                          <div className='flex items-center gap-1.5 truncate'>
                            <Check
                              className={cn(
                                'h-3.5 w-3.5 shrink-0 text-emerald-700',
                                value === option.name ? 'opacity-100' : 'opacity-0',
                              )}
                            />
                            <span className='truncate font-mono font-medium'>{option.label}</span>
                          </div>
                          {option.meta && (
                            <span className='ml-2 shrink-0 text-[10px] text-muted-foreground'>
                              {option.meta}
                            </span>
                          )}
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  )}
                </CommandList>
                <div className='border-t bg-muted/20 p-1.5'>
                  <Button
                    type='button'
                    size='sm'
                    variant='outline'
                    onClick={openQuickBatchCreate}
                    className='h-8 w-full justify-center gap-1.5 border-emerald-300 bg-white text-xs font-medium text-emerald-800 hover:bg-emerald-50'
                  >
                    <Plus className='h-3.5 w-3.5' />
                    Crear nuevo lote para {itemCodeFilter}
                  </Button>
                </div>
              </Command>
            )}
          </PopoverContent>
        </Popover>
      </div>
    );
  }

  const effectiveCombobox =
    useCombobox ||
    entityType === 'item' ||
    entityType === 'supplier' ||
    entityType === 'warehouse';

  if (effectiveCombobox) {
    return (
      <div className='space-y-1'>
        {label && (
          <Label htmlFor={label} className='text-[11px] font-medium'>
            {label} {required && <span className='text-red-500'>*</span>}
          </Label>
        )}
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button
              id={label}
              type='button'
              className={cn(
                'flex w-full items-center justify-between gap-2 rounded-md border border-input bg-white px-3 py-2 text-left text-xs font-normal transition-colors',
                'hover:bg-accent/50 focus:outline-none focus:ring-2 focus:ring-ring',
                'disabled:cursor-not-allowed disabled:opacity-50',
                className || 'h-9',
              )}
              disabled={loading}
            >
              <span className={cn('truncate', !selectedOption && 'text-muted-foreground')}>
                {loading
                  ? 'Cargando...'
                  : selectedOption
                    ? selectedOption.label
                    : placeholder}
              </span>
              <ChevronsUpDown className='ml-1 h-3.5 w-3.5 shrink-0 opacity-50' />
            </button>
          </PopoverTrigger>
          <PopoverContent
            className='max-h-[400px] min-w-[280px] w-[--radix-popover-trigger-width] overflow-y-auto p-0'
            align='start'
          >
            <Command className='w-full'>
              <CommandInput
                placeholder={
                  entityType === 'item'
                    ? 'Escribir SKU o nombre del producto...'
                    : `Buscar ${label?.toLowerCase() || ''}...`
                }
                className='h-9 text-xs'
              />
              <CommandList className='max-h-[300px] overflow-y-auto'>
                <CommandEmpty className='py-4 text-center text-xs text-muted-foreground'>
                  No se encontraron resultados.
                </CommandEmpty>
                <CommandGroup>
                  {options.map((option) => (
                    <CommandItem
                      key={option.name}
                      value={`${option.name} ${option.label}`}
                      onSelect={() => {
                        onChange(option.name);
                        setOpen(false);
                      }}
                      className='text-xs'
                    >
                      <Check
                        className={cn(
                          'mr-2 h-3.5 w-3.5 shrink-0 text-emerald-700',
                          value === option.name ? 'opacity-100' : 'opacity-0',
                        )}
                      />
                      <span className='truncate'>{option.label}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </div>
    );
  }

  return (
    <div>
      <Label htmlFor={label}>
        {label} {required && <span className='text-red-500'>*</span>}
      </Label>
      <Select value={value} onValueChange={onChange} disabled={loading} required={required}>
        <SelectTrigger id={label} className={className || 'min-h-[44px]'}>
          <SelectValue placeholder={loading ? 'Cargando...' : placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.length === 0 ? (
            <div className='px-3 py-2 text-xs text-muted-foreground'>Sin opciones disponibles</div>
          ) : (
            options.map((option) => (
              <SelectItem key={option.name} value={option.name}>
                {option.label}
              </SelectItem>
            ))
          )}
        </SelectContent>
      </Select>
    </div>
  );
}
