import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

export type SystemAuditAction =
  | 'CREAR'
  | 'MODIFICAR'
  | 'ELIMINAR'
  | 'ANULAR'
  | 'APROBAR'
  | 'RECHAZAR'
  | 'CAMBIO_ROL';

export interface AuditFieldChange {
  field: string;
  label: string;
  before: string | number | boolean | null;
  after: string | number | boolean | null;
}

/**
 * Bitácora automática de cambios del ERP (append-only / inmutable) optimizada para alto volumen.
 * - Columnas ligeras con índices compuestos para filtros instantáneos por fecha, módulo, usuario y documento.
 * - Columna JSONB privada `changes_json` que almacena únicamente el delta (campos que realmente cambiaron).
 */
@Entity('system_audit_events')
@Index('idx_sys_audit_created_at', ['createdAt'])
@Index('idx_sys_audit_module_created', ['module', 'createdAt'])
@Index('idx_sys_audit_actor_created', ['actorEmail', 'createdAt'])
@Index('idx_sys_audit_entity_created', ['entityId', 'createdAt'])
export class SystemAuditEventEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @Column({ name: 'actor_email', type: 'varchar', length: 150 })
  actorEmail: string;

  @Column({ name: 'actor_role', type: 'varchar', length: 80, nullable: true })
  actorRole: string | null;

  @Column({ name: 'module', type: 'varchar', length: 60 })
  module: string;

  @Column({ name: 'action', type: 'varchar', length: 30 })
  action: SystemAuditAction;

  @Column({ name: 'entity_type', type: 'varchar', length: 80 })
  entityType: string;

  @Column({ name: 'entity_id', type: 'varchar', length: 140 })
  entityId: string;

  @Column({ name: 'summary', type: 'varchar', length: 255 })
  summary: string;

  @Column({ name: 'http_method', type: 'varchar', length: 12, default: 'POST' })
  httpMethod: string;

  @Column({ name: 'route_path', type: 'varchar', length: 255, nullable: true })
  routePath: string | null;

  @Column({ name: 'ip_address', type: 'varchar', length: 64, nullable: true })
  ipAddress: string | null;

  /** Solo los campos que cambiaron (delta compacto en JSONB, ~85% menos espacio en disco) */
  @Column({ name: 'changes_json', type: 'jsonb', default: () => "'[]'" })
  changesJson: AuditFieldChange[];
}
