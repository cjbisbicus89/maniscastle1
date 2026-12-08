import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
  Check,
} from 'typeorm';
import { Length, Min } from 'class-validator';

/**
 * Tokens temporales de recuperación de contraseña por correo electrónico.
 * Almacena únicamente el hash SHA-256 del código de 6 dígitos (nunca en texto plano).
 */
@Entity('auth_password_resets')
@Check('chk_auth_password_resets_attempts_non_negative', '"attempts" >= 0')
@Index('idx_auth_password_resets_email_expires', ['erpnextUserEmail', 'expiresAt'])
export class AuthPasswordResetEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index('idx_auth_password_resets_erpnext_email')
  @Column({ name: 'erpnext_user_email', type: 'varchar', length: 255 })
  @Length(2, 255)
  erpnextUserEmail: string;

  @Column({ name: 'delivery_email', type: 'varchar', length: 255 })
  @Length(3, 255)
  deliveryEmail: string;

  @Column({ name: 'code_hash', type: 'varchar', length: 128 })
  codeHash: string;

  @Index('idx_auth_password_resets_expires_at')
  @Column({ name: 'expires_at', type: 'timestamp' })
  expiresAt: Date;

  @Column({ name: 'used_at', type: 'timestamp', nullable: true })
  usedAt: Date | null;

  @Column({ name: 'attempts', type: 'integer', default: 0 })
  @Min(0)
  attempts: number;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
