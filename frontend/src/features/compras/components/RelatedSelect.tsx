'use client';

import { useState, useEffect } from 'react';
import { Label } from '@/components/ui/label';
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
import { Check, ChevronsUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import relatedDataService from '../services/related-data.service';

interface RelatedSelectProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  entityType: 'supplier' | 'item' | 'warehouse' | 'company' | 'purchase-order' | 'purchase-receipt' | 'quality-inspection-template' | 'batch';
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
  const [options, setOptions] = useState<Array<{ name: string; label: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    loadOptions();
  }, [entityType, filters]);

  const loadOptions = async () => {
    try {
      setLoading(true);
      let response;

      switch (entityType) {
        case 'supplier':
          response = await relatedDataService.getSuppliers();
          break;
        case 'item':
          response = await relatedDataService.getItems(filters);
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
          response = await relatedDataService.getBatches(filters?.item_code);
          break;
        default:
          return;
      }

      if (response.success && response.data?.data) {
        const formattedOptions = response.data.data.map((item: any) => {
          let name = item.name;
          let displayLabel;
          
          if (entityType === 'item') {
            const code = item.item_code || item.name;
            const itemName = item.item_name || '';
            displayLabel = itemName ? `${code} - ${itemName}` : code;
            name = code; // Usar el código como valor
          } else if (entityType === 'batch') {
            displayLabel = item.batch_id || item.name;
            name = item.batch_id || item.name;
          } else {
            displayLabel = item.supplier_name || item.item_name || item.warehouse_name || item.company_name || item.template_name || item.name;
          }

          return {
            name: name,
            label: displayLabel,
          };
        });

        // Deduplicación estricta por el campo 'name'
        const uniqueOptions = Array.from(
          new Map(formattedOptions.map(opt => [opt.name, opt])).values()
        );
        
        setOptions(uniqueOptions);
      }
    } catch (error) {
      console.error('Error loading options:', error);
    } finally {
      setLoading(false);
    }
  };

  const selectedOption = options.find((option) => option.name === value);

  if (useCombobox) {
    return (
      <div>
        <Label htmlFor={label}>{label} {required && <span className="text-red-500">*</span>}</Label>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button
              id={label}
              type="button"
              className={cn(
                'w-full justify-between text-left font-normal',
                'border border-gray-300 rounded-md px-3 py-2',
                'hover:bg-accent hover:text-accent-foreground',
                'focus:outline-none focus:ring-2 focus:ring-ring',
                'disabled:cursor-not-allowed disabled:opacity-50',
                className || 'min-h-[44px]'
              )}
              disabled={loading}
            >
              {selectedOption ? selectedOption.label : placeholder}
              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
            </button>
          </PopoverTrigger>
          <PopoverContent 
            className="w-[--radix-popover-trigger-width] p-0 max-h-[400px] overflow-y-auto" 
            align="start"
          >
            <Command className="w-full">
              <CommandInput placeholder={placeholder} />
              <CommandList className="max-h-[300px] overflow-y-auto">
                <CommandEmpty>No se encontraron resultados.</CommandEmpty>
                <CommandGroup>
                  {options.map((option) => (
                    <CommandItem
                      key={option.name}
                      value={option.label}
                      onSelect={() => {
                        onChange(option.name);
                        setOpen(false);
                      }}
                    >
                      <Check
                        className={cn(
                          'mr-2 h-4 w-4',
                          value === option.name ? 'opacity-100' : 'opacity-0'
                        )}
                      />
                      {option.label}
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
      <Label htmlFor={label}>{label} {required && <span className="text-red-500">*</span>}</Label>
      <Select value={value} onValueChange={onChange} disabled={loading} required={required}>
        <SelectTrigger id={label} className={className || 'min-h-[44px]'}>
          <SelectValue placeholder={loading ? 'Cargando...' : placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.name} value={option.name}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
