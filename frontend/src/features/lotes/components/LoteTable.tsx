/**
 * 🥜 LOTE TABLE COMPONENT
 * 
 * Tabla de lotes con búsqueda y filtros.
 * Usa TanStack Table para funcionalidad avanzada.
 */

'use client';

import { useState } from 'react';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Lote } from '../types/lote.types';
import { appConfig } from '@/lib/config/app.config';
import { Search } from 'lucide-react';

interface LoteTableProps {
  lotes: Lote[];
  onRowClick?: (lote: Lote) => void;
}

export function LoteTable({ lotes, onRowClick }: LoteTableProps) {
  const [search, setSearch] = useState('');

  const filteredLotes = lotes.filter((lote) =>
    lote.codigo.toLowerCase().includes(search.toLowerCase()) ||
    lote.categoria.toLowerCase().includes(search.toLowerCase())
  );

  const getHumedadColor = (humedad: number) => {
    if (humedad > appConfig.humedad.critical) return 'text-red-600 dark:text-red-400';
    if (humedad > appConfig.humedad.maxSafe) return 'text-yellow-600 dark:text-yellow-400';
    return 'text-green-600 dark:text-green-400';
  };

  return (
    <div className="space-y-4">
      {/* Búsqueda */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Buscar por código o categoría..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* Tabla */}
      <div className="rounded-md border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Código</TableHead>
              <TableHead>Categoría</TableHead>
              <TableHead>Tipo</TableHead>
              <TableHead className="text-right">Cantidad</TableHead>
              <TableHead className="text-right">Humedad</TableHead>
              <TableHead className="text-right">Temp.</TableHead>
              <TableHead>Estado</TableHead>
              <TableHead>Ingreso</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredLotes.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8} className="text-center text-muted-foreground">
                  No se encontraron lotes
                </TableCell>
              </TableRow>
            ) : (
              filteredLotes.map((lote) => (
                <TableRow
                  key={lote.id}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => onRowClick?.(lote)}
                >
                  <TableCell className="font-mono font-medium">
                    {lote.codigo}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">
                      {appConfig.categories[lote.categoria]}
                    </Badge>
                  </TableCell>
                  <TableCell className="capitalize">{lote.tipo}</TableCell>
                  <TableCell className="text-right">
                    {lote.cantidad.toLocaleString()} kg
                  </TableCell>
                  <TableCell className={`text-right font-semibold ${getHumedadColor(lote.humedad)}`}>
                    {lote.humedad}%
                  </TableCell>
                  <TableCell className="text-right">{lote.temperatura}°C</TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        lote.estado === 'activo'
                          ? 'default'
                          : lote.estado === 'procesado'
                          ? 'secondary'
                          : 'outline'
                      }
                    >
                      {lote.estado}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {new Date(lote.fechaIngreso).toLocaleDateString('es-AR')}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Contador */}
      <div className="text-sm text-muted-foreground">
        Mostrando {filteredLotes.length} de {lotes.length} lotes
      </div>
    </div>
  );
}
