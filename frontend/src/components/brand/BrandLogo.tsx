/**
 * 🎨 BRAND COMPONENT - Componente de marca profesional
 */

import Image from 'next/image';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  variant?: 'default' | 'watermark' | 'header' | 'background';
  className?: string;
}

export function BrandLogo({ size = 'md', variant = 'default', className = '' }: BrandLogoProps) {
  const sizeClasses = {
    sm: 'h-8 w-auto',
    md: 'h-12 w-auto',
    lg: 'h-16 w-auto',
    xl: 'h-24 w-auto'
  };

  const variantStyles = {
    default: 'filter drop-shadow-lg hover:drop-shadow-xl transition-all duration-300 hover:scale-105',
    watermark: 'opacity-20 hover:opacity-30 transition-opacity',
    header: 'filter drop-shadow-xl',
    background: 'opacity-10'
  };

  const baseClasses = `${sizeClasses[size]} ${variantStyles[variant]} ${className}`;

  return (
    <div className="relative">
      <Image
        src="/logo.svg"
        alt="Frutos Secos ERP"
        className={baseClasses}
        width={variant === 'background' ? 400 : 200}
        height={variant === 'background' ? 400 : 200}
        priority
      />
      
      {/* Efecto de brillo sutil */}
      {variant === 'header' && (
        <div className="absolute inset-0 bg-gradient-to-r from-blue-500/10 to-purple-500/10 blur-lg -z-10" />
      )}
    </div>
  );
}

// Componente de fondo con branding
export function BrandedBackground({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-purple-50 relative overflow-hidden">
      {/* Logo como fondo sutil */}
      <div className="absolute inset-0 opacity-[0.03]">
        <div className="absolute top-1/4 left-1/4 transform -translate-x-1/2 -translate-y-1/2">
          <BrandLogo size="xl" variant="background" />
        </div>
        <div className="absolute bottom-1/4 right-1/4 transform translate-x-1/2 translate-y-1/2">
          <BrandLogo size="xl" variant="background" />
        </div>
      </div>
      
      {/* Gradiente overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-white/50 via-transparent to-white/30" />
      
      {/* Contenido */}
      <div className="relative z-10">
        {children}
      </div>
    </div>
  );
}
