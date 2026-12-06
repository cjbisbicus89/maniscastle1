'use client';

import * as React from 'react';
import { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { formatNumber, parseFormattedNumber } from '@/lib/utils';

export interface NumberInputProps
  extends Omit<React.ComponentProps<'input'>, 'value' | 'onChange' | 'type'> {
  value: number;
  onChange: (value: number) => void;
  decimals?: number;
  align?: 'left' | 'right' | 'center';
  allowNegative?: boolean;
}

const NumberInput = React.forwardRef<HTMLInputElement, NumberInputProps>(
  (
    {
      value,
      onChange,
      decimals = 2,
      align = 'right',
      allowNegative = false,
      className,
      disabled,
      ...props
    },
    ref
  ) => {
    // Estado visual: string formateado con separadores
    const [displayValue, setDisplayValue] = useState(() =>
      value === 0 ? '0' : formatNumber(value, { maximumFractionDigits: decimals })
    );

    // Sincronizar displayValue cuando el valor prop cambia externamente
    useEffect(() => {
      const formatted = value === 0 ? '0' : formatNumber(value, { maximumFractionDigits: decimals });
      setDisplayValue(formatted);
    }, [value, decimals]);

    // Manejo de cambio con sanitización
    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const rawInput = e.target.value;

      // Si no permite negativos y el input empieza con signo menos, limpiar
      if (!allowNegative && rawInput.startsWith('-')) {
        return;
      }

      // Estado visual: mantener el input tal como el usuario lo escribe
      setDisplayValue(rawInput);

      // Estado de datos: sanitizar y convertir a number puro
      const sanitizedValue = parseFormattedNumber(rawInput);
      
      // Si no permite negativos y el valor es negativo, convertir a positivo
      const finalValue = allowNegative ? sanitizedValue : Math.abs(sanitizedValue);
      
      onChange(finalValue);
    };

    // Manejo de blur (al perder foco): formatear visualmente
    const handleBlur = () => {
      const formatted = value === 0 ? '0' : formatNumber(value, { maximumFractionDigits: decimals });
      setDisplayValue(formatted);
    };

    // Manejo de focus: mostrar valor sin formato para edición fácil
    const handleFocus = () => {
      setDisplayValue(value.toString());
    };

    return (
      <input
        type="text"
        ref={ref}
        value={displayValue}
        onChange={handleChange}
        onBlur={handleBlur}
        onFocus={handleFocus}
        disabled={disabled}
        className={cn(
          'file:text-foreground placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground dark:bg-input/30 border-input flex min-h-[44px] w-full min-w-0 rounded-md border bg-transparent px-3 py-1 text-base shadow-xs transition-[color,box-shadow] outline-none file:inline-flex file:h-7 file:border-0 file:bg-transparent file:text-sm file:font-medium disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm',
          'focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]',
          'aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive',
          align === 'right' && 'text-right',
          align === 'center' && 'text-center',
          className
        )}
        {...props}
      />
    );
  }
);

NumberInput.displayName = 'NumberInput';

export { NumberInput };
