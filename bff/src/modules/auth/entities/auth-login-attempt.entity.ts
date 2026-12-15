import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  Check,
} from 'typeorm';
import { Length, Min } from 'class-validator';

/**
 * Controla intentos fallidos de inicio de sesión y bloqueo temporal por usuario.
 * Cumple 🔴_CRITICAL.md y 🟠_DATABASE.md: referencia erpnext_user_email sin duplicar tabla users.
 */
@Entity('auth_login_attempts')
@Check('chk_auth_login_attempts_non_negative', '"failed_attempts" >= 0')
export class AuthLoginAttemptEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('idx_auth_login_attempts_erpnext_email', { unique: true })
  @Column({ name: 'erpnext_user_email', type: 'varchar', length: 255, unique: true })
  @Length(2, 255)
  erpnextUserEmail: string;

  @Column({ name: 'failed_attempts', type: 'integer', default: 0 })
  @Min(0)
  failedAttempts: number;

  @Index('idx_auth_login_attempts_locked_until')
  @Column({ name: 'locked_until', type: 'timestamp', nullable: true })
  lockedUntil: Date | null;

  @Column({ name: 'last_attempt_at', type: 'timestamp', nullable: true })
  lastAttemptAt: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
