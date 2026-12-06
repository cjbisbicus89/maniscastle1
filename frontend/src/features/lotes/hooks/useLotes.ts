/**
 * 🥜 LOTES - CUSTOM HOOKS
 * 
 * Hooks personalizados para manejo de lotes con TanStack Query.
 * Implementa caching, refetching y optimistic updates.
 */

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { loteService } from '../services/loteService';
import { CreateLoteDto, UpdateLoteDto, LoteFilters } from '../types/lote.types';
import { toast } from 'sonner';

// 🔹 Query Keys
export const loteKeys = {
  all: ['lotes'] as const,
  lists: () => [...loteKeys.all, 'list'] as const,
  list: (filters?: LoteFilters) => [...loteKeys.lists(), filters] as const,
  details: () => [...loteKeys.all, 'detail'] as const,
  detail: (id: string) => [...loteKeys.details(), id] as const,
  stats: () => [...loteKeys.all, 'stats'] as const,
  critical: () => [...loteKeys.all, 'critical'] as const,
};

/**
 * Hook para obtener todos los lotes con filtros opcionales
 */
export function useLotes(filters?: LoteFilters) {
  return useQuery({
    queryKey: loteKeys.list(filters),
    queryFn: () => loteService.getAll(filters),
    staleTime: 5 * 60 * 1000, // 5 minutos
  });
}

/**
 * Hook para obtener un lote por ID
 */
export function useLote(id: string) {
  return useQuery({
    queryKey: loteKeys.detail(id),
    queryFn: () => loteService.getById(id),
    enabled: !!id,
  });
}

/**
 * Hook para obtener estadísticas de lotes
 */
export function useLoteStats() {
  return useQuery({
    queryKey: loteKeys.stats(),
    queryFn: loteService.getStats,
    staleTime: 10 * 60 * 1000, // 10 minutos
  });
}

/**
 * Hook para obtener lotes con humedad crítica
 */
export function useCriticalLotes() {
  return useQuery({
    queryKey: loteKeys.critical(),
    queryFn: loteService.getCriticalHumidity,
    refetchInterval: 5 * 60 * 1000, // Refetch cada 5 minutos
  });
}

/**
 * Hook para crear un lote
 */
export function useCreateLote() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateLoteDto) => loteService.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: loteKeys.lists() });
      queryClient.invalidateQueries({ queryKey: loteKeys.stats() });
      toast.success('Lote creado exitosamente');
    },
    onError: (error: any) => {
      toast.error(error.message || 'Error al crear el lote');
    },
  });
}

/**
 * Hook para actualizar un lote
 */
export function useUpdateLote() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateLoteDto }) =>
      loteService.update(id, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: loteKeys.detail(variables.id) });
      queryClient.invalidateQueries({ queryKey: loteKeys.lists() });
      queryClient.invalidateQueries({ queryKey: loteKeys.stats() });
      toast.success('Lote actualizado exitosamente');
    },
    onError: (error: any) => {
      toast.error(error.message || 'Error al actualizar el lote');
    },
  });
}

/**
 * Hook para eliminar un lote
 */
export function useDeleteLote() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => loteService.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: loteKeys.lists() });
      queryClient.invalidateQueries({ queryKey: loteKeys.stats() });
      toast.success('Lote eliminado exitosamente');
    },
    onError: (error: any) => {
      toast.error(error.message || 'Error al eliminar el lote');
    },
  });
}
