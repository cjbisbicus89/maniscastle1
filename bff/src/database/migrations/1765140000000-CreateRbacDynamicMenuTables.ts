import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableCheck,
  TableIndex,
  TableForeignKey,
  TableUnique,
} from 'typeorm';

export class CreateRbacDynamicMenuTables1765140000000 implements MigrationInterface {
  name = 'CreateRbacDynamicMenuTables1765140000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS "pgcrypto"');

    // 1. Tabla rbac_roles
    await queryRunner.createTable(
      new Table({
        name: 'rbac_roles',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true, default: 'gen_random_uuid()' },
          { name: 'code', type: 'varchar', length: '64', isNullable: false, isUnique: true },
          { name: 'name', type: 'varchar', length: '120', isNullable: false },
          { name: 'description', type: 'text', isNullable: true },
          { name: 'is_system', type: 'boolean', isNullable: false, default: false },
          { name: 'is_active', type: 'boolean', isNullable: false, default: true },
          { name: 'created_at', type: 'timestamp', isNullable: false, default: 'NOW()' },
          { name: 'updated_at', type: 'timestamp', isNullable: false, default: 'NOW()' },
          { name: 'deleted_at', type: 'timestamp', isNullable: true },
        ],
      }),
      true,
    );

    await queryRunner.createIndex(
      'rbac_roles',
      new TableIndex({ name: 'idx_rbac_roles_code', columnNames: ['code'], isUnique: true }),
    );
    await queryRunner.createIndex(
      'rbac_roles',
      new TableIndex({ name: 'idx_rbac_roles_active', columnNames: ['is_active'] }),
    );
    await queryRunner.createIndex(
      'rbac_roles',
      new TableIndex({
        name: 'idx_rbac_roles_active_not_deleted',
        columnNames: ['is_active'],
        where: '"deleted_at" IS NULL',
      }),
    );

    // 2. Tabla rbac_menu_items (árbol jerárquico)
    await queryRunner.createTable(
      new Table({
        name: 'rbac_menu_items',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true, default: 'gen_random_uuid()' },
          { name: 'code', type: 'varchar', length: '100', isNullable: false, isUnique: true },
          { name: 'parent_id', type: 'uuid', isNullable: true },
          { name: 'title', type: 'varchar', length: '140', isNullable: false },
          { name: 'url', type: 'varchar', length: '255', isNullable: false, default: "'#'" },
          { name: 'icon', type: 'varchar', length: '64', isNullable: false, default: "'page'" },
          { name: 'sort_order', type: 'integer', isNullable: false, default: 0 },
          { name: 'is_active', type: 'boolean', isNullable: false, default: true },
          { name: 'shortcut', type: 'varchar', length: '32', isNullable: true },
          { name: 'created_at', type: 'timestamp', isNullable: false, default: 'NOW()' },
          { name: 'updated_at', type: 'timestamp', isNullable: false, default: 'NOW()' },
          { name: 'deleted_at', type: 'timestamp', isNullable: true },
        ],
        checks: [
          new TableCheck({
            name: 'chk_rbac_menu_items_sort_order',
            expression: '"sort_order" >= 0',
          }),
        ],
      }),
      true,
    );

    await queryRunner.createForeignKey(
      'rbac_menu_items',
      new TableForeignKey({
        name: 'fk_rbac_menu_items_rbac_menu_items_parent_id',
        columnNames: ['parent_id'],
        referencedTableName: 'rbac_menu_items',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );
    await queryRunner.createIndex(
      'rbac_menu_items',
      new TableIndex({ name: 'idx_rbac_menu_items_code', columnNames: ['code'], isUnique: true }),
    );
    await queryRunner.createIndex(
      'rbac_menu_items',
      new TableIndex({ name: 'idx_rbac_menu_items_parent_order', columnNames: ['parent_id', 'sort_order'] }),
    );
    await queryRunner.createIndex(
      'rbac_menu_items',
      new TableIndex({ name: 'idx_rbac_menu_items_active', columnNames: ['is_active'] }),
    );
    await queryRunner.createIndex(
      'rbac_menu_items',
      new TableIndex({
        name: 'idx_rbac_menu_items_active_not_deleted',
        columnNames: ['parent_id', 'sort_order'],
        where: '"deleted_at" IS NULL',
      }),
    );

    // 3. Tabla rbac_role_menu_permissions
    await queryRunner.createTable(
      new Table({
        name: 'rbac_role_menu_permissions',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true, default: 'gen_random_uuid()' },
          { name: 'role_id', type: 'uuid', isNullable: false },
          { name: 'menu_item_id', type: 'uuid', isNullable: false },
          { name: 'can_view', type: 'boolean', isNullable: false, default: false },
          { name: 'can_create', type: 'boolean', isNullable: false, default: false },
          { name: 'can_edit', type: 'boolean', isNullable: false, default: false },
          { name: 'can_delete', type: 'boolean', isNullable: false, default: false },
          { name: 'created_at', type: 'timestamp', isNullable: false, default: 'NOW()' },
          { name: 'updated_at', type: 'timestamp', isNullable: false, default: 'NOW()' },
        ],
        uniques: [
          new TableUnique({
            name: 'uq_rbac_role_menu_perm',
            columnNames: ['role_id', 'menu_item_id'],
          }),
        ],
      }),
      true,
    );

    await queryRunner.createForeignKey(
      'rbac_role_menu_permissions',
      new TableForeignKey({
        name: 'fk_rbac_role_menu_permissions_rbac_roles_role_id',
        columnNames: ['role_id'],
        referencedTableName: 'rbac_roles',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );
    await queryRunner.createForeignKey(
      'rbac_role_menu_permissions',
      new TableForeignKey({
        name: 'fk_rbac_role_menu_permissions_rbac_menu_items_menu_item_id',
        columnNames: ['menu_item_id'],
        referencedTableName: 'rbac_menu_items',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );
    await queryRunner.createIndex(
      'rbac_role_menu_permissions',
      new TableIndex({ name: 'idx_rbac_perm_role_id', columnNames: ['role_id'] }),
    );
    await queryRunner.createIndex(
      'rbac_role_menu_permissions',
      new TableIndex({ name: 'idx_rbac_perm_menu_item_id', columnNames: ['menu_item_id'] }),
    );
    await queryRunner.createIndex(
      'rbac_role_menu_permissions',
      new TableIndex({ name: 'idx_rbac_perm_role_view', columnNames: ['role_id', 'can_view'] }),
    );

    // 4. Tabla rbac_user_roles (referencia a ERPNext sin FK externa)
    await queryRunner.createTable(
      new Table({
        name: 'rbac_user_roles',
        columns: [
          { name: 'id', type: 'uuid', isPrimary: true, default: 'gen_random_uuid()' },
          { name: 'erpnext_user_email', type: 'varchar', length: '255', isNullable: false },
          { name: 'role_id', type: 'uuid', isNullable: false },
          { name: 'is_primary', type: 'boolean', isNullable: false, default: false },
          { name: 'created_at', type: 'timestamp', isNullable: false, default: 'NOW()' },
          { name: 'updated_at', type: 'timestamp', isNullable: false, default: 'NOW()' },
        ],
        uniques: [
          new TableUnique({
            name: 'uq_rbac_user_role',
            columnNames: ['erpnext_user_email', 'role_id'],
          }),
        ],
      }),
      true,
    );

    await queryRunner.createForeignKey(
      'rbac_user_roles',
      new TableForeignKey({
        name: 'fk_rbac_user_roles_rbac_roles_role_id',
        columnNames: ['role_id'],
        referencedTableName: 'rbac_roles',
        referencedColumnNames: ['id'],
        onDelete: 'CASCADE',
      }),
    );
    await queryRunner.createIndex(
      'rbac_user_roles',
      new TableIndex({ name: 'idx_rbac_user_roles_erpnext_email', columnNames: ['erpnext_user_email'] }),
    );
    await queryRunner.createIndex(
      'rbac_user_roles',
      new TableIndex({ name: 'idx_rbac_user_roles_role_id', columnNames: ['role_id'] }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('rbac_user_roles', true, true, true);
    await queryRunner.dropTable('rbac_role_menu_permissions', true, true, true);
    await queryRunner.dropTable('rbac_menu_items', true, true, true);
    await queryRunner.dropTable('rbac_roles', true, true, true);
  }
}
