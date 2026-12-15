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
    fetchUOMs();
  }, []);

  const fetchUOMs = async () => {
    try {
      setLoading(true);
      const response = await relatedDataService.getUOMs();
      if (response.success && response.data) {
        // En RelatedDataService, los listados vienen como { data: [...] }
        setUoms((response.data as any).data || []);
      }
    } catch (error) {
      console.error('Error fetching UOMs via service:', error);
      setUoms([]);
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
      <Select 
        value={value} 
        onValueChange={(val) => {
          const selectedUom = uoms.find(u => u.name === val);
          onChange(val, selectedUom);
        }} 
        disabled={loading}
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
          {uoms.map((uom) => (
            <SelectItem key={uom.name} value={uom.name}>
              {uom.uom_name || uom.name}
            </SelectItem>
          ))}
          {uoms.length === 0 && !loading && (
            <div className="px-2 py-4 text-center text-sm text-muted-foreground">
              No se encontraron unidades
            </div>
          )}
        </SelectContent>
      </Select>
    </div>
  );
}
