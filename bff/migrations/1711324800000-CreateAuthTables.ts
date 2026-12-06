/**
 * 🔐 MIGRATION: Create Sessions Table
 * 
 * IMPORTANTE: NO creamos tabla users porque ERPNext es la fuente de verdad.
 * Solo creamos tabla sessions para cache temporal de sesiones.
 */

import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAuthTables1711324800000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    // Crear tabla sessions (cache temporal, TTL < 15 min)
    await queryRunner.query(`
      CREATE TABLE sessions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        erpnext_user_email VARCHAR(255) NOT NULL,
        erpnext_sid VARCHAR(500) NOT NULL,
        access_token VARCHAR(500) NOT NULL,
        refresh_token VARCHAR(500) NOT NULL,
        expires_at TIMESTAMP NOT NULL,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      );
    `);

    // Crear índices en sessions
    await queryRunner.query(`
      CREATE INDEX idx_sessions_erpnext_user_email ON sessions(erpnext_user_email);
    `);

    await queryRunner.query(`
      CREATE INDEX idx_sessions_erpnext_sid ON sessions(erpnext_sid);
    `);

    await queryRunner.query(`
      CREATE INDEX idx_sessions_access_token ON sessions(access_token);
    `);

    await queryRunner.query(`
      CREATE INDEX idx_sessions_refresh_token ON sessions(refresh_token);
    `);

    await queryRunner.query(`
      CREATE INDEX idx_sessions_expires_at ON sessions(expires_at);
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS sessions CASCADE;`);
  }
}
