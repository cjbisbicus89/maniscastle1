import { Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DeliveryRouteEntity } from './entities/delivery-route.entity';
import { DispatchAssignmentEntity } from './entities/dispatch-assignment.entity';

const DEFAULT_ROUTES = [
  {
    code: 'RUTA-1',
    name: 'Ruta 1 — Zona Norte',
    zone_description: 'Entregas sector Norte, almacenes y módulos de distribución Norte',
    default_vehicle_plate: '',
    default_vehicle_type: 'Furgón / Camioneta',
    default_driver_name: '',
    default_driver_phone: '',
    default_driver_id: '',
    default_departure_time: '07:30',
    is_active: true,
  },
  {
    code: 'RUTA-2',
    name: 'Ruta 2 — Zona Centro y Sur',
    zone_description: 'Entregas sector Centro, Sur y puntos de venta principales',
    default_vehicle_plate: '',
    default_vehicle_type: 'Furgón / Camioneta',
    default_driver_name: '',
    default_driver_phone: '',
    default_driver_id: '',
    default_departure_time: '08:00',
    is_active: true,
  },
  {
    code: 'RUTA-3',
    name: 'Ruta 3 — Regional / Municipios',
    zone_description: 'Entregas a municipios cercanos y distribuidores externos',
    default_vehicle_plate: '',
    default_vehicle_type: 'Camión / Furgón',
    default_driver_name: '',
    default_driver_phone: '',
    default_driver_id: '',
    default_departure_time: '07:00',
    is_active: true,
  },
];

@Injectable()
export class DeliveryRoutesService implements OnModuleInit {
  private readonly logger = new Logger(DeliveryRoutesService.name);

  constructor(
    @InjectRepository(DeliveryRouteEntity)
    private readonly routeRepo: Repository<DeliveryRouteEntity>,
    @InjectRepository(DispatchAssignmentEntity)
    private readonly assignmentRepo: Repository<DispatchAssignmentEntity>,
  ) {}

  async onModuleInit() {
    try {
      const count = await this.routeRepo.count();
      if (count === 0) {
        for (const r of DEFAULT_ROUTES) {
          await this.routeRepo.save(this.routeRepo.create(r));
        }
        this.logger.log('Sembradas las 3 rutas de entrega iniciales (RUTA-1, RUTA-2, RUTA-3).');
      }
    } catch (err: any) {
      this.logger.warn(`No se pudo verificar/sembrar delivery_routes: ${err?.message}`);
    }
  }

  async listRoutes(): Promise<DeliveryRouteEntity[]> {
    const routes = await this.routeRepo.find({ order: { code: 'ASC' } });
    if (routes.length === 0) {
      await this.onModuleInit();
      return this.routeRepo.find({ order: { code: 'ASC' } });
    }
    return routes;
  }

  async updateRoute(id: string, body: Partial<DeliveryRouteEntity>): Promise<DeliveryRouteEntity> {
    const route = await this.routeRepo.findOne({ where: { id } });
    if (!route) {
      throw new NotFoundException(`Ruta ${id} no encontrada`);
    }

    if (body.name !== undefined) route.name = String(body.name).trim() || route.name;
    if (body.zone_description !== undefined) route.zone_description = String(body.zone_description).trim();
    if (body.default_vehicle_plate !== undefined) route.default_vehicle_plate = String(body.default_vehicle_plate).trim().toUpperCase();
    if (body.default_vehicle_type !== undefined) route.default_vehicle_type = String(body.default_vehicle_type).trim();
    if (body.default_driver_name !== undefined) route.default_driver_name = String(body.default_driver_name).trim();
    if (body.default_driver_phone !== undefined) route.default_driver_phone = String(body.default_driver_phone).trim();
    if (body.default_driver_id !== undefined) route.default_driver_id = String(body.default_driver_id).trim();
    if (body.default_departure_time !== undefined) route.default_departure_time = String(body.default_departure_time).trim();
    if (body.is_active !== undefined) route.is_active = Boolean(body.is_active);

    return this.routeRepo.save(route);
  }

  async listAssignments(filters?: { route_code?: string; date?: string }): Promise<DispatchAssignmentEntity[]> {
    const qb = this.assignmentRepo.createQueryBuilder('a').orderBy('a.updated_at', 'DESC');
    if (filters?.route_code && filters.route_code !== 'ALL') {
      qb.andWhere('a.route_code = :rc', { rc: filters.route_code });
    }
    if (filters?.date) {
      qb.andWhere('a.dispatch_date = :dt', { dt: filters.date });
    }
    return qb.take(200).getMany();
  }

  async getAssignmentByStockEntry(stockEntryId: string): Promise<DispatchAssignmentEntity | null> {
    return this.assignmentRepo.findOne({ where: { stock_entry_id: stockEntryId } });
  }

  async upsertAssignment(
    stockEntryId: string,
    body: Partial<DispatchAssignmentEntity>,
    assignedBy?: string,
  ): Promise<DispatchAssignmentEntity> {
    let existing = await this.assignmentRepo.findOne({ where: { stock_entry_id: stockEntryId } });

    const routeCode = String(body.route_code || existing?.route_code || 'RUTA-1').trim();
    const matchedRoute = await this.routeRepo.findOne({ where: { code: routeCode } });

    if (!existing) {
      existing = this.assignmentRepo.create({
        stock_entry_id: stockEntryId,
      });
    }

    existing.route_code = routeCode;
    existing.route_name = String(body.route_name || matchedRoute?.name || routeCode).trim();
    existing.vehicle_plate = String(body.vehicle_plate ?? existing.vehicle_plate ?? '').trim().toUpperCase();
    existing.vehicle_type = String(body.vehicle_type ?? existing.vehicle_type ?? '').trim();
    existing.driver_name = String(body.driver_name ?? existing.driver_name ?? '').trim();
    existing.driver_phone = String(body.driver_phone ?? existing.driver_phone ?? '').trim();
    existing.driver_id_number = String(body.driver_id_number ?? existing.driver_id_number ?? '').trim();
    existing.departure_time = String(body.departure_time ?? existing.departure_time ?? '').trim();
    existing.dispatch_date =
      String(body.dispatch_date || existing.dispatch_date || new Date().toISOString().slice(0, 10)).trim();
    existing.destination_module = String(body.destination_module ?? existing.destination_module ?? '').trim();
    existing.notes = String(body.notes ?? existing.notes ?? '').trim();
    if (assignedBy) existing.assigned_by = assignedBy;

    return this.assignmentRepo.save(existing);
  }
}
