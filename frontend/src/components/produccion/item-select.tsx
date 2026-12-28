'use client';

import { useState, useEffect } from 'react';
import { Label } from '@/components/ui/label';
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
import { Check, ChevronsUpDown, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { fetchClient } from '@/lib/api/fetch-client';

interface Item {
  item_code: string;
  item_name: string;
  item_group?: string;
  stock_uom?: string;
}

interface ItemSelectProps {
  value: string;
  onChange: (value: string, item?: Item) => void;
  label?: string;
  placeholder?: string;
  required?: boolean;
  itemGroup?: string;
  isStockItem?: boolean;
}

export default function ItemSelect({
  value,
  onChange,
  label,
  placeholder = 'Seleccionar o buscar producto...',
  required = false,
  itemGroup,
  isStockItem,
}: ItemSelectProps) {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    fetchItems();
  }, [itemGroup, isStockItem]);

  const fetchItems = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      params.append('limit_page_length', '500');
      params.append('fields', '["item_code","item_name","item_group","stock_uom"]');

      if (itemGroup) {
        params.append('item_group', itemGroup);
      }
      if (isStockItem !== undefined) {
        params.append('is_stock_item', isStockItem.toString());
      }

      const res = await fetchClient<any>(`/api/resource/item?${params.toString()}`);
      const list = Array.isArray(res?.data?.data)
        ? res.data.data
        : Array.isArray(res?.data)
          ? res.data
          : [];
      setItems(list);
    } catch (error) {
      console.error('Error fetching items:', error);
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  const selectedItem = items.find((item) => item.item_code === value);

  return (
    <div className='space-y-1.5'>
      {label && (
        <Label>
          {label}
          {required && <span className='ml-1 text-red-500'>*</span>}
        </Label>
      )}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type='button'
            disabled={loading}
            className={cn(
              'flex h-10 w-full items-center justify-between gap-2 rounded-md border border-input bg-white px-3 py-2 text-left text-xs font-normal transition-colors',
              'hover:bg-accent/50 focus:outline-none focus:ring-2 focus:ring-ring',
              'disabled:cursor-not-allowed disabled:opacity-50',
            )}
          >
            {loading ? (
              <span className='flex items-center text-muted-foreground'>
                <Loader2 className='mr-2 h-3.5 w-3.5 animate-spin' />
                Cargando productos...
              </span>
            ) : (
              <span className={cn('truncate', !selectedItem && 'text-muted-foreground')}>
                {selectedItem
                  ? `${selectedItem.item_code} — ${selectedItem.item_name}`
                  : value || placeholder}
              </span>
            )}
            <ChevronsUpDown className='h-4 w-4 shrink-0 opacity-50' />
          </button>
        </PopoverTrigger>
        <PopoverContent
          className='max-h-[400px] min-w-[300px] w-[--radix-popover-trigger-width] overflow-y-auto p-0'
          align='start'
        >
          <Command className='w-full'>
            <CommandInput
              placeholder='Escribir código SKU o nombre del producto...'
              className='h-9 text-xs'
            />
            <CommandList className='max-h-[300px] overflow-y-auto'>
              <CommandEmpty className='py-4 text-center text-xs text-muted-foreground'>
                No se encontraron productos.
              </CommandEmpty>
              <CommandGroup>
                {items.map((item) => (
                  <CommandItem
                    key={item.item_code}
                    value={`${item.item_code} ${item.item_name} ${item.item_group || ''}`}
                    onSelect={() => {
                      onChange(item.item_code, item);
                      setOpen(false);
                    }}
                    className='flex items-center gap-2 text-xs'
                  >
                    <Check
                      className={cn(
                        'h-3.5 w-3.5 shrink-0 text-emerald-700',
                        value === item.item_code ? 'opacity-100' : 'opacity-0',
                      )}
                    />
                    <div className='flex min-w-0 flex-col'>
                      <span className='truncate font-semibold text-foreground'>
                        {item.item_name}
                      </span>
                      <span className='truncate font-mono text-[11px] text-muted-foreground'>
                        {item.item_code}
                        {item.stock_uom ? ` · ${item.stock_uom}` : ''}
                      </span>
                    </div>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {selectedItem && (
        <div className='text-[11px] text-muted-foreground'>
          {selectedItem.item_name} · UOM: {selectedItem.stock_uom || 'N/A'}
        </div>
      )}
    </div>
  );
}
