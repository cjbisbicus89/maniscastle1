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

interface PriceList {
  name: string;
  price_list_name: string;
  currency?: string;
}

interface PriceListSelectProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  placeholder?: string;
  required?: boolean;
}

export default function PriceListSelect({
  value,
  onChange,
  label,
  placeholder = 'Seleccionar lista de precios...',
  required = false,
}: PriceListSelectProps) {
  const [priceLists, setPriceLists] = useState<PriceList[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchPriceLists();
  }, []);

  const fetchPriceLists = async () => {
    try {
      setLoading(true);
      const res = await fetchClient<PriceList[]>('/api/resource/price-list?limit_page_length=100');
      console.log('Price lists fetched:', res);
      setPriceLists(res.data || []);
    } catch (error) {
      console.error('Error fetching price lists:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-2">
      {label && (
        <Label>
          {label}
          {required && <span className="ml-1 text-red-500">*</span>}
        </Label>
      )}
      <Select value={value} onValueChange={onChange} disabled={loading}>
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
          {priceLists.map((priceList) => (
            <SelectItem key={priceList.name} value={priceList.name}>
              {priceList.price_list_name || priceList.name}
              {priceList.currency && <span className="ml-2 text-muted-foreground">({priceList.currency})</span>}
            </SelectItem>
          ))}
          {priceLists.length === 0 && !loading && (
            <div className="px-2 py-4 text-center text-sm text-muted-foreground">
              No se encontraron listas de precios
            </div>
          )}
        </SelectContent>
      </Select>
    </div>
  );
}
