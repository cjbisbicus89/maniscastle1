'use client';

import { useState, useEffect } from 'react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Loader2 } from 'lucide-react';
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
  placeholder = 'Seleccionar ítem...',
  required = false,
  itemGroup,
  isStockItem,
}: ItemSelectProps) {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchItems();
  }, [itemGroup, isStockItem]);

  const fetchItems = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      params.append('limit_page_length', '100');
      params.append('fields', '["item_code","item_name","item_group","stock_uom"]');
      
      if (itemGroup) {
        params.append('item_group', itemGroup);
      }
      if (isStockItem !== undefined) {
        params.append('is_stock_item', isStockItem.toString());
      }

      const res = await fetchClient<Item[]>(`/api/resource/item?${params.toString()}`);
      console.log('Items fetched:', res);
      setItems(res.data || []);
    } catch (error) {
      console.error('Error fetching items:', error);
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  const selectedItem = items.find((item) => item.item_code === value);

  return (
    <div className="space-y-2">
      {label && (
        <Label>
          {label}
          {required && <span className="ml-1 text-red-500">*</span>}
        </Label>
      )}
      <Select
        value={value}
        onValueChange={(val) => {
          const item = items.find((i) => i.item_code === val);
          onChange(val, item);
        }}
      >
        <SelectTrigger>
          {loading ? (
            <div className="flex items-center">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Cargando...
            </div>
          ) : (
            <SelectValue placeholder={placeholder} />
          )}
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.item_code} value={item.item_code}>
              <div className="flex flex-col">
                <span className="font-medium">{item.item_code}</span>
                <span className="text-xs text-muted-foreground">{item.item_name}</span>
              </div>
            </SelectItem>
          ))}
          {items.length === 0 && !loading && (
            <div className="px-2 py-4 text-center text-sm text-muted-foreground">
              No se encontraron ítems
            </div>
          )}
        </SelectContent>
      </Select>
      {selectedItem && (
        <div className="text-xs text-muted-foreground">
          {selectedItem.item_name} - UOM: {selectedItem.stock_uom || 'N/A'}
        </div>
      )}
    </div>
  );
}
