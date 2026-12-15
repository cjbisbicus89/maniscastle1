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

interface Currency {
  name: string;
  currency_name: string;
  symbol?: string;
}

interface CurrencySelectProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  placeholder?: string;
  required?: boolean;
}

export default function CurrencySelect({
  value,
  onChange,
  label,
  placeholder = 'Seleccionar moneda...',
  required = false,
}: CurrencySelectProps) {
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchCurrencies();
  }, []);

  const fetchCurrencies = async () => {
    try {
      setLoading(true);
      const res = await fetchClient<Currency[]>('/api/resource/currency?limit_page_length=100');
      console.log('Currencies fetched:', res);
      setCurrencies(res.data || []);
    } catch (error) {
      console.error('Error fetching currencies:', error);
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
          {currencies.map((currency) => (
            <SelectItem key={currency.name} value={currency.name}>
              {currency.currency_name || currency.name}
              {currency.symbol && <span className="ml-2 text-muted-foreground">({currency.symbol})</span>}
            </SelectItem>
          ))}
          {currencies.length === 0 && !loading && (
            <div className="px-2 py-4 text-center text-sm text-muted-foreground">
              No se encontraron monedas
            </div>
          )}
        </SelectContent>
      </Select>
    </div>
  );
}
