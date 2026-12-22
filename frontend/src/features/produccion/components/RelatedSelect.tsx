'use client';

import { useState, useEffect, useMemo } from 'react';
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
  entityType:
    | 'item'
    | 'warehouse'
    | 'company'
    | 'work-order'
    | 'bom'
    | 'workstation'
    | 'operation'
    | 'employee'
    | 'batch';
  placeholder?: string;
  required?: boolean;
  filters?: { item_group?: string; item?: string; has_batch_no?: number };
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

  const filterKey = useMemo(() => JSON.stringify(filters || {}), [filters]);

  useEffect(() => {
    let active = true;

    const loadOptions = async () => {
      try {
        setLoading(true);
        const parsedFilters = filterKey !== '{}' ? JSON.parse(filterKey) : undefined;
        let response: any;

        switch (entityType) {
          case 'item':
            response = await relatedDataService.getItems(parsedFilters);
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
            response = await relatedDataService.getBatches(parsedFilters);
            break;
          default:
            return;
        }

        const rows: any[] = Array.isArray(response?.data?.data)
          ? response.data.data
          : Array.isArray(response?.data)
            ? response.data
            : [];

        if (active) {
          const sortedRows =
            entityType === 'item'
              ? [...rows].sort((a, b) => Number(b.has_batch_no || 0) - Number(a.has_batch_no || 0))
              : rows;

          const formattedOptions = sortedRows.map((item: any) => {
            if (entityType === 'item') {
              const title = item.item_name && item.item_name !== item.name
                ? `${item.name} — ${item.item_name}`
                : item.name;
              return { name: item.name, label: title };
            }
            if (entityType === 'bom') {
              return {
                name: item.name,
                label: `${item.name} — ${item.item_name || item.item || item.name}`,
              };
            }
            if (entityType === 'work-order') {
              return {
                name: item.name,
                label: `${item.name} — ${item.item_name || item.production_item || ''}`,
              };
            }
            if (entityType === 'batch') {
              return {
                name: item.name,
                label: item.item_name
                  ? `${item.name} — ${item.item_name}`
                  : item.batch_id || item.name,
              };
            }
            return {
              name: item.name,
              label:
                item.warehouse_name ||
                item.company_name ||
                item.workstation_name ||
                item.operation_name ||
                item.employee_name ||
                item.name,
            };
          });
          setOptions(formattedOptions);
        }
      } catch (error) {
        console.error('Error loading options:', error);
        if (active) setOptions([]);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadOptions();
    return () => {
      active = false;
    };
  }, [entityType, filterKey]);

  const cleanLabel = label ? label.replace(/\s*\*$/, '') : '';

  return (
    <div>
      {label && (
        <Label htmlFor={label} className='mb-1.5 block text-xs font-semibold text-foreground'>
          {cleanLabel} {required && <span className='text-red-500'>*</span>}
        </Label>
      )}
      <Select value={value || undefined} onValueChange={onChange} disabled={loading} required={required}>
        <SelectTrigger id={label} className={className || 'h-9 w-full bg-white'}>
          <SelectValue placeholder={loading ? 'Cargando opciones...' : placeholder} />
        </SelectTrigger>
        <SelectContent className='max-h-[300px] overflow-y-auto'>
          {options.length === 0 ? (
            <div className='px-3 py-2 text-xs text-muted-foreground'>
              {loading ? 'Cargando...' : 'No hay opciones disponibles'}
            </div>
          ) : (
            options.map((option) => (
              <SelectItem key={option.name} value={option.name}>
                {option.label}
              </SelectItem>
            ))
          )}
        </SelectContent>
      </Select>
    </div>
  );
}
