/**
 * 🥜 LOTES - API SERVICE
 * 
 * Servicio para comunicación con el NestJS BFF.
 * Implementa fetching limpio con manejo de errores.
 */

import { apiClient, ApiResponse } from '@/lib/api/client';
import { Lote, CreateLoteDto, UpdateLoteDto, LoteFilters, LoteStats } from '../types/lote.types';

// 🔹 Base path para endpoints de lotes
const BASE_PATH = '/api/lotes';

export const loteService = {
  /**
   * Obtener todos los lotes con filtros opcionales
   */
  getAll: async (filters?: LoteFilters): Promise<Lote[]> => {
    const { data } = await apiClient.get<ApiResponse<Lote[]>>(BASE_PATH, {
      params: filters,
    });
    return data.data;
  },

  /**
   * Obtener un lote por ID
   */
  getById: async (id: string): Promise<Lote> => {
    const { data } = await apiClient.get<ApiResponse<Lote>>(`${BASE_PATH}/${id}`);
    return data.data;
  },

  /**
   * Obtener un lote por código
   */
  getByCode: async (code: string): Promise<Lote> => {
    const { data } = await apiClient.get<ApiResponse<Lote>>(`${BASE_PATH}/code/${code}`);
    return data.data;
  },

  /**
   * Crear un nuevo lote
   */
  create: async (dto: CreateLoteDto): Promise<Lote> => {
    const { data } = await apiClient.post<ApiResponse<Lote>>(BASE_PATH, dto);
    return data.data;
  },

  /**
   * Actualizar un lote existente
   */
  update: async (id: string, dto: UpdateLoteDto): Promise<Lote> => {
    const { data } = await apiClient.patch<ApiResponse<Lote>>(`${BASE_PATH}/${id}`, dto);
    return data.data;
  },

  /**
   * Eliminar un lote
   */
  delete: async (id: string): Promise<void> => {
    await apiClient.delete(`${BASE_PATH}/${id}`);
  },

  /**
   * Obtener lotes con humedad crítica (> 12%)
   */
  getCriticalHumidity: async (): Promise<Lote[]> => {
    const { data } = await apiClient.get<ApiResponse<Lote[]>>(`${BASE_PATH}/critical-humidity`);
    return data.data;
  },

  /**
   * Obtener estadísticas de lotes
   */
  getStats: async (): Promise<LoteStats> => {
    const { data } = await apiClient.get<ApiResponse<LoteStats>>(`${BASE_PATH}/stats`);
    return data.data;
  },

  /**
   * Obtener lotes por categoría
   */
  getByCategory: async (category: string): Promise<Lote[]> => {
    const { data } = await apiClient.get<ApiResponse<Lote[]>>(`${BASE_PATH}/category/${category}`);
    return data.data;
  },
};
