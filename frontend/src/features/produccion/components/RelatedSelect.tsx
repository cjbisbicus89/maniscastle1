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
import relatedDataService from '../services/related-data.service';

interface RelatedSelectProps {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  entityType: 'item' | 'warehouse' | 'company' | 'work-order' | 'bom' | 'workstation' | 'operation' | 'employee' | 'batch';
  placeholder?: string;
  required?: boolean;
  filters?: { item_group?: string; item?: string };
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
  className,
}: RelatedSelectProps) {
  const [options, setOptions] = useState<Array<{ name: string; label: string }>>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadOptions();
  }, [entityType, filters]);

  const loadOptions = async () => {
    try {
      setLoading(true);
      let response;

      switch (entityType) {
        case 'item':
          response = await relatedDataService.getItems(filters);
          break;
        case 'warehouse':
          response = await relatedDataService.getWarehouses();
          break;
        case 'company':
          response = await relatedDataService.getCompanies();
          break;
        case 'work-order':
          response = await relatedDataService.getWorkOrders();
          break;
        case 'bom':
          response = await relatedDataService.getBOMs();
          break;
        case 'workstation':
          response = await relatedDataService.getWorkstations();
          break;
        case 'operation':
          response = await relatedDataService.getOperations();
          break;
        case 'employee':
          response = await relatedDataService.getEmployees();
          break;
        case 'batch':
          response = await relatedDataService.getBatches(filters);
          break;
        default:
          return;
      }

      if (response.success && response.data?.data) {
        const formattedOptions = response.data.data.map((item: any) => ({
          name: item.name,
          label: entityType === 'bom' 
            ? `${item.name} - ${item.item_name || item.name}`
            : item.item_name || item.warehouse_name || item.company_name || item.workstation_name || item.operation_name || item.employee_name || item.batch_id || item.name,
        }));
        setOptions(formattedOptions);
      }
    } catch (error) {
      console.error('Error loading options:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      {label && <Label htmlFor={label}>{label} {required && <span className="text-red-500">*</span>}</Label>}
      <Select value={value} onValueChange={onChange} disabled={loading} required={required}>
        <SelectTrigger id={label} className={className}>
          <SelectValue placeholder={loading ? 'Cargando...' : placeholder} />
        </SelectTrigger>
        <SelectContent className="max-h-[300px] overflow-y-auto">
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
