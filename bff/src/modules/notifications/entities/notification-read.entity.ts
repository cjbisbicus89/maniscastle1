import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

/**
 * Persistencia en PostgreSQL del estado de lectura de notificaciones por usuario.
 * Referencia erpnext_user_email sin duplicar la tabla maestra de usuarios de ERPNext.
 */
@Entity('notification_reads')
@Index('idx_notification_reads_user_key', ['erpnextUserEmail', 'notificationKey'], {
  unique: true,
})
export class NotificationReadEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('idx_notification_reads_user')
  @Column({ name: 'erpnext_user_email', type: 'varchar', length: 255 })
  erpnextUserEmail: string;

  @Column({ name: 'notification_key', type: 'varchar', length: 255 })
  notificationKey: string;

  @CreateDateColumn({ name: 'read_at' })
  readAt: Date;
}
