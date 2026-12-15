/**
 * 🔐 LOGOUT BUTTON - Botón de cerrar sesión
 * 
 * Componente para logout del usuario.
 */

'use client';

import { Button } from '@/components/ui/button';
import { useAuth } from '../hooks/useAuth';
import { LogOut, Loader2 } from 'lucide-react';

interface LogoutButtonProps {
  variant?: 'default' | 'outline' | 'ghost';
  size?: 'default' | 'sm' | 'lg' | 'icon';
  showIcon?: boolean;
  showText?: boolean;
}

export const LogoutButton = ({
  variant = 'ghost',
  size = 'default',
  showIcon = true,
  showText = true,
}: LogoutButtonProps) => {
  const { logout, isLoggingOut } = useAuth();

  return (
    <Button
      variant={variant}
      size={size}
      onClick={() => logout()}
      disabled={isLoggingOut}
      aria-label="Cerrar sesión"
    >
      {isLoggingOut ? (
        <>
          <Loader2 className="h-4 w-4 animate-spin" />
          {showText && <span className="ml-2">Cerrando...</span>}
        </>
      ) : (
        <>
          {showIcon && <LogOut className="h-4 w-4" />}
          {showText && <span className={showIcon ? 'ml-2' : ''}>Cerrar Sesión</span>}
        </>
      )}
    </Button>
  );
};
