import React, { useState, useCallback } from 'react';
import { Button } from './button';
import { RefreshCw, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface RetryButtonProps extends React.ComponentProps<typeof Button> {
  onRetry: () => Promise<void> | void;
  maxRetries?: number;
  retryDelay?: number;
  showRetryCount?: boolean;
}

export function RetryButton({
  onRetry,
  maxRetries = 3,
  retryDelay = 1000,
  showRetryCount = true,
  children = "Retry",
  className,
  disabled: externalDisabled,
  ...props
}: RetryButtonProps) {
  const [retryCount, setRetryCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRetry = useCallback(async () => {
    if (retryCount >= maxRetries) {
      setError(`Maximum retries (${maxRetries}) exceeded`);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      await onRetry();
      setRetryCount(0); // Reset on success
    } catch (err) {
      const newRetryCount = retryCount + 1;
      setRetryCount(newRetryCount);
      
      if (newRetryCount >= maxRetries) {
        setError(`Failed after ${maxRetries} attempts`);
      } else {
        setError(`Attempt ${newRetryCount} failed. ${maxRetries - newRetryCount} retries left.`);
      }
    } finally {
      setIsLoading(false);
    }
  }, [onRetry, retryCount, maxRetries]);

  const isDisabled = externalDisabled || isLoading || retryCount >= maxRetries;

  return (
    <div className="space-y-2">
      <Button
        onClick={handleRetry}
        disabled={isDisabled}
        className={cn(
          "relative",
          isLoading && "animate-pulse",
          error && "border-red-500",
          className
        )}
        {...props}
      >
        {isLoading ? (
          <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
        ) : error ? (
          <AlertTriangle className="h-4 w-4 mr-2" />
        ) : (
          <RefreshCw className="h-4 w-4 mr-2" />
        )}
        {children}
        {showRetryCount && retryCount > 0 && (
          <span className="ml-2 text-xs bg-gray-200 px-2 py-1 rounded">
            {retryCount}/{maxRetries}
          </span>
        )}
      </Button>
      
      {error && (
        <p className="text-sm text-red-600 flex items-center gap-1">
          <AlertTriangle className="h-3 w-3" />
          {error}
        </p>
      )}
    </div>
  );
}

// Hook for retry logic
export function useRetry<T extends (...args: any[]) => Promise<any>>(
  fn: T,
  options: {
    maxRetries?: number;
    retryDelay?: number;
    shouldRetry?: (error: any) => boolean;
  } = {}
) {
  const { maxRetries = 3, retryDelay = 1000, shouldRetry = () => true } = options;
  const [retryCount, setRetryCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const execute = useCallback(
    async (...args: Parameters<T>): Promise<ReturnType<T>> => {
      setIsLoading(true);
      setError(null);

      try {
        const result = await fn(...args);
        setRetryCount(0); // Reset on success
        return result;
      } catch (err) {
        const error = err as Error;
        
        if (retryCount < maxRetries && shouldRetry(error)) {
          const newRetryCount = retryCount + 1;
          setRetryCount(newRetryCount);
          
          // Wait before retry
          await new Promise(resolve => setTimeout(resolve, retryDelay));
          
          return execute(...args); // Recursive retry
        } else {
          setError(error);
          throw error;
        }
      } finally {
        setIsLoading(false);
      }
    },
    [fn, retryCount, maxRetries, retryDelay, shouldRetry]
  );

  const reset = useCallback(() => {
    setRetryCount(0);
    setError(null);
    setIsLoading(false);
  }, []);

  return {
    execute,
    reset,
    retryCount,
    isLoading,
    error,
    canRetry: retryCount < maxRetries,
  };
}
