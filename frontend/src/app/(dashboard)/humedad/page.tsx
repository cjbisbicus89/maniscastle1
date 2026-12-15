/**
 * 💧 PÁGINA DE HUMEDAD
 * 
 * Dashboard para monitoreo de humedad.
 * Muestra alertas activas, estadísticas y gauges visuales.
 */

'use client';

import { useActiveAlerts, useHumedadStats } from '@/features/humedad/hooks/useHumedad';
import { HumedadGauge } from '@/features/humedad/components/HumedadGauge';
import { HumedadAlerts } from '@/features/humedad/components/HumedadAlerts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Droplets, TrendingDown, TrendingUp, Activity } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { appConfig } from '@/lib/config/app.config';

export default function HumedadPage() {
  const { data: alerts, isLoading: alertsLoading } = useActiveAlerts();
  const { data: stats, isLoading: statsLoading } = useHumedadStats();

  if (alertsLoading || statsLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Monitoreo de Humedad</h1>
          <p className="text-muted-foreground">
            Control en tiempo real de niveles de humedad
          </p>
        </div>
      </div>

      {/* Stats Cards */}
      {stats && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Promedio General</CardTitle>
              <Droplets className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {stats.promedioGeneral.toFixed(1)}%
              </div>
              <p className="text-xs text-muted-foreground">
                Todos los lotes
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Lotes Normales</CardTitle>
              <TrendingDown className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-green-600 dark:text-green-400">
                {stats.lotesNormales}
              </div>
              <p className="text-xs text-muted-foreground">
                {'<'} {appConfig.humedad.maxSafe}% humedad
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Advertencias</CardTitle>
              <TrendingUp className="h-4 w-4 text-yellow-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">
                {stats.lotesWarning}
              </div>
              <p className="text-xs text-muted-foreground">
                {appConfig.humedad.maxSafe}% - {appConfig.humedad.critical}%
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Críticos</CardTitle>
              <Activity className="h-4 w-4 text-red-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-red-600 dark:text-red-400">
                {stats.lotesCriticos}
              </div>
              <p className="text-xs text-muted-foreground">
                {'>'} {appConfig.humedad.critical}%
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Alertas Activas */}
      {alerts && <HumedadAlerts alerts={alerts} />}

      {/* Gauges por Categoría */}
      {stats && (
        <div>
          <h2 className="text-2xl font-bold mb-4">Humedad por Categoría</h2>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {Object.entries(stats.porCategoria).map(([categoria, data]) => (
              <HumedadGauge
                key={categoria}
                value={data.promedio}
                loteCodigo={`${categoria} - ${appConfig.categories[categoria as keyof typeof appConfig.categories]}`}
              />
            ))}
          </div>
        </div>
      )}

      {/* Tendencia */}
      {stats && (
        <Card>
          <CardHeader>
            <CardTitle>Tendencia General</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4">
              <div className={`text-4xl font-bold ${
                stats.tendencia === 'subiendo' 
                  ? 'text-red-600 dark:text-red-400'
                  : stats.tendencia === 'bajando'
                  ? 'text-green-600 dark:text-green-400'
                  : 'text-blue-600 dark:text-blue-400'
              }`}>
                {stats.tendencia === 'subiendo' && '↑'}
                {stats.tendencia === 'bajando' && '↓'}
                {stats.tendencia === 'estable' && '→'}
              </div>
              <div>
                <p className="text-lg font-semibold capitalize">{stats.tendencia}</p>
                <p className="text-sm text-muted-foreground">
                  {stats.tendencia === 'subiendo' && 'La humedad está aumentando'}
                  {stats.tendencia === 'bajando' && 'La humedad está disminuyendo'}
                  {stats.tendencia === 'estable' && 'La humedad se mantiene estable'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

