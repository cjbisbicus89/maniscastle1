import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableCheck,
  TableIndex,
} from 'typeorm';

export class CreateAuthSecurityTables1765150000000 implements MigrationInterface {
  name = 'CreateAuthSecurityTables1765150000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS "pgcrypto"');

    await queryRunner.createTable(
      new Table({
        name: 'auth_login_attempts',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true, default: 'gen_random_uuid()' },
          { name: 'erpnext_user_email', type: 'varchar', length: '255', isNullable: false, isUnique: true },
          { name: 'failed_attempts', type: 'integer', isNullable: false, default: 0 },
          { name: 'locked_until', type: 'timestamp', isNullable: true },
          { name: 'last_attempt_at', type: 'timestamp', isNullable: true },
          { name: 'created_at', type: 'timestamp', isNullable: false, default: 'NOW()' },
          { name: 'updated_at', type: 'timestamp', isNullable: false, default: 'NOW()' },
        ],
        checks: [
          new TableCheck({
            name: 'chk_auth_login_attempts_non_negative',
            expression: '"failed_attempts" >= 0',
          }),
        ],
      }),
      true,
    );

    await queryRunner.createIndex(
      'auth_login_attempts',
      new TableIndex({
        name: 'idx_auth_login_attempts_erpnext_email',
        columnNames: ['erpnext_user_email'],
        isUnique: true,
      }),
    );
    await queryRunner.createIndex(
      'auth_login_attempts',
      new TableIndex({
        name: 'idx_auth_login_attempts_locked_until',
        columnNames: ['locked_until'],
      }),
    );

    await queryRunner.createTable(
      new Table({
        name: 'auth_password_resets',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true, default: 'gen_random_uuid()' },
          { name: 'erpnext_user_email', type: 'varchar', length: '255', isNullable: false },
          { name: 'delivery_email', type: 'varchar', length: '255', isNullable: false },
          { name: 'code_hash', type: 'varchar', length: '128', isNullable: false },
          { name: 'expires_at', type: 'timestamp', isNullable: false },
          { name: 'used_at', type: 'timestamp', isNullable: true },
          { name: 'attempts', type: 'integer', isNullable: false, default: 0 },
          { name: 'created_at', type: 'timestamp', isNullable: false, default: 'NOW()' },
        ],
        checks: [
          new TableCheck({
            name: 'chk_auth_password_resets_attempts_non_negative',
            expression: '"attempts" >= 0',
          }),
        ],
      }),
      true,
    );

    await queryRunner.createIndex(
      'auth_password_resets',
      new TableIndex({
        name: 'idx_auth_password_resets_erpnext_email',
        columnNames: ['erpnext_user_email'],
      }),
    );
    await queryRunner.createIndex(
      'auth_password_resets',
      new TableIndex({
        name: 'idx_auth_password_resets_expires_at',
        columnNames: ['expires_at'],
      }),
    );
    await queryRunner.createIndex(
      'auth_password_resets',
      new TableIndex({
        name: 'idx_auth_password_resets_email_expires',
        columnNames: ['erpnext_user_email', 'expires_at'],
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('auth_password_resets', true, true, true);
    await queryRunner.dropTable('auth_login_attempts', true, true, true);
  }
}
