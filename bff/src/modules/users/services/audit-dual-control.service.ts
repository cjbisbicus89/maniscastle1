import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { z } from 'zod';
import {
  AuditRecordEntity,
  AuditJsonPayload,
  DualControlHistoryEntry,
  DualControlStatus,
} from '../entities/audit-record.entity';

/**
 * Esquema Zod del documento JSON de auditoría.
 * Es el contrato único: nada se persiste en PostgreSQL sin pasar esta validación.
 */
export const AuditJsonPayloadSchema = z
  .object({
    title: z.string().trim().min(3, 'El título debe tener al menos 3 caracteres').max(200),
    module: z.string().trim().min(1).max(80).default('General'),
    actionType: z.string().trim().min(1).max(80).default('Revisión'),
    severity: z.enum(['alta', 'media', 'baja']).default('media'),
    status: z.enum(['pendiente', 'en_revision', 'resuelto', 'cerrado']).default('pendiente'),
    referenceDocument: z.string().trim().max(120).nullable().optional(),
    responsible: z.string().trim().max(150).nullable().optional(),
    description: z.string().trim().min(5, 'La descripción debe tener al menos 5 caracteres').max(5000),
    observations: z.string().trim().max(5000).nullable().optional(),
    eventDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}/, 'Formato de fecha inválido (YYYY-MM-DD)')
      .default(() => new Date().toISOString().slice(0, 10)),
    customMeta: z.record(z.any()).optional(),
  })
  .passthrough();

export type AuditJsonInput = z.input<typeof AuditJsonPayloadSchema>;

export interface AuditJsonFilters {
  search?: string;
  module?: string;
  status?: string;
  severity?: string;
  dualStatus?: string;
  limit?: number | string;
  offset?: number | string;
}

export interface AuditJsonRecordView {
  id: string;
  code: string;
  dualControlStatus: DualControlStatus;
  payload: AuditJsonPayload;
  pendingPayload: AuditJsonPayload | null;
  dualControl: AuditRecordEntity['dualControlJson'];
  changedFields: string[];
  canApprove: boolean;
  canCancel: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const PENDING_STATES: DualControlStatus[] = ['pending_create', 'pending_update', 'pending_delete'];

function sameUser(a?: string | null, b?: string | null): boolean {
  return (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase();
}

function diffPayloadKeys(
  current: Record<string, any> | null | undefined,
  proposed: Record<string, any> | null | undefined,
): string[] {
  if (!current || !proposed) return [];
  const keys = new Set([...Object.keys(current), ...Object.keys(proposed)]);
  return Array.from(keys).filter(
    (k) => JSON.stringify(current[k] ?? null) !== JSON.stringify(proposed[k] ?? null),
  );
}

/**
 * Servicio de Auditoría con Control Dual (Maker-Checker) sobre documentos JSONB.
 *
 * Reglas:
 *  - Toda creación, modificación o eliminación se registra como SOLICITUD (Maker).
 *  - Un SEGUNDO usuario distinto (Checker) debe aprobar o rechazar la solicitud.
 *  - El Maker nunca puede aprobar su propia solicitud (segregación de funciones).
 *  - Cada transición queda en el historial JSON inmutable (dual_control_json.history).
 */
@Injectable()
export class AuditDualControlService {
  private readonly logger = new Logger(AuditDualControlService.name);

  constructor(
    @InjectRepository(AuditRecordEntity)
    private readonly repo: Repository<AuditRecordEntity>,
  ) {}

  // ---------------------------------------------------------------------------
  // Utilidades
  // ---------------------------------------------------------------------------

  private validatePayload(input: unknown): AuditJsonPayload {
    const rawObj =
      input && typeof input === 'object' && !Array.isArray(input)
        ? { ...(input as Record<string, any>) }
        : {};
    delete rawObj.__note;

    const parsed = AuditJsonPayloadSchema.safeParse(rawObj);
    if (!parsed.success) {
      const msg = parsed.error.issues
        .map((i) => `${i.path.join('.') || 'payload'}: ${i.message}`)
        .join(' | ');
      throw new BadRequestException(`Documento JSON inválido → ${msg}`);
    }
    const data = parsed.data;
    return {
      ...data,
      referenceDocument: data.referenceDocument || null,
      responsible: data.responsible || null,
      observations: data.observations || null,
    } as AuditJsonPayload;
  }

  private toView(entity: AuditRecordEntity, actor: string): AuditJsonRecordView {
    const isPending = PENDING_STATES.includes(entity.dualControlStatus);
    const requestedBy = entity.dualControlJson?.requestedBy;
    return {
      id: entity.id,
      code: entity.code,
      dualControlStatus: entity.dualControlStatus,
      payload: entity.payloadJson,
      pendingPayload: entity.pendingPayloadJson,
      dualControl: entity.dualControlJson,
      changedFields:
        entity.dualControlStatus === 'pending_update'
          ? diffPayloadKeys(entity.payloadJson, entity.pendingPayloadJson)
          : [],
      canApprove: isPending && !sameUser(requestedBy, actor),
      canCancel: isPending && sameUser(requestedBy, actor),
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    };
  }

  private pushHistory(
    entity: AuditRecordEntity,
    entry: Omit<DualControlHistoryEntry, 'timestamp'>,
  ): void {
    const history = Array.isArray(entity.dualControlJson?.history)
      ? entity.dualControlJson.history
      : [];
    entity.dualControlJson = {
      ...entity.dualControlJson,
      history: [...history, { ...entry, timestamp: new Date().toISOString() }],
    };
  }

  private async findEntity(id: string): Promise<AuditRecordEntity> {
    const entity = await this.repo.findOne({ where: { id } });
    if (!entity) {
      throw new NotFoundException(`Registro de auditoría ${id} no encontrado`);
    }
    return entity;
  }

  private async generateNextCode(): Promise<string> {
    const year = new Date().getFullYear();
    const prefix = `AUD-${year}-`;
    const rows = await this.repo
      .createQueryBuilder('r')
      .select('r.code', 'code')
      .where('r.code LIKE :prefix', { prefix: `${prefix}%` })
      .getRawMany<{ code: string }>();
    const max = rows.reduce((acc, r) => {
      const n = parseInt(String(r.code).replace(prefix, ''), 10);
      return Number.isNaN(n) ? acc : Math.max(acc, n);
    }, 0);
    return `${prefix}${String(max + 1).padStart(4, '0')}`;
  }

  // ---------------------------------------------------------------------------
  // Consultas
  // ---------------------------------------------------------------------------

  async list(filters: AuditJsonFilters, actor: string) {
    const limit = Math.max(1, Math.min(200, Number(filters?.limit) || 20));
    const offset = Math.max(0, Number(filters?.offset) || 0);
    const search = String(filters?.search || '').trim().toLowerCase();
    const isSet = (v?: string) => Boolean(v && v !== 'all');

    const all = await this.repo.find({ order: { createdAt: 'DESC' } });

    const effectivePayload = (e: AuditRecordEntity) =>
      e.dualControlStatus === 'pending_update' && e.pendingPayloadJson
        ? e.pendingPayloadJson
        : e.payloadJson;

    const summary = {
      total: all.length,
      approved: all.filter((e) => e.dualControlStatus === 'approved').length,
      pendingApproval: all.filter((e) => PENDING_STATES.includes(e.dualControlStatus)).length,
      awaitingMyApproval: all.filter(
        (e) =>
          PENDING_STATES.includes(e.dualControlStatus) &&
          !sameUser(e.dualControlJson?.requestedBy, actor),
      ).length,
      rejected: all.filter((e) => e.dualControlStatus === 'rejected').length,
      alta: all.filter((e) => e.payloadJson?.severity === 'alta').length,
      abiertos: all.filter(
        (e) => e.payloadJson?.status === 'pendiente' || e.payloadJson?.status === 'en_revision',
      ).length,
    };

    const filtered = all.filter((e) => {
      const p = e.payloadJson;
      if (isSet(filters.dualStatus)) {
        if (filters.dualStatus === 'pending') {
          if (!PENDING_STATES.includes(e.dualControlStatus)) return false;
        } else if (e.dualControlStatus !== filters.dualStatus) {
          return false;
        }
      }
      if (isSet(filters.module) && p?.module !== filters.module) return false;
      if (isSet(filters.status) && p?.status !== filters.status) return false;
      if (isSet(filters.severity) && p?.severity !== filters.severity) return false;
      if (search) {
        const haystack = `${e.code} ${JSON.stringify(effectivePayload(e))} ${JSON.stringify(
          e.dualControlJson?.requestedBy || '',
        )}`.toLowerCase();
        if (!haystack.includes(search)) return false;
      }
      return true;
    });

    return {
      records: filtered.slice(offset, offset + limit).map((e) => this.toView(e, actor)),
      total: filtered.length,
      summary,
    };
  }

  async getById(id: string, actor: string): Promise<AuditJsonRecordView> {
    return this.toView(await this.findEntity(id), actor);
  }

  // ---------------------------------------------------------------------------
  // Solicitudes (Maker)
  // ---------------------------------------------------------------------------

  async requestCreate(input: unknown, actor: string, note?: string) {
    const payload = this.validatePayload(input);
    const now = new Date().toISOString();

    const entity = this.repo.create({
      code: await this.generateNextCode(),
      dualControlStatus: 'pending_create',
      payloadJson: payload,
      pendingPayloadJson: null,
      dualControlJson: {
        requestType: 'create',
        requestedBy: actor,
        requestedAt: now,
        reviewedBy: null,
        reviewedAt: null,
        reviewNote: null,
        previousStatus: null,
        history: [
          {
            action: 'request_create',
            actor,
            timestamp: now,
            note: note || undefined,
            snapshot: payload as any,
          },
        ],
      },
    });

    const saved = await this.repo.save(entity);
    this.logger.log(`[DUAL-CONTROL] ${saved.code} creación solicitada por ${actor}`);
    return this.toView(saved, actor);
  }

  async requestUpdate(id: string, input: unknown, actor: string, note?: string) {
    const entity = await this.findEntity(id);
    if (PENDING_STATES.includes(entity.dualControlStatus)) {
      throw new ConflictException(
        `El registro ${entity.code} ya tiene una solicitud pendiente de aprobación. Debe resolverse primero.`,
      );
    }
    if (entity.dualControlStatus === 'rejected' && entity.dualControlJson?.requestType === 'create') {
      throw new ConflictException(
        `El registro ${entity.code} fue rechazado en su creación. Crea un nuevo registro.`,
      );
    }

    const proposed = this.validatePayload({ ...entity.payloadJson, ...(input as object) });
    const changed = diffPayloadKeys(entity.payloadJson, proposed);
    if (changed.length === 0) {
      throw new BadRequestException('No se detectaron cambios en el documento JSON.');
    }

    const previous = entity.dualControlStatus as 'approved' | 'rejected';
    entity.pendingPayloadJson = proposed;
    entity.dualControlStatus = 'pending_update';
    entity.dualControlJson = {
      ...entity.dualControlJson,
      requestType: 'update',
      requestedBy: actor,
      requestedAt: new Date().toISOString(),
      reviewedBy: null,
      reviewedAt: null,
      reviewNote: null,
      previousStatus: previous,
    };
    this.pushHistory(entity, {
      action: 'request_update',
      actor,
      note: note || `Campos modificados: ${changed.join(', ')}`,
      snapshot: proposed as any,
    });

    const saved = await this.repo.save(entity);
    this.logger.log(`[DUAL-CONTROL] ${saved.code} modificación solicitada por ${actor} (${changed.join(',')})`);
    return this.toView(saved, actor);
  }

  async requestDelete(id: string, actor: string, note?: string) {
    const entity = await this.findEntity(id);
    if (PENDING_STATES.includes(entity.dualControlStatus)) {
      throw new ConflictException(
        `El registro ${entity.code} ya tiene una solicitud pendiente de aprobación.`,
      );
    }
    const reason = String(note || '').trim();
    if (reason.length < 5) {
      throw new BadRequestException('Debes indicar el motivo de eliminación (mínimo 5 caracteres).');
    }

    const previous = entity.dualControlStatus as 'approved' | 'rejected';
    entity.dualControlStatus = 'pending_delete';
    entity.pendingPayloadJson = null;
    entity.dualControlJson = {
      ...entity.dualControlJson,
      requestType: 'delete',
      requestedBy: actor,
      requestedAt: new Date().toISOString(),
      reviewedBy: null,
      reviewedAt: null,
      reviewNote: null,
      previousStatus: previous,
    };
    this.pushHistory(entity, { action: 'request_delete', actor, note: reason });

    const saved = await this.repo.save(entity);
    this.logger.log(`[DUAL-CONTROL] ${saved.code} eliminación solicitada por ${actor}`);
    return this.toView(saved, actor);
  }

  async cancelRequest(id: string, actor: string) {
    const entity = await this.findEntity(id);
    if (!PENDING_STATES.includes(entity.dualControlStatus)) {
      throw new ConflictException(`El registro ${entity.code} no tiene solicitudes pendientes.`);
    }
    if (!sameUser(entity.dualControlJson?.requestedBy, actor)) {
      throw new ForbiddenException('Solo quien realizó la solicitud puede cancelarla.');
    }

    if (entity.dualControlStatus === 'pending_create') {
      await this.repo.delete({ id: entity.id });
      this.logger.log(`[DUAL-CONTROL] ${entity.code} solicitud de creación cancelada por ${actor}`);
      return { cancelled: true, removed: true, code: entity.code };
    }

    entity.dualControlStatus = entity.dualControlJson?.previousStatus || 'approved';
    entity.pendingPayloadJson = null;
    entity.dualControlJson = { ...entity.dualControlJson, requestType: null };
    this.pushHistory(entity, { action: 'cancel_request', actor });
    const saved = await this.repo.save(entity);
    this.logger.log(`[DUAL-CONTROL] ${saved.code} solicitud cancelada por ${actor}`);
    return { cancelled: true, removed: false, record: this.toView(saved, actor) };
  }

  // ---------------------------------------------------------------------------
  // Revisión (Checker)
  // ---------------------------------------------------------------------------

  private assertCanReview(entity: AuditRecordEntity, checker: string) {
    if (!PENDING_STATES.includes(entity.dualControlStatus)) {
      throw new ConflictException(`El registro ${entity.code} no tiene solicitudes pendientes.`);
    }
    if (sameUser(entity.dualControlJson?.requestedBy, checker)) {
      this.logger.warn(
        `[DUAL-CONTROL-BLOCK] ${checker} intentó auto-aprobar su propia solicitud en ${entity.code}`,
      );
      throw new ForbiddenException(
        'Control dual: no puedes aprobar o rechazar una solicitud realizada por ti mismo. Debe revisarla otro usuario autorizado.',
      );
    }
  }

  async approve(id: string, checker: string, note?: string) {
    const entity = await this.findEntity(id);
    this.assertCanReview(entity, checker);
    const requestType = entity.dualControlStatus;
    const reviewedAt = new Date().toISOString();

    if (requestType === 'pending_delete') {
      await this.repo.delete({ id: entity.id });
      this.logger.log(
        `[DUAL-CONTROL] ${entity.code} eliminación APROBADA por ${checker} (solicitó ${entity.dualControlJson?.requestedBy})`,
      );
      return { approved: true, removed: true, code: entity.code };
    }

    if (requestType === 'pending_update' && entity.pendingPayloadJson) {
      entity.payloadJson = entity.pendingPayloadJson;
    }
    entity.pendingPayloadJson = null;
    entity.dualControlStatus = 'approved';
    entity.dualControlJson = {
      ...entity.dualControlJson,
      reviewedBy: checker,
      reviewedAt,
      reviewNote: note || null,
    };
    this.pushHistory(entity, {
      action: 'approve',
      actor: checker,
      note: note || undefined,
      snapshot: entity.payloadJson as any,
    });

    const saved = await this.repo.save(entity);
    this.logger.log(`[DUAL-CONTROL] ${saved.code} ${requestType} APROBADO por ${checker}`);
    return { approved: true, removed: false, record: this.toView(saved, checker) };
  }

  async reject(id: string, checker: string, note?: string) {
    const entity = await this.findEntity(id);
    this.assertCanReview(entity, checker);
    const reason = String(note || '').trim();
    if (reason.length < 5) {
      throw new BadRequestException('Debes indicar el motivo del rechazo (mínimo 5 caracteres).');
    }

    const requestType = entity.dualControlStatus;
    entity.dualControlStatus =
      requestType === 'pending_create'
        ? 'rejected'
        : entity.dualControlJson?.previousStatus || 'approved';
    entity.pendingPayloadJson = null;
    entity.dualControlJson = {
      ...entity.dualControlJson,
      reviewedBy: checker,
      reviewedAt: new Date().toISOString(),
      reviewNote: reason,
    };
    this.pushHistory(entity, { action: 'reject', actor: checker, note: reason });

    const saved = await this.repo.save(entity);
    this.logger.log(`[DUAL-CONTROL] ${saved.code} ${requestType} RECHAZADO por ${checker}`);
    return { rejected: true, record: this.toView(saved, checker) };
  }
}
