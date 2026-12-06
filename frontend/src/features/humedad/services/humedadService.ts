/**
 * 💧 HUMEDAD - API SERVICE
 * 
 * Servicio para comunicación con el NestJS BFF.
 * Endpoints de monitoreo de humedad.
 */

import { apiClient, ApiResponse } from '@/lib/api/client';
import {
  HumedadMedicion,
  CreateMedicionDto,
  HumedadAlert,
  HumedadStats,
  HumedadHistorico,
} from '../types/humedad.types';

// 🔹 Base path para endpoints de humedad
const BASE_PATH = '/api/humedad';

export const humedadService = {
  /**
   * Obtener todas las mediciones de un lote
   */
  getMedicionesByLote: async (loteId: string): Promise<HumedadMedicion[]> => {
    const { data } = await apiClient.get<ApiResponse<HumedadMedicion[]>>(
      `${BASE_PATH}/lote/${loteId}`
    );
    return data.data;
  },

  /**
   * Crear una nueva medición de humedad
   */
  createMedicion: async (dto: CreateMedicionDto): Promise<HumedadMedicion> => {
    const { data } = await apiClient.post<ApiResponse<HumedadMedicion>>(
      `${BASE_PATH}/mediciones`,
      dto
    );
    return data.data;
  },

  /**
   * Obtener alertas activas de humedad
   */
  getActiveAlerts: async (): Promise<HumedadAlert[]> => {
    const { data } = await apiClient.get<ApiResponse<HumedadAlert[]>>(
      `${BASE_PATH}/alerts/active`
    );
    return data.data;
  },

  /**
   * Resolver una alerta de humedad
   */
  resolveAlert: async (alertId: string): Promise<HumedadAlert> => {
    const { data } = await apiClient.patch<ApiResponse<HumedadAlert>>(
      `${BASE_PATH}/alerts/${alertId}/resolve`
    );
    return data.data;
  },

  /**
   * Obtener estadísticas de humedad
   */
  getStats: async (): Promise<HumedadStats> => {
    const { data } = await apiClient.get<ApiResponse<HumedadStats>>(
      `${BASE_PATH}/stats`
    );
    return data.data;
  },

  /**
   * Obtener histórico de humedad (últimos 30 días)
   */
  getHistorico: async (days: number = 30): Promise<HumedadHistorico[]> => {
    const { data } = await apiClient.get<ApiResponse<HumedadHistorico[]>>(
      `${BASE_PATH}/historico`,
      { params: { days } }
    );
    return data.data;
  },

  /**
   * Obtener última medición de un lote
   */
  getLastMedicion: async (loteId: string): Promise<HumedadMedicion> => {
    const { data } = await apiClient.get<ApiResponse<HumedadMedicion>>(
      `${BASE_PATH}/lote/${loteId}/last`
    );
    return data.data;
  },
};
