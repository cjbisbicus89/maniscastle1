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
import { useAppLanguage } from '@/components/ui/i18n-provider';
import { filterAndSortUomCodes, formatUomLabel } from '@/lib/uoms';

export interface UOM {
  name: string;
  uom_name: string;
  must_be_whole_number?: number;
}

interface UOMSelectProps {
  value: string;
  onChange: (value: string, uomData?: UOM) => void;
  label?: string;
  placeholder?: string;
  required?: boolean;
}

export default function UOMSelect({
  value,
  onChange,
  label,
  placeholder,
  required = false,
}: UOMSelectProps) {
  const { language } = useAppLanguage();
  const [uoms, setUoms] = useState<UOM[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        setLoading(true);
        const response = await relatedDataService.getUOMs();
        if (active && response.success && response.data) {
          const rows: UOM[] = (response.data as any).data || [];
          setUoms(rows);
        }
      } catch (error) {
        console.error('Error fetching UOMs via service:', error);
        if (active) setUoms([]);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const orderedUoms = useMemo(() => {
    const codes = filterAndSortUomCodes(
      uoms.map((u) => u.name),
      value,
    );
    const byName = new Map(uoms.map((u) => [u.name, u]));
    return codes.map((code) => byName.get(code) || { name: code, uom_name: code });
  }, [uoms, value]);

  const resolvedPlaceholder =
    placeholder || (language === 'en' ? 'Select unit...' : 'Seleccionar unidad...');

  return (
    <div className="space-y-1.5">
      {label && (
        <Label className="text-xs font-semibold text-foreground">
          {label}
          {required && <span className="ml-1 text-red-500">*</span>}
        </Label>
      )}
      <Select
        value={value}
        onValueChange={(val) => {
          const selectedUom = orderedUoms.find((u) => u.name === val);
          onChange(val, selectedUom);
        }}
        disabled={loading}
      >
        <SelectTrigger className="h-9 bg-white text-xs">
          {loading ? (
            <span className="flex items-center gap-1.5 text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {language === 'en' ? 'Loading...' : 'Cargando...'}
            </span>
          ) : (
            <SelectValue placeholder={resolvedPlaceholder} />
          )}
        </SelectTrigger>
        <SelectContent>
          {orderedUoms.map((uom) => (
            <SelectItem key={uom.name} value={uom.name} className="text-xs">
              {formatUomLabel(uom.name, language)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
