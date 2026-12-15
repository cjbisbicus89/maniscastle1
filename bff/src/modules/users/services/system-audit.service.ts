import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  SystemAuditEventEntity,
  SystemAuditAction,
  AuditFieldChange,
} from '../entities/system-audit-event.entity';

export interface RecordSystemAuditInput {
  actorEmail: string;
  actorRole?: string | null;
  module: string;
  action: SystemAuditAction;
  entityType: string;
  entityId: string;
  summary: string;
  httpMethod: string;
  routePath?: string | null;
  ipAddress?: string | null;
  changes: AuditFieldChange[];
}

export interface SystemAuditQueryFilters {
  search?: string;
  module?: string;
  action?: string;
  actor?: string;
  dateFrom?: string;
  dateTo?: string;
  days?: number | string;
  limit?: number | string;
  offset?: number | string;
}

const SENSITIVE_FIELD_REGEX =
  /password|passwd|pwd|secret|token|sid|pin|api_key|apikey|authorization|cookie|hash/i;

const IGNORED_TECHNICAL_FIELDS = new Set([
  'modified',
  'modified_by',
  'creation',
  'owner',
  'idx',
  'doctype',
  '__unsaved',
  '__islocal',
  '__onload',
  'send_welcome_email',
  'user_image',
]);

const FIELD_LABELS_ES: Record<string, string> = {
  email: 'Correo electrónico',
  first_name: 'Nombres',
  last_name: 'Apellidos',
  full_name: 'Nombre completo',
  username: 'Usuario',
  enabled: 'Estado activo',
  disabled: 'Deshabilitado / Cuarentena',
  phone: 'Teléfono',
  mobile_no: 'Celular',
  location: 'Ubicación / Sede',
  two_factor_auth: 'Autenticación 2FA',
  simultaneous_sessions: 'Sesiones simultáneas',
  roleIds: 'Roles asignados',
  primaryRoleId: 'Rol principal',
  name: 'Nombre / Código',
  code: 'Código',
  title: 'Título',
  url: 'Ruta',
  isActive: 'Activo',
  description: 'Descripción',
  item_code: 'Código de producto',
  item_name: 'Nombre del producto',
  item_group: 'Categoría',
  stock_uom: 'Unidad de medida',
  standard_rate: 'Precio estándar',
  valuation_rate: 'Costo de valoración',
  has_batch_no: 'Control por lotes',
  opening_stock: 'Stock inicial',
  qty: 'Cantidad',
  warehouse: 'Bodega / Almacén',
  set_warehouse: 'Bodega de despacho',
  supplier: 'Proveedor',
  supplier_name: 'Proveedor',
  customer: 'Cliente',
  customer_name: 'Cliente',
  grand_total: 'Total',
  status: 'Estado',
  docstatus: 'Estado documento',
  expiry_date: 'Fecha de vencimiento',
  manufacturing_date: 'Fecha de fabricación',
  batch_id: 'Código de lote',
  stock_entry_type: 'Tipo de movimiento',
  reason: 'Motivo',
  note: 'Observación',
  severity: 'Severidad',
  responsible: 'Responsable',
  observations: 'Observaciones',
  permissions: 'Permisos de menú',
};

function humanizeFieldLabel(field: string): string {
  if (FIELD_LABELS_ES[field]) return FIELD_LABELS_ES[field];
  return field
    .replace(/^custom_/i, '')
    .replace(/([A-Z])/g, ' $1')
    .replace(/[_-]+/g, ' ')
    .replace(/^\w/, (c) => c.toUpperCase())
    .trim();
}

function normalizeAuditValue(val: unknown): string | number | boolean | null {
  if (val === undefined || val === null || val === '') return null;
  if (typeof val === 'boolean' || typeof val === 'number') return val;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith('data:image/')) return '[Imagen cargada]';
    return trimmed.length > 180 ? `${trimmed.slice(0, 177)}...` : trimmed;
  }
  if (Array.isArray(val)) {
    if (val.length === 0) return null;
    const simple = val.every(
      (item) => typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean',
    );
    if (simple) {
      const joined = val.join(', ');
      return joined.length > 180 ? `${joined.slice(0, 177)}...` : joined;
    }
    return `${val.length} elemento(s)`;
  }
  if (typeof val === 'object') {
    const keys = Object.keys(val as Record<string, any>);
    return keys.length > 0 ? `{${keys.slice(0, 4).join(', ')}}` : null;
  }
  return String(val);
}

@Injectable()
export class SystemAuditService {
  private readonly logger = new Logger(SystemAuditService.name);

  constructor(
    @InjectRepository(SystemAuditEventEntity)
    private readonly repo: Repository<SystemAuditEventEntity>,
  ) {}

  /**
   * Calcula únicamente los campos que cambiaron entre `before` y `after`,
   * omitiendo campos técnicos y enmascarando datos sensibles.
   */
  computeFieldDiff(
    before: Record<string, any> | null | undefined,
    after: Record<string, any> | null | undefined,
    action: SystemAuditAction,
  ): AuditFieldChange[] {
    const changes: AuditFieldChange[] = [];
    const safeBefore = before && typeof before === 'object' ? before : {};
    const safeAfter = after && typeof after === 'object' ? after : {};

    if (action === 'CREAR') {
      for (const [key, rawVal] of Object.entries(safeAfter)) {
        if (IGNORED_TECHNICAL_FIELDS.has(key)) continue;
        if (SENSITIVE_FIELD_REGEX.test(key)) {
          if (rawVal) {
            changes.push({
              field: key,
              label: humanizeFieldLabel(key),
              before: null,
              after: '•••••••• (protegido)',
            });
          }
          continue;
        }
        const normalized = normalizeAuditValue(rawVal);
        if (normalized !== null) {
          changes.push({
            field: key,
            label: humanizeFieldLabel(key),
            before: null,
            after: normalized,
          });
        }
        if (changes.length >= 12) break;
      }
      return changes;
    }

    if (action === 'ELIMINAR' || action === 'ANULAR') {
      for (const [key, rawVal] of Object.entries(safeBefore)) {
        if (IGNORED_TECHNICAL_FIELDS.has(key) || SENSITIVE_FIELD_REGEX.test(key)) continue;
        const normalized = normalizeAuditValue(rawVal);
        if (normalized !== null) {
          changes.push({
            field: key,
            label: humanizeFieldLabel(key),
            before: normalized,
            after: action === 'ANULAR' ? 'Anulado' : 'Eliminado',
          });
        }
        if (changes.length >= 8) break;
      }
      const reason = safeAfter?.reason || safeAfter?.note;
      if (reason && typeof reason === 'string' && reason.trim()) {
        changes.unshift({
          field: 'reason',
          label: 'Motivo registrado',
          before: null,
          after: reason.trim().slice(0, 180),
        });
      }
      return changes;
    }

    // MODIFICAR / CAMBIO_ROL / APROBAR / RECHAZAR
    const candidateKeys = Object.keys(safeAfter);
    for (const key of candidateKeys) {
      if (IGNORED_TECHNICAL_FIELDS.has(key)) continue;
      if (SENSITIVE_FIELD_REGEX.test(key)) {
        if (safeAfter[key]) {
          changes.push({
            field: key,
            label: humanizeFieldLabel(key),
            before: '••••••••',
            after: 'Actualizado (protegido)',
          });
        }
        continue;
      }

      const prevVal = normalizeAuditValue(safeBefore[key]);
      const nextVal = normalizeAuditValue(safeAfter[key]);

      // Evitar falsos positivos por comparación 0/false o 1/true de ERPNext
      if (
        (prevVal === 0 && nextVal === false) ||
        (prevVal === false && nextVal === 0) ||
        (prevVal === 1 && nextVal === true) ||
        (prevVal === true && nextVal === 1)
      ) {
        continue;
      }

      if (String(prevVal ?? '') !== String(nextVal ?? '')) {
        changes.push({
          field: key,
          label: humanizeFieldLabel(key),
          before: prevVal,
          after: nextVal,
        });
      }
      if (changes.length >= 20) break;
    }

    return changes;
  }

  /**
   * Registro asíncrono no bloqueante (nunca interrumpe la operación principal del ERP).
   */
  async recordEvent(input: RecordSystemAuditInput): Promise<void> {
    try {
      const entity = this.repo.create({
        actorEmail: (input.actorEmail || 'Sistema').slice(0, 150),
        actorRole: input.actorRole ? input.actorRole.slice(0, 80) : null,
        module: (input.module || 'General').slice(0, 60),
        action: input.action,
        entityType: (input.entityType || 'Registro').slice(0, 80),
        entityId: (input.entityId || '—').slice(0, 140),
        summary: (input.summary || `${input.action} en ${input.module}`).slice(0, 255),
        httpMethod: (input.httpMethod || 'POST').slice(0, 12),
        routePath: input.routePath ? input.routePath.slice(0, 255) : null,
        ipAddress: input.ipAddress ? input.ipAddress.slice(0, 64) : null,
        changesJson: Array.isArray(input.changes) ? input.changes : [],
      });
      await this.repo.save(entity);
    } catch (err: any) {
      this.logger.warn(`No se pudo registrar evento de auditoría: ${err?.message}`);
    }
  }

  /**
   * Consulta paginada en servidor con índices por fecha/módulo/usuario/documento.
   * Por defecto filtra últimos 7 días para mantener consultas en milisegundos.
   */
  async listEvents(filters: SystemAuditQueryFilters) {
    const limit = Math.max(1, Math.min(100, Number(filters?.limit) || 25));
    const offset = Math.max(0, Number(filters?.offset) || 0);

    const qb = this.repo.createQueryBuilder('e');

    // Filtro de rango de fechas (optimizado con índice B-Tree en created_at)
    if (filters?.dateFrom) {
      const from = new Date(`${String(filters.dateFrom).slice(0, 10)}T00:00:00`);
      if (!Number.isNaN(from.getTime())) {
        qb.andWhere('e.created_at >= :from', { from });
      }
    } else if (filters?.days && filters.days !== 'all') {
      const daysNum = Number(filters.days);
      if (!Number.isNaN(daysNum) && daysNum > 0) {
        const since = new Date(Date.now() - daysNum * 24 * 60 * 60 * 1000);
        qb.andWhere('e.created_at >= :since', { since });
      }
    }

    if (filters?.dateTo) {
      const to = new Date(`${String(filters.dateTo).slice(0, 10)}T23:59:59.999`);
      if (!Number.isNaN(to.getTime())) {
        qb.andWhere('e.created_at <= :to', { to });
      }
    }

    if (filters?.module && filters.module !== 'all') {
      qb.andWhere('e.module = :module', { module: filters.module });
    }

    if (filters?.action && filters.action !== 'all') {
      qb.andWhere('e.action = :action', { action: filters.action });
    }

    if (filters?.actor && filters.actor.trim()) {
      qb.andWhere('LOWER(e.actor_email) LIKE :actor', {
        actor: `%${filters.actor.trim().toLowerCase()}%`,
      });
    }

    if (filters?.search && filters.search.trim()) {
      const q = `%${filters.search.trim().toLowerCase()}%`;
      qb.andWhere(
        '(LOWER(e.entity_id) LIKE :q OR LOWER(e.entity_type) LIKE :q OR LOWER(e.summary) LIKE :q OR LOWER(e.actor_email) LIKE :q OR LOWER(CAST(e.changes_json AS TEXT)) LIKE :q)',
        { q },
      );
    }

    qb.orderBy('e.created_at', 'DESC').skip(offset).take(limit);

    const [events, total] = await qb.getManyAndCount();

    // Contadores rápidos sobre el mismo período
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const [todayCount, totalStored] = await Promise.all([
      this.repo
        .createQueryBuilder('e')
        .where('e.created_at >= :todayStart', { todayStart })
        .getCount(),
      this.repo.count(),
    ]);

    return {
      events,
      total,
      summary: {
        filteredTotal: total,
        todayCount,
        totalStored,
      },
    };
  }

  /**
   * Política de retención: purga eventos más antiguos que `retentionDays` (mínimo 30 días).
   */
  async purgeOlderThan(retentionDays = 180): Promise<{ deleted: number; cutoffDate: string }> {
    const safeDays = Math.max(30, Math.min(3650, Number(retentionDays) || 180));
    const cutoff = new Date(Date.now() - safeDays * 24 * 60 * 60 * 1000);
    const result = await this.repo
      .createQueryBuilder()
      .delete()
      .from(SystemAuditEventEntity)
      .where('created_at < :cutoff', { cutoff })
      .execute();

    this.logger.log(
      `[AUDIT-RETENTION] Purgados ${result.affected || 0} eventos anteriores a ${cutoff.toISOString()}`,
    );
    return {
      deleted: result.affected || 0,
      cutoffDate: cutoff.toISOString(),
    };
  }
}
