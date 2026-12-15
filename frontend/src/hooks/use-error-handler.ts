import { useState, useCallback } from 'react';
import React from 'react';

interface ErrorState {
  error: Error | null;
  isLoading: boolean;
}

/**
 * Hook personalizado para manejo de errores en componentes
 * Proporciona estado de error, loading y métodos para manejar errores
 */
export const useErrorHandler = () => {
  const [errorState, setErrorState] = useState<ErrorState>({
    error: null,
    isLoading: false
  });

  const handleError = useCallback((error: Error | string) => {
    const errorObj = typeof error === 'string' ? new Error(error) : error;
    
    setErrorState({
      error: errorObj,
      isLoading: false
    });

    // Log del error para debugging
    console.error('Error handled by useErrorHandler:', errorObj);

    // En producción, enviar a servicio de logging
    if (process.env.NODE_ENV === 'production') {
      // TODO: Integrar con servicio de logging
      logErrorToService(errorObj);
    }
  }, []);

  const setLoading = useCallback((loading: boolean) => {
    setErrorState(prev => ({
      ...prev,
      isLoading: loading
    }));
  }, []);

  const clearError = useCallback(() => {
    setErrorState({
      error: null,
      isLoading: false
    });
  }, []);

  const executeWithErrorHandling = useCallback(async <T>(
    operation: () => Promise<T>,
    errorMessage?: string
  ): Promise<T | null> => {
    setLoading(true);
    clearError();

    try {
      const result = await operation();
      setLoading(false);
      return result;
    } catch (error) {
      const errorObj = error instanceof Error ? error : new Error(errorMessage || 'Error desconocido');
      handleError(errorObj);
      setLoading(false);
      return null;
    }
  }, [handleError, setLoading, clearError]);

  return {
    error: errorState.error,
    isLoading: errorState.isLoading,
    handleError,
    setLoading,
    clearError,
    executeWithErrorHandling
  };
};

/**
 * Función para log de errores a servicio externo
 */
const logErrorToService = (error: Error) => {
  try {
    fetch('/api/v1/errors/log', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        error: {
          message: error.message,
          stack: error.stack,
          name: error.name
        },
        timestamp: new Date().toISOString(),
        userAgent: navigator.userAgent,
        url: window.location.href,
        source: 'useErrorHandler hook'
      })
    }).catch(err => {
      console.error('Failed to log error to service:', err);
    });
  } catch (err) {
    console.error('Error logging failed:', err);
  }
};

export default useErrorHandler;
