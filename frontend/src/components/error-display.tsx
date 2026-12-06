import React from 'react';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface ErrorDisplayProps {
  error: Error | null;
  onRetry?: () => void;
  onDismiss?: () => void;
}

/**
 * Componente de UI para mostrar errores
 */
export const ErrorDisplay: React.FC<ErrorDisplayProps> = ({ 
  error, 
  onRetry, 
  onDismiss 
}) => {
  if (!error) return null;

  return (
    <Alert variant="destructive" className="mb-4">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <AlertDescription className="mb-2">
            {error.message}
          </AlertDescription>
          
          {process.env.NODE_ENV === 'development' && error.stack && (
            <details className="mt-2">
              <summary className="cursor-pointer text-xs text-red-600 hover:text-red-500">
                Stack trace
              </summary>
              <pre className="mt-1 text-xs text-red-600 whitespace-pre-wrap bg-red-50 p-2 rounded">
                {error.stack}
              </pre>
            </details>
          )}
        </div>
        
        {onDismiss && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onDismiss}
            className="ml-2 text-red-600 hover:text-red-500"
          >
            ×
          </Button>
        )}
      </div>
      
      <div className="flex gap-2 mt-3">
        {onRetry && (
          <Button
            variant="outline"
            size="sm"
            onClick={onRetry}
            className="text-red-600 border-red-600 hover:bg-red-50"
          >
            Reintentar
          </Button>
        )}
      </div>
    </Alert>
  );
};

export default ErrorDisplay;
