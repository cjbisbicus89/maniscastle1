'use client';

import { useEffect, useState } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { IconAlertCircle, IconX } from '@tabler/icons-react';
import { sessionManager } from '@/lib/auth/session-manager';

/**
 * 🔐 SESSION EXPIRED NOTIFICATION
 * 
 * Componente que muestra una notificación cuando la sesión ha expirado.
 * Se activa automáticamente cuando el usuario es redirigido al login
 * después de recibir un 401 Unauthorized.
 */
export function SessionExpiredNotification() {
  const [message, setMessage] = useState<string | null>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    // Verificar si hay un mensaje de sesión expirada
    const expiredMessage = sessionManager.getSessionExpiredMessage();
    
    if (expiredMessage) {
      setMessage(expiredMessage);
      setIsVisible(true);
      
      // Auto-ocultar después de 10 segundos
      const timer = setTimeout(() => {
        setIsVisible(false);
      }, 10000);
      
      return () => clearTimeout(timer);
    }
  }, []);

  // Configurar el callback del session manager para mostrar notificación en tiempo real
  useEffect(() => {
    const handleSessionExpired = (msg: string) => {
      setMessage(msg);
      setIsVisible(true);
      
      // Auto-ocultar después de 10 segundos
      const timer = setTimeout(() => {
        setIsVisible(false);
      }, 10000);
      
      return () => clearTimeout(timer);
    };

    sessionManager.setOnSessionExpired(handleSessionExpired);
  }, []);

  const handleDismiss = () => {
    setIsVisible(false);
  };

  if (!isVisible || !message) {
    return null;
  }

  return (
    <div className='fixed top-4 right-4 z-50 max-w-md animate-in slide-in-from-right-5'>
      <Alert variant='destructive' className='relative'>
        <IconAlertCircle className='h-4 w-4' />
        <AlertTitle>Sesión Expirada</AlertTitle>
        <AlertDescription className='mt-2'>
          {message}
        </AlertDescription>
        <Button
          variant='ghost'
          size='icon'
          className='absolute right-2 top-2 h-6 w-6'
          onClick={handleDismiss}
        >
          <IconX className='h-4 w-4' />
        </Button>
      </Alert>
    </div>
  );
}

export default SessionExpiredNotification;
