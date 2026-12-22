'use client';

import React from 'react';
import { Button } from '@/components/ui/button';
import { IconChevronDown, IconChevronUp, IconFilter, IconX } from '@tabler/icons-react';

interface FilterToggleButtonProps {
  open: boolean;
  onToggle: () => void;
  activeCount?: number;
  hasSearch?: boolean;
  onClear?: () => void;
  label?: string;
  clearLabel?: string;
}

/**
 * Botón corporativo estándar para mostrar/ocultar la bandeja de filtros
 * en todos los listados del ERP. Muestra badge verde con el conteo de filtros activos
 * y botón Limpiar siempre visible para resetear búsqueda y filtros en 1 clic.
 */
export function FilterToggleButton({
  open,
  onToggle,
  activeCount = 0,
  hasSearch = false,
  onClear,
  label = 'Filtros',
  clearLabel = 'Limpiar',
}: FilterToggleButtonProps) {
  const canClear = activeCount > 0 || hasSearch;

  return (
    <div className='flex shrink-0 items-center gap-1.5'>
      <Button
        type='button'
        variant='outline'
        size='sm'
        onClick={onToggle}
        aria-expanded={open}
        className={`h-9 gap-1.5 whitespace-nowrap px-3 text-xs font-medium transition-colors ${
          open || activeCount > 0
            ? 'border-emerald-700/40 bg-emerald-50/70 text-emerald-900 hover:bg-emerald-100/70'
            : 'border-emerald-950/15 bg-white text-slate-700 hover:bg-slate-50'
        }`}
      >
        <IconFilter className='h-3.5 w-3.5 text-emerald-700' />
        <span>{label}</span>
        {activeCount > 0 && (
          <span className='inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-emerald-700 px-1 text-[10px] font-bold text-white'>
            {activeCount}
          </span>
        )}
        {open ? (
          <IconChevronUp className='h-3.5 w-3.5 opacity-70' />
        ) : (
          <IconChevronDown className='h-3.5 w-3.5 opacity-70' />
        )}
      </Button>

      {onClear && (
        <Button
          type='button'
          variant='outline'
          size='sm'
          disabled={!canClear}
          onClick={onClear}
          title={clearLabel}
          className={`h-9 gap-1 whitespace-nowrap px-2.5 text-xs transition-colors ${
            canClear
              ? 'border-emerald-950/15 bg-white text-slate-700 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700'
              : 'border-slate-200 bg-slate-50/60 text-slate-400'
          }`}
        >
          <IconX className='h-3.5 w-3.5' />
          <span className='hidden sm:inline'>{clearLabel}</span>
        </Button>
      )}
    </div>
  );
}
