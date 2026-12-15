import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

export type DualControlStatus =
  | 'pending_create'
  | 'pending_update'
  | 'pending_delete'
  | 'approved'
  | 'rejected';

export interface AuditJsonPayload {
  title: string;
  module: string;
  actionType: string;
  severity: 'alta' | 'media' | 'baja';
  status: 'pendiente' | 'en_revision' | 'resuelto' | 'cerrado';
  referenceDocument?: string | null;
  responsible?: string | null;
  description: string;
  observations?: string | null;
  eventDate: string;
  customMeta?: Record<string, any>;
}

export interface DualControlHistoryEntry {
  action:
    | 'request_create'
    | 'request_update'
    | 'request_delete'
    | 'approve'
    | 'reject'
    | 'cancel_request';
  actor: string;
  timestamp: string;
  note?: string;
  snapshot?: Record<string, any> | null;
}

export interface DualControlMetadata {
  requestType: 'create' | 'update' | 'delete' | null;
  requestedBy: string;
  requestedAt: string;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  reviewNote?: string | null;
  previousStatus?: 'approved' | 'rejected' | null;
  history: DualControlHistoryEntry[];
}

/**
 * Tabla de Auditoría basada estrictamente en JSONB con Control Dual (Maker-Checker).
 * No almacena columnas planas de negocio: toda la información operativa y el historial
 * de cambios se persisten en documentos JSONB validados en PostgreSQL.
 */
@Entity('audit_json_records')
export class AuditRecordEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('idx_audit_json_records_code', { unique: true })
  @Column({ name: 'code', type: 'varchar', length: 40, unique: true })
  code: string;

  @Index('idx_audit_json_records_dual_status')
  @Column({
    name: 'dual_control_status',
    type: 'varchar',
    length: 30,
    default: 'pending_create',
  })
  dualControlStatus: DualControlStatus;

  /** Documento JSON oficial vigente del registro de auditoría */
  @Column({ name: 'payload_json', type: 'jsonb' })
  payloadJson: AuditJsonPayload;

  /** Propuesta JSON pendiente de aprobación por un segundo usuario (Checker) */
  @Column({ name: 'pending_payload_json', type: 'jsonb', nullable: true })
  pendingPayloadJson: AuditJsonPayload | null;

  /** Metadatos y trazabilidad completa de Control Dual (Maker -> Checker) en JSONB */
  @Column({ name: 'dual_control_json', type: 'jsonb' })
  dualControlJson: DualControlMetadata;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
