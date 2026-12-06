import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const brandedButtonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-all duration-300 disabled:pointer-events-none disabled:opacity-50 shadow-md hover:shadow-lg",
  {
    variants: {
      variant: {
        primary: 'bg-green-600 text-white shadow-green-200 hover:bg-green-700 hover:shadow-green-300',
        secondary: 'bg-amber-700 text-white shadow-amber-200 hover:bg-amber-800 hover:shadow-amber-300',
        accent: 'bg-orange-500 text-white shadow-orange-200 hover:bg-orange-600 hover:shadow-orange-300',
        outline: 'border-2 border-green-600 text-green-600 bg-transparent hover:bg-green-50',
      },
      size: {
        default: 'h-10 px-4 py-2',
        sm: 'h-9 rounded-md px-3',
        lg: 'h-11 rounded-md px-8',
      }
    },
    defaultVariants: {
      variant: 'primary',
      size: 'default'
    }
  }
);

interface BrandedButtonProps
  extends React.ComponentProps<'button'>,
    VariantProps<typeof brandedButtonVariants> {
  asChild?: boolean;
}

const BrandedButton = React.forwardRef<HTMLButtonElement, BrandedButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(brandedButtonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
BrandedButton.displayName = 'BrandedButton';

export { BrandedButton, brandedButtonVariants };
