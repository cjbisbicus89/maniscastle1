-- Migration: 1765140000000-CreateRbacDynamicMenuTables
-- Cumple 🟡_ARCHITECTURE.md, 🟠_DATABASE.md y 🔴_CRITICAL.md
-- PostgreSQL schema para Roles Dinámicos, Árbol de Menú y Permisos RBAC

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS rbac_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  description TEXT NULL,
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMP NULL
);

CREATE INDEX IF NOT EXISTS idx_rbac_roles_active ON rbac_roles(is_active);
CREATE UNIQUE INDEX IF NOT EXISTS idx_rbac_roles_code ON rbac_roles(code);

CREATE TABLE IF NOT EXISTS rbac_menu_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(100) NOT NULL UNIQUE,
  parent_id UUID NULL REFERENCES rbac_menu_items(id) ON DELETE CASCADE,
  title VARCHAR(140) NOT NULL,
  url VARCHAR(255) NOT NULL DEFAULT '#',
  icon VARCHAR(64) NOT NULL DEFAULT 'page',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  shortcut VARCHAR(32) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMP NULL
);

CREATE INDEX IF NOT EXISTS idx_rbac_menu_items_parent_order ON rbac_menu_items(parent_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_rbac_menu_items_active ON rbac_menu_items(is_active);
CREATE UNIQUE INDEX IF NOT EXISTS idx_rbac_menu_items_code ON rbac_menu_items(code);

CREATE TABLE IF NOT EXISTS rbac_role_menu_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role_id UUID NOT NULL REFERENCES rbac_roles(id) ON DELETE CASCADE,
  menu_item_id UUID NOT NULL REFERENCES rbac_menu_items(id) ON DELETE CASCADE,
  can_view BOOLEAN NOT NULL DEFAULT FALSE,
  can_create BOOLEAN NOT NULL DEFAULT FALSE,
  can_edit BOOLEAN NOT NULL DEFAULT FALSE,
  can_delete BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_rbac_role_menu_perm UNIQUE (role_id, menu_item_id)
);

CREATE INDEX IF NOT EXISTS idx_rbac_perm_role_id ON rbac_role_menu_permissions(role_id);
CREATE INDEX IF NOT EXISTS idx_rbac_perm_menu_item_id ON rbac_role_menu_permissions(menu_item_id);
CREATE INDEX IF NOT EXISTS idx_rbac_perm_role_view ON rbac_role_menu_permissions(role_id, can_view);

CREATE TABLE IF NOT EXISTS rbac_user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  erpnext_user_email VARCHAR(255) NOT NULL,
  role_id UUID NOT NULL REFERENCES rbac_roles(id) ON DELETE CASCADE,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_rbac_user_role UNIQUE (erpnext_user_email, role_id)
);

CREATE INDEX IF NOT EXISTS idx_rbac_user_roles_erpnext_email ON rbac_user_roles(erpnext_user_email);
CREATE INDEX IF NOT EXISTS idx_rbac_user_roles_role_id ON rbac_user_roles(role_id);
