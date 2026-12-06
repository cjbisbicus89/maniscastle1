'use client';

import * as React from 'react';
import { TableCell } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { formatNumber } from '@/lib/utils';

export interface FormattedTableCellProps
  extends React.ComponentProps<typeof TableCell> {
  value: number | string | null | undefined;
  decimals?: number;
  align?: 'left' | 'right' | 'center';
  fallback?: string;
  locale?: string;
}

const FormattedTableCell = React.forwardRef<HTMLTableCellElement, FormattedTableCellProps>(
  (
    {
      value,
      decimals = 2,
      align = 'right',
      fallback = '-',
      locale = 'es-CO',
      className,
      children,
      ...props
    },
    ref
  ) => {
    const formattedValue = formatNumber(value, {
      maximumFractionDigits: decimals,
      fallback,
      locale
    });

    return (
      <TableCell
        ref={ref}
        className={cn(
          align === 'right' && 'text-right',
          align === 'center' && 'text-center',
          className
        )}
        {...props}
      >
        {children || formattedValue}
      </TableCell>
    );
  }
);

FormattedTableCell.displayName = 'FormattedTableCell';

export { FormattedTableCell };
