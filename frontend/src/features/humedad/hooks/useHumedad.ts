/**
 * 💧 HUMEDAD - CUSTOM HOOKS
 * 
 * Hooks personalizados para manejo de humedad con TanStack Query.
 * Implementa polling para alertas en tiempo real.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { humedadService } from '../services/humedadService';
import { CreateMedicionDto } from '../types/humedad.types';
import { toast } from 'sonner';

// 🔹 Query Keys
export const humedadKeys = {
  all: ['humedad'] as const,
  mediciones: (loteId: string) => [...humedadKeys.all, 'mediciones', loteId] as const,
  alerts: () => [...humedadKeys.all, 'alerts'] as const,
  stats: () => [...humedadKeys.all, 'stats'] as const,
  historico: (days: number) => [...humedadKeys.all, 'historico', days] as const,
  lastMedicion: (loteId: string) => [...humedadKeys.all, 'last', loteId] as const,
};

/**
 * Hook para obtener mediciones de un lote
 */
export function useMedicionesByLote(loteId: string) {
  return useQuery({
    queryKey: humedadKeys.mediciones(loteId),
    queryFn: () => humedadService.getMedicionesByLote(loteId),
    enabled: !!loteId,
  });
}

/**
 * Hook para obtener alertas activas (con polling)
 */
export function useActiveAlerts() {
  return useQuery({
    queryKey: humedadKeys.alerts(),
    queryFn: humedadService.getActiveAlerts,
    refetchInterval: 2 * 60 * 1000, // Refetch cada 2 minutos
  });
}

/**
 * Hook para obtener estadísticas de humedad
 */
export function useHumedadStats() {
  return useQuery({
    queryKey: humedadKeys.stats(),
    queryFn: humedadService.getStats,
    staleTime: 5 * 60 * 1000, // 5 minutos
  });
}

/**
 * Hook para obtener histórico de humedad
 */
export function useHumedadHistorico(days: number = 30) {
  return useQuery({
    queryKey: humedadKeys.historico(days),
    queryFn: () => humedadService.getHistorico(days),
    staleTime: 10 * 60 * 1000, // 10 minutos
  });
}

/**
 * Hook para obtener última medición de un lote
 */
export function useLastMedicion(loteId: string) {
  return useQuery({
    queryKey: humedadKeys.lastMedicion(loteId),
    queryFn: () => humedadService.getLastMedicion(loteId),
    enabled: !!loteId,
    refetchInterval: 5 * 60 * 1000, // Refetch cada 5 minutos
  });
}

/**
 * Hook para crear una medición de humedad
 */
export function useCreateMedicion() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateMedicionDto) => humedadService.createMedicion(data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ 
        queryKey: humedadKeys.mediciones(variables.loteId) 
      });
      queryClient.invalidateQueries({ queryKey: humedadKeys.alerts() });
      queryClient.invalidateQueries({ queryKey: humedadKeys.stats() });
      queryClient.invalidateQueries({ 
        queryKey: humedadKeys.lastMedicion(variables.loteId) 
      });
      toast.success('Medición registrada exitosamente');
    },
    onError: (error: any) => {
      toast.error(error.message || 'Error al registrar la medición');
    },
  });
}

/**
 * Hook para resolver una alerta
 */
export function useResolveAlert() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (alertId: string) => humedadService.resolveAlert(alertId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: humedadKeys.alerts() });
      toast.success('Alerta resuelta exitosamente');
    },
    onError: (error: any) => {
      toast.error(error.message || 'Error al resolver la alerta');
    },
  });
}
