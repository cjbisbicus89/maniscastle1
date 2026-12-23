import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';

export type EmailLogStatus = 'QUEUED' | 'SENT' | 'MOCKED' | 'FAILED';

@Entity('email_manager_logs')
@Index(['status', 'createdAt'])
@Index(['module', 'createdAt'])
export class EmailLogEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 40, default: 'sistema' })
  module: string;

  @Column({ type: 'varchar', length: 80, default: 'notification' })
  eventKey: string;

  @Column({ type: 'varchar', length: 255 })
  recipient: string;

  @Column({ type: 'varchar', length: 255 })
  subject: string;

  @Column({ type: 'text', default: '' })
  summaryText: string;

  @Column({ type: 'text', default: '' })
  htmlBody: string;

  @Column({ type: 'varchar', length: 20, default: 'immediate' })
  mode: string;

  @Column({ type: 'varchar', length: 20, default: 'QUEUED' })
  status: EmailLogStatus;

  @Column({ type: 'text', nullable: true })
  errorMessage: string | null;

  @Column({ type: 'varchar', length: 180, nullable: true })
  providerMessageId: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  sentAt: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
