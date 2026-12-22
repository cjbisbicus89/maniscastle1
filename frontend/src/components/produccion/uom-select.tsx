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

const UOM_LABELS_ES: Record<string, string> = {
  Kg: 'Kg — Kilogramo',
  'Nos.': 'Nos. — Unidad',
  Nos: 'Nos — Unidad',
  Unit: 'Unit — Unidad',
  Gram: 'Gram — Gramo',
  Pound: 'Pound — Libra',
  Ounce: 'Ounce — Onza',
  Box: 'Box — Caja',
  Litre: 'Litre — Litro',
  Millilitre: 'Millilitre — Mililitro',
  Milligram: 'Milligram — Miligramo',
  Quintal: 'Quintal — Quintal',
  Set: 'Set — Paquete / Set',
  Pair: 'Pair — Par',
};

const UOM_PRIORITY: string[] = [
  'Kg',
  'Nos.',
  'Nos',
  'Gram',
  'Pound',
  'Box',
  'Ounce',
  'Litre',
  'Millilitre',
  'Quintal',
  'Milligram',
  'Set',
  'Pair',
];

export default function UOMSelect({
  value,
  onChange,
  label,
  placeholder = 'Seleccionar unidad...',
  required = false,
}: UOMSelectProps) {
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
    // Ocultar unidades científicas accidentales salvo que sea el valor actualmente guardado
    const visible = uoms.filter((u) => u.name !== 'Nanohertz' || u.name === value);
    return [...visible].sort((a, b) => {
      const ia = UOM_PRIORITY.indexOf(a.name);
      const ib = UOM_PRIORITY.indexOf(b.name);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return (a.uom_name || a.name).localeCompare(b.uom_name || b.name);
    });
  }, [uoms, value]);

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
          const selectedUom = uoms.find((u) => u.name === val);
          onChange(val, selectedUom);
        }}
        disabled={loading}
      >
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
        <SelectContent className="max-h-[280px] overflow-y-auto">
          {orderedUoms.map((uom) => (
            <SelectItem key={uom.name} value={uom.name}>
              {UOM_LABELS_ES[uom.name] || uom.uom_name || uom.name}
            </SelectItem>
          ))}
          {orderedUoms.length === 0 && !loading && (
            <div className="px-2 py-4 text-center text-sm text-muted-foreground">
              No se encontraron unidades
            </div>
          )}
        </SelectContent>
      </Select>
    </div>
  );
}
