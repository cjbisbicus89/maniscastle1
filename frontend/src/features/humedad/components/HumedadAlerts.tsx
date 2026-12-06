/**
 * 💧 HUMEDAD ALERTS COMPONENT
 * 
 * Lista de alertas activas de humedad.
 * Con acciones para resolver alertas.
 */

'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { HumedadAlert, AlertLevel } from '../types/humedad.types';
import { useResolveAlert } from '../hooks/useHumedad';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import { appConfig } from '@/lib/config/app.config';

interface HumedadAlertsProps {
  alerts: HumedadAlert[];
}

export function HumedadAlerts({ alerts }: HumedadAlertsProps) {
  const resolveAlert = useResolveAlert();

  const getAlertIcon = (level: AlertLevel) => {
    switch (level) {
      case 'critical':
        return <AlertTriangle className="h-5 w-5 text-red-500" />;
      case 'warning':
        return <AlertTriangle className="h-5 w-5 text-yellow-500" />;
      default:
        return <CheckCircle2 className="h-5 w-5 text-green-500" />;
    }
  };

  const getAlertBadgeVariant = (level: AlertLevel) => {
    switch (level) {
      case 'critical':
        return 'destructive';
      case 'warning':
        return 'default';
      default:
        return 'secondary';
    }
  };

  const handleResolve = async (alertId: string) => {
    await resolveAlert.mutateAsync(alertId);
  };

  if (alerts.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-green-500" />
            Sin Alertas Activas
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            No hay alertas de humedad en este momento. Todos los lotes están dentro de los parámetros normales.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-red-500" />
            <span>Alertas de Humedad</span>
          </div>
          <Badge variant="destructive">{alerts.length}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {alerts.map((alert) => (
          <div
            key={alert.id}
            className="flex items-start gap-3 p-3 rounded-lg border bg-card"
          >
            {/* Icono */}
            <div className="mt-0.5">
              {getAlertIcon(alert.nivel)}
            </div>

            {/* Contenido */}
            <div className="flex-1 space-y-1">
              <div className="flex items-center gap-2">
                <span className="font-mono font-semibold">{alert.loteCodigo}</span>
                <Badge variant={getAlertBadgeVariant(alert.nivel)}>
                  {alert.nivel.toUpperCase()}
                </Badge>
                <Badge variant="outline">
                  {appConfig.categories[alert.categoria]}
                </Badge>
              </div>
              
              <p className="text-sm text-muted-foreground">
                {alert.mensaje}
              </p>
              
              <div className="flex items-center gap-4 text-xs text-muted-foreground">
                <span>Humedad actual: <strong className="text-red-600 dark:text-red-400">{alert.humedadActual}%</strong></span>
                <span>Máximo: <strong>{alert.humedadMaxima}%</strong></span>
                <span>{new Date(alert.createdAt).toLocaleString('es-AR')}</span>
              </div>
            </div>

            {/* Acción */}
            <Button
              size="sm"
              variant="outline"
              onClick={() => handleResolve(alert.id)}
              disabled={resolveAlert.isPending}
            >
              <X className="h-4 w-4 mr-1" />
              Resolver
            </Button>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
