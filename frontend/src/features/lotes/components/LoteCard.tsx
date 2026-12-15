/**
 * 🥜 LOTE CARD COMPONENT
 * 
 * Card para mostrar información de un lote.
 * Usa componentes Shadcn/ui para mantener diseño consistente.
 */

'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Lote, LoteEstado } from '../types/lote.types';
import { appConfig } from '@/lib/config/app.config';
import { Calendar, Package, Droplets, Thermometer } from 'lucide-react';

interface LoteCardProps {
  lote: Lote;
  onClick?: () => void;
}

export function LoteCard({ lote, onClick }: LoteCardProps) {
  const getEstadoBadgeVariant = (estado: LoteEstado) => {
    switch (estado) {
      case 'activo':
        return 'default';
      case 'procesado':
        return 'secondary';
      case 'archivado':
        return 'outline';
      default:
        return 'default';
    }
  };

  const getHumedadColor = (humedad: number) => {
    if (humedad > appConfig.humedad.critical) return 'text-red-600 dark:text-red-400';
    if (humedad > appConfig.humedad.maxSafe) return 'text-yellow-600 dark:text-yellow-400';
    return 'text-green-600 dark:text-green-400';
  };

  return (
    <Card 
      className="cursor-pointer hover:shadow-lg transition-all duration-200 hover:scale-[1.02]"
      onClick={onClick}
    >
      <CardHeader>
        <CardTitle className="flex items-center justify-between text-lg">
          <span className="font-mono">{lote.codigo}</span>
          <Badge variant={getEstadoBadgeVariant(lote.estado)}>
            {lote.estado}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Categoría */}
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Categoría:</span>
          <Badge variant="outline" className="font-medium">
            {appConfig.categories[lote.categoria]}
          </Badge>
        </div>

        {/* Cantidad */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Package className="h-4 w-4" />
            <span>Cantidad:</span>
          </div>
          <span className="font-semibold">{lote.cantidad.toLocaleString()} kg</span>
        </div>

        {/* Humedad */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Droplets className="h-4 w-4" />
            <span>Humedad:</span>
          </div>
          <span className={`font-semibold ${getHumedadColor(lote.humedad)}`}>
            {lote.humedad}%
          </span>
        </div>

        {/* Temperatura */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Thermometer className="h-4 w-4" />
            <span>Temperatura:</span>
          </div>
          <span className="font-medium">{lote.temperatura}°C</span>
        </div>

        {/* Fecha de ingreso */}
        <div className="flex items-center justify-between pt-2 border-t">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Calendar className="h-4 w-4" />
            <span>Ingreso:</span>
          </div>
          <span className="text-sm">
            {new Date(lote.fechaIngreso).toLocaleDateString('es-AR')}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
