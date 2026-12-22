'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Loader2 } from 'lucide-react';
import relatedDataService from '@/features/produccion/services/related-data.service';

interface Currency {
  name: string;
  currency_name?: string;
  symbol?: string;
}

interface CurrencySelectProps {
  value: string;
  onChange: (value: string) => void;
  label?: string;
  placeholder?: string;
  required?: boolean;
}

const CURRENCY_LABELS_ES: Record<string, string> = {
  COP: 'COP ($) — Peso Colombiano',
  USD: 'USD ($) — Dólar',
  EUR: 'EUR (€) — Euro',
};

const CURRENCY_PRIORITY = ['COP', 'USD', 'EUR'];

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
    let active = true;
    (async () => {
      try {
        setLoading(true);
        const res = await relatedDataService.getCurrencies();
        const rows: Currency[] = Array.isArray((res?.data as any)?.data)
          ? (res.data as any).data
          : Array.isArray(res?.data)
            ? (res.data as any)
            : [];
        if (active) setCurrencies(rows);
      } catch (error) {
        console.error('Error fetching currencies:', error);
        if (active) setCurrencies([]);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const orderedCurrencies = useMemo(() => {
    return [...currencies].sort((a, b) => {
      const ia = CURRENCY_PRIORITY.indexOf(a.name);
      const ib = CURRENCY_PRIORITY.indexOf(b.name);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.name.localeCompare(b.name);
    });
  }, [currencies]);

  return (
    <div className="space-y-1.5">
      {label && (
        <Label className="text-xs font-semibold text-foreground">
          {label}
          {required && <span className="ml-1 text-red-500">*</span>}
        </Label>
      )}
      <Select value={value} onValueChange={onChange} disabled={loading}>
        <SelectTrigger className="h-9 w-full bg-white">
          {loading ? (
            <div className="flex items-center">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Cargando...
            </div>
          ) : (
            <SelectValue placeholder={placeholder} />
          )}
        </SelectTrigger>
        <SelectContent className="max-h-[260px] overflow-y-auto">
          {orderedCurrencies.map((currency) => (
            <SelectItem key={currency.name} value={currency.name}>
              {CURRENCY_LABELS_ES[currency.name] ||
                `${currency.currency_name || currency.name}${currency.symbol ? ` (${currency.symbol})` : ''}`}
            </SelectItem>
          ))}
          {orderedCurrencies.length === 0 && !loading && (
            <div className="px-2 py-4 text-center text-sm text-muted-foreground">
              No se encontraron monedas
            </div>
          )}
        </SelectContent>
      </Select>
    </div>
  );
}
