import React, { useState, useEffect, useCallback } from 'react';
import { Input } from './input';
import { cn } from '@/lib/utils';

interface DebouncedInputProps extends React.ComponentProps<typeof Input> {
  onValueChange?: (value: string) => void;
  debounceMs?: number;
}

export function DebouncedInput({ 
  onValueChange, 
  debounceMs = 300, 
  value: controlledValue,
  ...props 
}: DebouncedInputProps) {
  const [value, setValue] = useState(controlledValue || '');
  const [isPending, setIsPending] = useState(false);

  // Update local state when controlled value changes
  useEffect(() => {
    setValue(controlledValue || '');
  }, [controlledValue]);

  const debouncedCallback = useCallback(
    (newValue: string) => {
      if (onValueChange) {
        onValueChange(newValue);
      }
      setIsPending(false);
    },
    [onValueChange]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      debouncedCallback(String(value));
    }, debounceMs);

    return () => {
      clearTimeout(timer);
    };
  }, [value, debounceMs, debouncedCallback]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setValue(e.target.value);
    setIsPending(true);
  };

  return (
    <div className="relative">
      <Input
        {...props}
        value={value}
        onChange={handleChange}
        className={cn(
          isPending && "animate-pulse",
          props.className
        )}
      />
      {isPending && (
        <div className="absolute right-2 top-1/2 transform -translate-y-1/2">
          <div className="w-2 h-2 bg-blue-500 rounded-full animate-ping" />
        </div>
      )}
    </div>
  );
}
