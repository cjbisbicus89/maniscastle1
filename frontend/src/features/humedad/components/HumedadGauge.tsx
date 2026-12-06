/**
 * 💧 HUMEDAD GAUGE COMPONENT
 * 
 * Gauge visual para mostrar nivel de humedad.
 * Con alertas visuales según umbrales configurados.
 */

'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { appConfig } from '@/lib/config/app.config';
import { AlertTriangle, Droplets, CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface HumedadGaugeProps {
  value: number;
  loteCodigo?: string;
  className?: string;
}

export function HumedadGauge({ value, loteCodigo, className }: HumedadGaugeProps) {
  const isCritical = value > appConfig.humedad.critical;
  const isWarning = value > appConfig.humedad.maxSafe && !isCritical;
  const isNormal = !isWarning && !isCritical;

  const percentage = Math.min((value / 20) * 100, 100); // Max 20%

  const getStatusColor = () => {
    if (isCritical) return 'text-red-600 dark:text-red-400';
    if (isWarning) return 'text-yellow-600 dark:text-yellow-400';
    return 'text-green-600 dark:text-green-400';
  };

  const getProgressColor = () => {
    if (isCritical) return 'bg-red-500';
    if (isWarning) return 'bg-yellow-500';
    return 'bg-green-500';
  };

  const getIcon = () => {
    if (isCritical) return <AlertTriangle className="h-5 w-5 text-red-500" />;
    if (isWarning) return <AlertTriangle className="h-5 w-5 text-yellow-500" />;
    return <CheckCircle2 className="h-5 w-5 text-green-500" />;
  };

  const getStatusText = () => {
    if (isCritical) return 'CRÍTICO';
    if (isWarning) return 'ADVERTENCIA';
    return 'NORMAL';
  };

  return (
    <Card className={cn('', className)}>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Droplets className="h-5 w-5" />
            <span>Humedad</span>
          </div>
          {getIcon()}
        </CardTitle>
        {loteCodigo && (
          <p className="text-sm text-muted-foreground font-mono">{loteCodigo}</p>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Valor principal */}
        <div className="text-center">
          <div className={cn('text-5xl font-bold', getStatusColor())}>
            {value.toFixed(1)}%
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Máximo seguro: {appConfig.humedad.maxSafe}%
          </p>
        </div>

        {/* Barra de progreso */}
        <div className="space-y-2">
          <Progress 
            value={percentage} 
            className={cn('h-3', getProgressColor())}
          />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>0%</span>
            <span className={getStatusColor()}>
              {getStatusText()}
            </span>
            <span>20%</span>
          </div>
        </div>

        {/* Umbrales */}
        <div className="grid grid-cols-3 gap-2 pt-2 border-t">
          <div className="text-center">
            <div className="text-xs text-muted-foreground">Ideal</div>
            <div className="text-sm font-semibold text-green-600 dark:text-green-400">
              {appConfig.humedad.ideal}%
            </div>
          </div>
          <div className="text-center">
            <div className="text-xs text-muted-foreground">Máximo</div>
            <div className="text-sm font-semibold text-yellow-600 dark:text-yellow-400">
              {appConfig.humedad.maxSafe}%
            </div>
          </div>
          <div className="text-center">
            <div className="text-xs text-muted-foreground">Crítico</div>
            <div className="text-sm font-semibold text-red-600 dark:text-red-400">
              {appConfig.humedad.critical}%
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
