import { fetchClient } from '@/lib/api/fetch-client';

export interface DeliveryRoute {
  id: string;
  code: string;
  name: string;
  zone_description: string;
  default_vehicle_plate: string;
  default_vehicle_type: string;
  default_driver_name: string;
  default_driver_phone: string;
  default_driver_id: string;
  default_departure_time: string;
  is_active: boolean;
}

export interface DispatchAssignment {
  id: string;
  stock_entry_id: string;
  route_code: string;
  route_name: string;
  vehicle_plate: string;
  vehicle_type: string;
  driver_name: string;
  driver_phone: string;
  driver_id_number: string;
  departure_time: string;
  dispatch_date: string;
  destination_module: string;
  notes: string;
  assigned_by: string;
  updated_at?: string;
}

function unwrap<T>(res: any): T {
  if (res && typeof res === 'object' && 'data' in res) {
    const inner = res.data;
    if (inner && typeof inner === 'object' && 'success' in inner && 'data' in inner) {
      return inner.data as T;
    }
    return inner as T;
  }
  return res as T;
}

class DeliveryRoutesService {
  async listRoutes(): Promise<DeliveryRoute[]> {
    const res = await fetchClient<any>('/inventory/delivery-routes');
    const data = unwrap<DeliveryRoute[]>(res);
    return Array.isArray(data) ? data : [];
  }

  async updateRoute(id: string, payload: Partial<DeliveryRoute>): Promise<DeliveryRoute> {
    const res = await fetchClient<any>(
      `/inventory/delivery-routes/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
    );
    return unwrap<DeliveryRoute>(res);
  }

  async listAssignments(filters?: {
    route_code?: string;
    date?: string;
  }): Promise<DispatchAssignment[]> {
    const params = new URLSearchParams();
    if (filters?.route_code && filters.route_code !== 'ALL') {
      params.append('route_code', filters.route_code);
    }
    if (filters?.date) {
      params.append('date', filters.date);
    }
    const qs = params.toString();
    const res = await fetchClient<any>(
      `/inventory/delivery-routes/assignments${qs ? `?${qs}` : ''}`,
    );
    const data = unwrap<DispatchAssignment[]>(res);
    return Array.isArray(data) ? data : [];
  }

  async getAssignment(stockEntryId: string): Promise<DispatchAssignment | null> {
    const res = await fetchClient<any>(
      `/inventory/delivery-routes/assignments/${encodeURIComponent(stockEntryId)}`,
    );
    return unwrap<DispatchAssignment | null>(res) || null;
  }

  async upsertAssignment(
    stockEntryId: string,
    payload: Partial<DispatchAssignment>,
  ): Promise<DispatchAssignment> {
    const res = await fetchClient<any>(
      `/inventory/delivery-routes/assignments/${encodeURIComponent(stockEntryId)}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
    );
    return unwrap<DispatchAssignment>(res);
  }
}

export const deliveryRoutesService = new DeliveryRoutesService();
export default deliveryRoutesService;
