import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';

export type EmailProviderType = 'gmail' | 'smtp' | 'resend';
export type EmailDeliveryMode = 'immediate' | 'digest';
export type EmailModuleKey =
  | 'compras'
  | 'produccion'
  | 'inventario'
  | 'ventas'
  | 'calidad'
  | 'auditoria';

export interface EmailModuleRule {
  enabled: boolean;
  mode: EmailDeliveryMode;
  recipients: string[];
}

export type EmailModulesConfig = Record<EmailModuleKey, EmailModuleRule>;

export const DEFAULT_EMAIL_MODULES: EmailModulesConfig = {
  compras: { enabled: true, mode: 'digest', recipients: [] },
  produccion: { enabled: true, mode: 'digest', recipients: [] },
  inventario: { enabled: true, mode: 'digest', recipients: [] },
  ventas: { enabled: false, mode: 'digest', recipients: [] },
  calidad: { enabled: true, mode: 'immediate', recipients: [] },
  auditoria: { enabled: true, mode: 'immediate', recipients: [] },
};

@Entity('email_manager_config')
export class EmailConfigEntity {
  @PrimaryColumn({ type: 'varchar', length: 32, default: 'default' })
  id: string;

  @Column({ type: 'boolean', default: true })
  enabled: boolean;

  @Column({ type: 'varchar', length: 20, default: 'gmail' })
  provider: EmailProviderType;

  @Column({ type: 'varchar', length: 180, default: 'smtp.gmail.com' })
  smtpHost: string;

  @Column({ type: 'int', default: 465 })
  smtpPort: number;

  @Column({ type: 'boolean', default: true })
  smtpSecure: boolean;

  @Column({ type: 'varchar', length: 180, default: '' })
  smtpUser: string;

  @Column({ type: 'varchar', length: 255, default: '' })
  smtpPass: string;

  @Column({ type: 'varchar', length: 120, default: 'Manis Castle ERP' })
  fromName: string;

  @Column({ type: 'varchar', length: 180, default: '' })
  fromEmail: string;

  @Column({ type: 'int', default: 30 })
  digestIntervalMinutes: number;

  @Column({ type: 'jsonb', default: () => `'${JSON.stringify(DEFAULT_EMAIL_MODULES)}'` })
  modules: EmailModulesConfig;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
