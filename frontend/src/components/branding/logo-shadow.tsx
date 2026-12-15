import React from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils';

interface LogoShadowProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export const LogoShadow = ({ className, size = 'md' }: LogoShadowProps) => {
  const sizeClasses = {
    sm: 'w-12 h-12',
    md: 'w-16 h-16',
    lg: 'w-24 h-24',
    xl: 'w-32 h-32'
  };

  return (
    <div className={cn('relative', sizeClasses[size], className)}>
      <div className="absolute inset-0 bg-green-600/20 rounded-full blur-xl transform translate-y-1" />
      <div className="absolute inset-0 bg-amber-700/10 rounded-full blur-lg transform translate-x-1" />
      <Image
        src="/logo-real.png"
        alt="ERP Frutos Secos"
        fill
        className="relative rounded-lg object-contain drop-shadow-lg"
        priority
      />
    </div>
  );
};
