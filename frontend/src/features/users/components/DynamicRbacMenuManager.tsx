'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  rbacMenuApi,
  type RbacRoleItem,
  type RbacMenuFlatItem,
  type RolePermissionMatrixRow,
  type ErpUserRoleRow,
} from '@/services/api/rbac-menu.api';
import {
  notifyRbacMenuUpdated,
  useDynamicMenu,
} from '@/hooks/use-dynamic-menu';
import { Icons } from '@/components/icons';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import {
  IconCheck,
  IconChevronDown,
  IconChevronRight,
  IconEdit,
  IconFolder,
  IconFolderOpen,
  IconKey,
  IconLayoutList,
  IconPlus,
  IconRefresh,
  IconShield,
  IconTrash,
  IconUsers,
  IconX,
} from '@tabler/icons-react';

const AVAILABLE_ICONS = Object.keys(Icons).sort();

interface PermissionTreeNode extends RolePermissionMatrixRow {
  children: PermissionTreeNode[];
}

interface MenuItemTreeNode extends RbacMenuFlatItem {
  children: MenuItemTreeNode[];
}

function buildPermissionTree(rows: RolePermissionMatrixRow[]): PermissionTreeNode[] {
  const map = new Map<string, PermissionTreeNode>();
  for (const r of rows) {
    map.set(r.menuItemId, { ...r, children: [] });
  }
  const roots: PermissionTreeNode[] = [];
  for (const node of map.values()) {
    if (node.parentId && map.has(node.parentId)) {
      map.get(node.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }
  const sortRecursive = (nodes: PermissionTreeNode[]) => {
    nodes.sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title));
    for (const n of nodes) sortRecursive(n.children);
  };
  sortRecursive(roots);
  return roots;
}

function buildMenuFlatTree(rows: RbacMenuFlatItem[]): MenuItemTreeNode[] {
  const map = new Map<string, MenuItemTreeNode>();
  for (const r of rows) {
    map.set(r.id, { ...r, children: [] });
  }
  const roots: MenuItemTreeNode[] = [];
  for (const node of map.values()) {
    if (node.parentId && map.has(node.parentId)) {
      map.get(node.parentId)!.children.push(node);
    } else {
      roots.push(node);
    }
  }
  const sortRecursive = (nodes: MenuItemTreeNode[]) => {
    nodes.sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title));
    for (const n of nodes) sortRecursive(n.children);
  };
  sortRecursive(roots);
  return roots;
}

function collectDescendantIds(
  rootId: string,
  childrenMap: Map<string, string[]>
): string[] {
  const result: string[] = [rootId];
  const stack = [...(childrenMap.get(rootId) || [])];
  while (stack.length > 0) {
    const id = stack.pop()!;
    result.push(id);
    const kids = childrenMap.get(id);
    if (kids?.length) stack.push(...kids);
  }
  return result;
}

function collectAncestorIds(
  startId: string,
  parentMap: Map<string, string | null>
): string[] {
  const ancestors: string[] = [];
  let curr = parentMap.get(startId) || null;
  const visited = new Set<string>([startId]);
  while (curr && !visited.has(curr)) {
    visited.add(curr);
    ancestors.push(curr);
    curr = parentMap.get(curr) || null;
  }
  return ancestors;
}

export function DynamicRbacMenuManager() {
  const { activeRole, switchActiveRole } = useDynamicMenu();

  const [roles, setRoles] = useState<RbacRoleItem[]>([]);
  const [menuItems, setMenuItems] = useState<RbacMenuFlatItem[]>([]);
  const [usersData, setUsersData] = useState<ErpUserRoleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Estado formulario Rol
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);
  const [roleForm, setRoleForm] = useState({
    code: '',
    name: '',
    description: '',
    cloneFromRoleId: '',
    isActive: true,
  });
  const [savingRole, setSavingRole] = useState(false);

  // Estado árbol de permisos por rol
  const [selectedRoleId, setSelectedRoleId] = useState<string>('');
  const [matrix, setMatrix] = useState<RolePermissionMatrixRow[]>([]);
  const [loadingMatrix, setLoadingMatrix] = useState(false);
  const [savingMatrix, setSavingMatrix] = useState(false);
  const [expandedPermNodes, setExpandedPermNodes] = useState<Set<string>>(new Set());

  // Estado árbol y formulario de Ítems de Menú
  const [editingMenuId, setEditingMenuId] = useState<string | null>(null);
  const [menuForm, setMenuForm] = useState({
    code: '',
    parentId: '',
    title: '',
    url: '/dashboard/',
    icon: 'page',
    sortOrder: 100,
    isActive: true,
  });
  const [savingMenu, setSavingMenu] = useState(false);
  const [expandedMenuNodes, setExpandedMenuNodes] = useState<Set<string>>(new Set());

  // Estado Usuarios <-> Roles
  const [userRoleDrafts, setUserRoleDrafts] = useState<Record<string, string[]>>({});
  const [savingUserEmail, setSavingUserEmail] = useState<string | null>(null);
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserRoleId, setNewUserRoleId] = useState('');

  const showMessage = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  const loadAll = async () => {
    setLoading(true);
    try {
      const [rolesRes, menuRes, usersRes] = await Promise.all([
        rbacMenuApi.getRoles(),
        rbacMenuApi.getMenuItems(),
        rbacMenuApi.getUserRoles(),
      ]);
      setRoles(rolesRes);
      setMenuItems(menuRes.flat);
      setUsersData(usersRes.users);

      // Expandir por defecto los nodos raíz del árbol de menú
      setExpandedMenuNodes((prev) => {
        if (prev.size > 0) return prev;
        return new Set(menuRes.flat.filter((m) => !m.parentId).map((m) => m.id));
      });

      const drafts: Record<string, string[]> = {};
      for (const u of usersRes.users) {
        drafts[u.email] = u.roles.map((r) => r.id);
      }
      setUserRoleDrafts(drafts);

      if (!selectedRoleId && rolesRes.length > 0) {
        setSelectedRoleId(rolesRes[0].id);
      }
      if (!newUserRoleId && rolesRes.length > 0) {
        setNewUserRoleId(rolesRes[0].id);
      }
    } catch (error: any) {
      showMessage('error', error?.message || 'Error cargando configuración desde PostgreSQL');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!selectedRoleId) return;
    let cancelled = false;
    setLoadingMatrix(true);
    rbacMenuApi
      .getRolePermissions(selectedRoleId)
      .then((res) => {
        if (!cancelled) {
          setMatrix(res.permissions);
          setExpandedPermNodes(
            new Set(res.permissions.filter((m) => !m.parentId).map((m) => m.menuItemId))
          );
        }
      })
      .catch((err) => {
        if (!cancelled) showMessage('error', err?.message || 'Error cargando permisos del rol');
      })
      .finally(() => {
        if (!cancelled) setLoadingMatrix(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedRoleId]);

  // Árboles calculados
  const permissionTree = useMemo(() => buildPermissionTree(matrix), [matrix]);
  const menuTree = useMemo(() => buildMenuFlatTree(menuItems), [menuItems]);

  // Mapas para cascada padre <-> hijos en permisos
  const permRelationMaps = useMemo(() => {
    const childrenMap = new Map<string, string[]>();
    const parentMap = new Map<string, string | null>();
    for (const row of matrix) {
      parentMap.set(row.menuItemId, row.parentId);
      if (row.parentId) {
        const list = childrenMap.get(row.parentId) || [];
        list.push(row.menuItemId);
        childrenMap.set(row.parentId, list);
      }
    }
    return { childrenMap, parentMap };
  }, [matrix]);

  // Opciones jerárquicas para el selector "Menú padre" (soporta multinivel)
  const parentOptions = useMemo(() => {
    const options: Array<{ id: string; label: string }> = [];
    const walk = (nodes: MenuItemTreeNode[], prefix: string) => {
      for (const n of nodes) {
        if (n.id === editingMenuId) continue;
        const label = prefix ? `${prefix} › ${n.title}` : n.title;
        options.push({ id: n.id, label });
        walk(n.children, label);
      }
    };
    walk(menuTree, '');
    return options;
  }, [menuTree, editingMenuId]);

  // ============================================================================
  // HANDLERS: EXPANDIR / COLAPSAR ÁRBOLES
  // ============================================================================

  const toggleExpandPerm = (id: string) => {
    setExpandedPermNodes((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAllPerms = () => {
    setExpandedPermNodes(new Set(matrix.map((m) => m.menuItemId)));
  };

  const collapseAllPerms = () => {
    setExpandedPermNodes(new Set());
  };

  const toggleExpandMenu = (id: string) => {
    setExpandedMenuNodes((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAllMenus = () => {
    setExpandedMenuNodes(new Set(menuItems.map((m) => m.id)));
  };

  const collapseAllMenus = () => {
    setExpandedMenuNodes(new Set());
  };

  // ============================================================================
  // HANDLERS: ROLES
  // ============================================================================

  const resetRoleForm = () => {
    setEditingRoleId(null);
    setRoleForm({
      code: '',
      name: '',
      description: '',
      cloneFromRoleId: '',
      isActive: true,
    });
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleForm.code.trim() || !roleForm.name.trim()) {
      showMessage('error', 'Ingresa código y nombre del rol');
      return;
    }
    setSavingRole(true);
    try {
      if (editingRoleId) {
        await rbacMenuApi.updateRole(editingRoleId, {
          code: roleForm.code,
          name: roleForm.name,
          description: roleForm.description,
          isActive: roleForm.isActive,
        });
        showMessage('success', 'Rol actualizado correctamente');
      } else {
        const created = await rbacMenuApi.createRole({
          code: roleForm.code,
          name: roleForm.name,
          description: roleForm.description,
          isActive: roleForm.isActive,
          cloneFromRoleId: roleForm.cloneFromRoleId || undefined,
        });
        setSelectedRoleId(created.id);
        showMessage('success', `Rol "${created.name}" creado en PostgreSQL`);
      }
      resetRoleForm();
      await loadAll();
      notifyRbacMenuUpdated();
    } catch (error: any) {
      showMessage('error', error?.message || 'No se pudo guardar el rol');
    } finally {
      setSavingRole(false);
    }
  };

  const handleEditRole = (role: RbacRoleItem) => {
    setEditingRoleId(role.id);
    setRoleForm({
      code: role.code,
      name: role.name,
      description: role.description || '',
      cloneFromRoleId: '',
      isActive: role.isActive,
    });
  };

  const handleDeleteRole = async (role: RbacRoleItem) => {
    if (role.isSystem) return;
    if (!window.confirm(`¿Eliminar el rol "${role.name}"? Esta acción quitará sus permisos.`)) return;
    try {
      await rbacMenuApi.deleteRole(role.id);
      if (selectedRoleId === role.id) setSelectedRoleId('');
      showMessage('success', `Rol "${role.name}" eliminado`);
      await loadAll();
      notifyRbacMenuUpdated();
    } catch (error: any) {
      showMessage('error', error?.message || 'No se pudo eliminar el rol');
    }
  };

  // ============================================================================
  // HANDLERS: ÁRBOL DE PERMISOS EN CASCADA
  // ============================================================================

  const toggleTreePermission = (
    menuItemId: string,
    field: 'canView' | 'canCreate' | 'canEdit' | 'canDelete',
    checked: boolean
  ) => {
    const targetIds = new Set(
      collectDescendantIds(menuItemId, permRelationMaps.childrenMap)
    );
    const ancestorIds = checked
      ? new Set(collectAncestorIds(menuItemId, permRelationMaps.parentMap))
      : new Set<string>();

    setMatrix((prev) =>
      prev.map((row) => {
        // Aplicar en cascada al nodo y todos sus descendientes
        if (targetIds.has(row.menuItemId)) {
          if (field === 'canView' && !checked) {
            return {
              ...row,
              canView: false,
              canCreate: false,
              canEdit: false,
              canDelete: false,
            };
          }
          return {
            ...row,
            [field]: checked,
            canView: field === 'canView' ? checked : checked ? true : row.canView,
          };
        }
        // Si activamos un hijo, asegurar que los padres sean visibles en el menú
        if (ancestorIds.has(row.menuItemId) && checked) {
          return { ...row, canView: true };
        }
        return row;
      })
    );
  };

  const applyPresetToMatrix = (preset: 'all' | 'readonly' | 'none') => {
    setMatrix((prev) =>
      prev.map((row) => {
        if (preset === 'all') {
          return { ...row, canView: true, canCreate: true, canEdit: true, canDelete: true };
        }
        if (preset === 'readonly') {
          return { ...row, canView: true, canCreate: false, canEdit: false, canDelete: false };
        }
        return { ...row, canView: false, canCreate: false, canEdit: false, canDelete: false };
      })
    );
  };

  const handleSavePermissions = async () => {
    if (!selectedRoleId) return;
    setSavingMatrix(true);
    try {
      await rbacMenuApi.updateRolePermissions(
        selectedRoleId,
        matrix.map((m) => ({
          menuItemId: m.menuItemId,
          canView: m.canView,
          canCreate: m.canCreate,
          canEdit: m.canEdit,
          canDelete: m.canDelete,
        }))
      );
      showMessage('success', 'Árbol de permisos guardado en PostgreSQL. El menú lateral ya se actualizó.');
      await loadAll();
      notifyRbacMenuUpdated();
    } catch (error: any) {
      showMessage('error', error?.message || 'Error guardando permisos');
    } finally {
      setSavingMatrix(false);
    }
  };

  // ============================================================================
  // HANDLERS: ÍTEMS DEL MENÚ (ÁRBOL)
  // ============================================================================

  const resetMenuForm = () => {
    setEditingMenuId(null);
    setMenuForm({
      code: '',
      parentId: '',
      title: '',
      url: '/dashboard/',
      icon: 'page',
      sortOrder: 100,
      isActive: true,
    });
  };

  const handlePrepareChildItem = (parent: MenuItemTreeNode) => {
    setEditingMenuId(null);
    setMenuForm({
      code: `${parent.code}.`,
      parentId: parent.id,
      title: '',
      url: parent.url && parent.url !== '#' ? `${parent.url}/` : '/dashboard/',
      icon: 'page',
      sortOrder: (parent.children.length + 1) * 10,
      isActive: true,
    });
    setExpandedMenuNodes((prev) => new Set(prev).add(parent.id));
  };

  const handleSaveMenuItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!menuForm.code.trim() || !menuForm.title.trim()) {
      showMessage('error', 'Ingresa código y título del ítem de menú');
      return;
    }
    setSavingMenu(true);
    try {
      const payload = {
        code: menuForm.code,
        parentId: menuForm.parentId || null,
        title: menuForm.title,
        url: menuForm.url || '#',
        icon: menuForm.icon || 'page',
        sortOrder: Number(menuForm.sortOrder) || 0,
        isActive: menuForm.isActive,
      };
      if (editingMenuId) {
        await rbacMenuApi.updateMenuItem(editingMenuId, payload);
        showMessage('success', 'Ítem de menú actualizado');
      } else {
        await rbacMenuApi.createMenuItem(payload);
        showMessage('success', 'Nuevo ítem agregado al árbol del menú');
      }
      resetMenuForm();
      await loadAll();
      notifyRbacMenuUpdated();
    } catch (error: any) {
      showMessage('error', error?.message || 'Error guardando ítem de menú');
    } finally {
      setSavingMenu(false);
    }
  };

  const handleEditMenuItem = (item: RbacMenuFlatItem) => {
    setEditingMenuId(item.id);
    setMenuForm({
      code: item.code,
      parentId: item.parentId || '',
      title: item.title,
      url: item.url,
      icon: item.icon || 'page',
      sortOrder: item.sortOrder,
      isActive: item.isActive,
    });
  };

  const handleToggleMenuActive = async (item: RbacMenuFlatItem) => {
    try {
      await rbacMenuApi.updateMenuItem(item.id, { isActive: !item.isActive });
      await loadAll();
      notifyRbacMenuUpdated();
    } catch (error: any) {
      showMessage('error', error?.message || 'No se pudo cambiar el estado del ítem');
    }
  };

  const handleDeleteMenuItem = async (item: RbacMenuFlatItem) => {
    if (!window.confirm(`¿Eliminar "${item.title}" y sus submenús del árbol?`)) return;
    try {
      await rbacMenuApi.deleteMenuItem(item.id);
      showMessage('success', `Ítem "${item.title}" eliminado del árbol`);
      await loadAll();
      notifyRbacMenuUpdated();
    } catch (error: any) {
      showMessage('error', error?.message || 'No se pudo eliminar el ítem');
    }
  };

  // ============================================================================
  // HANDLERS: USUARIOS Y ROLES
  // ============================================================================

  const toggleUserRoleDraft = (email: string, roleId: string, checked: boolean) => {
    setUserRoleDrafts((prev) => {
      const current = new Set(prev[email] || []);
      if (checked) current.add(roleId);
      else current.delete(roleId);
      return { ...prev, [email]: Array.from(current) };
    });
  };

  const handleSaveUserRoles = async (email: string) => {
    const roleIds = userRoleDrafts[email] || [];
    if (roleIds.length === 0) {
      showMessage('error', 'Selecciona al menos un rol para el usuario');
      return;
    }
    setSavingUserEmail(email);
    try {
      await rbacMenuApi.assignUserRoles(email, { roleIds, primaryRoleId: roleIds[0] });
      showMessage('success', `Roles actualizados para ${email}`);
      await loadAll();
      notifyRbacMenuUpdated();
    } catch (error: any) {
      showMessage('error', error?.message || 'Error guardando roles del usuario');
    } finally {
      setSavingUserEmail(null);
    }
  };

  const handleAssignNewUserEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserEmail.trim() || !newUserRoleId) {
      showMessage('error', 'Ingresa el correo/usuario de ERPNext y selecciona un rol');
      return;
    }
    setSavingUserEmail(newUserEmail.trim());
    try {
      await rbacMenuApi.assignUserRoles(newUserEmail.trim(), {
        roleIds: [newUserRoleId],
        primaryRoleId: newUserRoleId,
      });
      setNewUserEmail('');
      showMessage('success', 'Usuario vinculado al rol correctamente');
      await loadAll();
      notifyRbacMenuUpdated();
    } catch (error: any) {
      showMessage('error', error?.message || 'Error asignando rol');
    } finally {
      setSavingUserEmail(null);
    }
  };

  // ============================================================================
  // RENDER RECURSIVO: ÁRBOL DE PERMISOS
  // ============================================================================

  const renderPermissionNode = (node: PermissionTreeNode, depth: number) => {
    const hasChildren = node.children.length > 0;
    const isExpanded = expandedPermNodes.has(node.menuItemId);
    const activeChildrenCount = node.children.filter((c) => c.canView).length;
    const NodeIcon =
      node.icon && Icons[node.icon as keyof typeof Icons]
        ? Icons[node.icon as keyof typeof Icons]
        : Icons.page;

    return (
      <div key={node.menuItemId} className={depth > 0 ? 'ml-5 border-l-2 border-dashed border-muted-foreground/25 pl-3' : ''}>
        <div
          className={`my-1.5 flex flex-col justify-between gap-3 rounded-lg border px-3 py-2.5 transition sm:flex-row sm:items-center ${
            depth === 0
              ? 'border-border bg-card shadow-xs'
              : 'border-border/70 bg-muted/20 hover:bg-muted/35'
          }`}
        >
          {/* Rama izquierda: expand + icono + título */}
          <div className='flex min-w-0 items-center gap-2'>
            {hasChildren ? (
              <button
                type='button'
                onClick={() => toggleExpandPerm(node.menuItemId)}
                className='flex h-6 w-6 shrink-0 items-center justify-center rounded hover:bg-muted'
                aria-label={isExpanded ? 'Colapsar rama' : 'Expandir rama'}
              >
                {isExpanded ? (
                  <IconChevronDown className='h-4 w-4 text-muted-foreground' />
                ) : (
                  <IconChevronRight className='h-4 w-4 text-muted-foreground' />
                )}
              </button>
            ) : (
              <span className='inline-block h-6 w-6 shrink-0' />
            )}

            {hasChildren ? (
              isExpanded ? (
                <IconFolderOpen className='h-4 w-4 shrink-0 text-emerald-600' />
              ) : (
                <IconFolder className='h-4 w-4 shrink-0 text-emerald-600' />
              )
            ) : (
              <NodeIcon className='h-4 w-4 shrink-0 text-muted-foreground' />
            )}

            <div className='min-w-0'>
              <div className='flex flex-wrap items-center gap-2'>
                <span className={depth === 0 ? 'font-semibold' : 'text-sm font-medium'}>
                  {node.title}
                </span>
                {hasChildren && (
                  <Badge variant='secondary' className='text-[11px]'>
                    {activeChildrenCount}/{node.children.length} visibles
                  </Badge>
                )}
              </div>
              <p className='truncate font-mono text-[11px] text-muted-foreground'>
                {node.url}
              </p>
            </div>
          </div>

          {/* Controles de permisos (en cascada si es padre) */}
          <div className='flex flex-wrap items-center gap-4 sm:gap-5'>
            <label className='flex cursor-pointer items-center gap-1.5 text-xs font-medium'>
              <Switch
                checked={node.canView}
                onCheckedChange={(v) => toggleTreePermission(node.menuItemId, 'canView', v)}
              />
              <span>Ver</span>
            </label>
            <label className='flex cursor-pointer items-center gap-1.5 text-xs'>
              <Checkbox
                checked={node.canCreate}
                onCheckedChange={(v) =>
                  toggleTreePermission(node.menuItemId, 'canCreate', Boolean(v))
                }
              />
              <span>Crear</span>
            </label>
            <label className='flex cursor-pointer items-center gap-1.5 text-xs'>
              <Checkbox
                checked={node.canEdit}
                onCheckedChange={(v) =>
                  toggleTreePermission(node.menuItemId, 'canEdit', Boolean(v))
                }
              />
              <span>Editar</span>
            </label>
            <label className='flex cursor-pointer items-center gap-1.5 text-xs'>
              <Checkbox
                checked={node.canDelete}
                onCheckedChange={(v) =>
                  toggleTreePermission(node.menuItemId, 'canDelete', Boolean(v))
                }
              />
              <span>Eliminar</span>
            </label>
          </div>
        </div>

        {/* Hijos recursivos */}
        {hasChildren && isExpanded && (
          <div className='mt-1'>
            {node.children.map((child) => renderPermissionNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  // ============================================================================
  // RENDER RECURSIVO: ÁRBOL DE ÍTEMS DEL MENÚ
  // ============================================================================

  const renderMenuTreeNode = (node: MenuItemTreeNode, depth: number) => {
    const hasChildren = node.children.length > 0;
    const isExpanded = expandedMenuNodes.has(node.id);
    const NodeIcon =
      node.icon && Icons[node.icon as keyof typeof Icons]
        ? Icons[node.icon as keyof typeof Icons]
        : Icons.page;

    return (
      <div key={node.id} className={depth > 0 ? 'ml-5 border-l-2 border-dashed border-muted-foreground/25 pl-3' : ''}>
        <div
          className={`my-1.5 flex flex-col justify-between gap-2 rounded-lg border px-3 py-2 sm:flex-row sm:items-center ${
            depth === 0 ? 'bg-card shadow-xs' : 'bg-muted/20'
          } ${!node.isActive ? 'opacity-60' : ''}`}
        >
          <div className='flex min-w-0 items-center gap-2'>
            {hasChildren ? (
              <button
                type='button'
                onClick={() => toggleExpandMenu(node.id)}
                className='flex h-6 w-6 shrink-0 items-center justify-center rounded hover:bg-muted'
                aria-label={isExpanded ? 'Colapsar' : 'Expandir'}
              >
                {isExpanded ? (
                  <IconChevronDown className='h-4 w-4 text-muted-foreground' />
                ) : (
                  <IconChevronRight className='h-4 w-4 text-muted-foreground' />
                )}
              </button>
            ) : (
              <span className='inline-block h-6 w-6 shrink-0' />
            )}

            <NodeIcon className='h-4 w-4 shrink-0 text-emerald-600' />

            <div className='min-w-0'>
              <div className='flex flex-wrap items-center gap-1.5'>
                <span className={depth === 0 ? 'font-semibold' : 'text-sm font-medium'}>
                  {node.title}
                </span>
                <Badge variant='outline' className='font-mono text-[11px]'>
                  {node.code}
                </Badge>
                {hasChildren && (
                  <Badge variant='secondary' className='text-[11px]'>
                    {node.children.length} hijos
                  </Badge>
                )}
              </div>
              <p className='truncate font-mono text-[11px] text-muted-foreground'>
                {node.url} · Orden {node.sortOrder}
              </p>
            </div>
          </div>

          <div className='flex flex-wrap items-center gap-1.5'>
            <Button
              size='sm'
              variant='outline'
              className='h-7 px-2 text-xs'
              onClick={() => handlePrepareChildItem(node)}
              title='Agregar submenú dentro de esta rama'
            >
              <IconPlus className='mr-1 h-3.5 w-3.5' />
              Hijo
            </Button>
            <Switch
              checked={node.isActive}
              onCheckedChange={() => handleToggleMenuActive(node)}
            />
            <Button
              size='sm'
              variant='outline'
              className='h-7 w-7 p-0'
              onClick={() => handleEditMenuItem(node)}
            >
              <IconEdit className='h-3.5 w-3.5' />
            </Button>
            <Button
              size='sm'
              variant='destructive'
              className='h-7 w-7 p-0'
              onClick={() => handleDeleteMenuItem(node)}
            >
              <IconTrash className='h-3.5 w-3.5' />
            </Button>
          </div>
        </div>

        {hasChildren && isExpanded && (
          <div className='mt-1'>
            {node.children.map((child) => renderMenuTreeNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className='space-y-6 p-4 md:p-6'>
      {/* Cabecera */}
      <div className='flex flex-col justify-between gap-4 md:flex-row md:items-center'>
        <div>
          <h1 className='text-2xl font-bold tracking-tight'>
            Menú Dinámico, Roles y Permisos (Vista en Árbol)
          </h1>
          <p className='text-sm text-muted-foreground'>
            Administra roles, árbol de permisos en cascada y estructura jerárquica del menú en PostgreSQL.
          </p>
        </div>

        <div className='flex flex-wrap items-center gap-2'>
          {activeRole && (
            <Badge
              variant='outline'
              className='gap-1.5 border-emerald-500/40 bg-emerald-500/10 px-3 py-1 text-emerald-700'
            >
              <IconShield className='h-3.5 w-3.5' />
              Rol activo en menú: <strong>{activeRole.name}</strong>
            </Badge>
          )}
          <Button variant='outline' size='sm' onClick={loadAll} disabled={loading}>
            <IconRefresh className='mr-1.5 h-4 w-4' />
            Recargar
          </Button>
        </div>
      </div>

      {/* Mensaje de estado */}
      {feedback && (
        <div
          className={`flex items-center justify-between rounded-lg border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
              : 'border-red-300 bg-red-50 text-red-900'
          }`}
        >
          <span className='flex items-center gap-2'>
            {feedback.type === 'success' ? (
              <IconCheck className='h-4 w-4' />
            ) : (
              <IconX className='h-4 w-4' />
            )}
            {feedback.text}
          </span>
          <button type='button' onClick={() => setFeedback(null)} className='opacity-70 hover:opacity-100'>
            <IconX className='h-4 w-4' />
          </button>
        </div>
      )}

      {/* Métricas rápidas */}
      <div className='grid grid-cols-1 gap-4 sm:grid-cols-3'>
        <Card>
          <CardHeader className='pb-2'>
            <CardDescription>Roles en PostgreSQL</CardDescription>
            <CardTitle className='text-2xl'>{roles.length}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className='pb-2'>
            <CardDescription>Nodos en el Árbol de Menú</CardDescription>
            <CardTitle className='text-2xl'>{menuItems.length}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className='pb-2'>
            <CardDescription>Usuarios con Roles Gestionados</CardDescription>
            <CardTitle className='text-2xl'>{usersData.length}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Tabs defaultValue='permissions' className='space-y-4'>
        <TabsList className='grid w-full grid-cols-2 md:w-auto md:grid-cols-4'>
          <TabsTrigger value='permissions' className='gap-1.5'>
            <IconKey className='h-4 w-4' /> Árbol de Permisos
          </TabsTrigger>
          <TabsTrigger value='menu' className='gap-1.5'>
            <IconLayoutList className='h-4 w-4' /> Árbol de Menú
          </TabsTrigger>
          <TabsTrigger value='roles' className='gap-1.5'>
            <IconShield className='h-4 w-4' /> Roles
          </TabsTrigger>
          <TabsTrigger value='users' className='gap-1.5'>
            <IconUsers className='h-4 w-4' /> Usuarios y Cambio de Rol
          </TabsTrigger>
        </TabsList>

        {/* ================================================================== */}
        {/* TAB 1: ÁRBOL DE PERMISOS POR ROL                                    */}
        {/* ================================================================== */}
        <TabsContent value='permissions'>
          <Card>
            <CardHeader className='space-y-4'>
              <div className='flex flex-col justify-between gap-4 md:flex-row md:items-center'>
                <div>
                  <CardTitle className='text-lg'>Árbol Dinámico de Permisos por Rol</CardTitle>
                  <CardDescription>
                    Activar o desactivar un módulo padre aplica el cambio en cascada a todos sus submenús hijos.
                  </CardDescription>
                </div>
                <div className='flex flex-wrap items-center gap-2'>
                  <select
                    className='flex h-9 min-w-[220px] rounded-md border border-input bg-background px-3 py-1 text-sm font-medium'
                    value={selectedRoleId}
                    onChange={(e) => setSelectedRoleId(e.target.value)}
                  >
                    {roles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.code})
                      </option>
                    ))}
                  </select>
                  <Button size='sm' onClick={handleSavePermissions} disabled={savingMatrix || loadingMatrix}>
                    <IconCheck className='mr-1.5 h-4 w-4' />
                    {savingMatrix ? 'Guardando...' : 'Guardar Permisos'}
                  </Button>
                </div>
              </div>

              {/* Barra rápida de árbol */}
              <div className='flex flex-wrap items-center justify-between gap-2 border-t pt-3'>
                <div className='flex flex-wrap items-center gap-2'>
                  <Button size='sm' variant='outline' onClick={expandAllPerms}>
                    Expandir todo
                  </Button>
                  <Button size='sm' variant='outline' onClick={collapseAllPerms}>
                    Colapsar todo
                  </Button>
                </div>
                <div className='flex flex-wrap items-center gap-2'>
                  <Button size='sm' variant='outline' onClick={() => applyPresetToMatrix('all')}>
                    Marcar todo
                  </Button>
                  <Button size='sm' variant='outline' onClick={() => applyPresetToMatrix('readonly')}>
                    Solo lectura
                  </Button>
                  <Button size='sm' variant='outline' onClick={() => applyPresetToMatrix('none')}>
                    Limpiar todo
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent>
              {loadingMatrix ? (
                <div className='py-8 text-center text-sm text-muted-foreground'>
                  Cargando árbol de permisos...
                </div>
              ) : (
                <div className='space-y-1'>
                  {permissionTree.map((rootNode) => renderPermissionNode(rootNode, 0))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ================================================================== */}
        {/* TAB 2: ÁRBOL DE ÍTEMS DEL MENÚ                                      */}
        {/* ================================================================== */}
        <TabsContent value='menu' className='grid grid-cols-1 gap-6 lg:grid-cols-3'>
          <Card className='lg:col-span-1'>
            <CardHeader>
              <CardTitle className='text-lg'>
                {editingMenuId ? 'Editar Nodo del Menú' : 'Agregar Nodo al Árbol'}
              </CardTitle>
              <CardDescription>
                Crea módulos raíz o submenús anidados (puedes pulsar <strong>+ Hijo</strong> en cualquier rama).
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveMenuItem} className='space-y-3.5'>
                <div className='space-y-1'>
                  <Label htmlFor='menu-parent'>Rama padre (opcional)</Label>
                  <select
                    id='menu-parent'
                    className='flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm'
                    value={menuForm.parentId}
                    onChange={(e) => setMenuForm({ ...menuForm, parentId: e.target.value })}
                  >
                    <option value=''>Raíz (Módulo principal)</option>
                    {parentOptions.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className='space-y-1'>
                  <Label htmlFor='menu-code'>Código único</Label>
                  <Input
                    id='menu-code'
                    placeholder='Ej: reportes.ventas'
                    value={menuForm.code}
                    onChange={(e) => setMenuForm({ ...menuForm, code: e.target.value })}
                    required
                  />
                </div>
                <div className='space-y-1'>
                  <Label htmlFor='menu-title'>Título visible</Label>
                  <Input
                    id='menu-title'
                    placeholder='Ej: Reporte de Ventas'
                    value={menuForm.title}
                    onChange={(e) => setMenuForm({ ...menuForm, title: e.target.value })}
                    required
                  />
                </div>
                <div className='space-y-1'>
                  <Label htmlFor='menu-url'>Ruta / URL</Label>
                  <Input
                    id='menu-url'
                    placeholder='/dashboard/...'
                    value={menuForm.url}
                    onChange={(e) => setMenuForm({ ...menuForm, url: e.target.value })}
                    required
                  />
                </div>
                <div className='grid grid-cols-2 gap-3'>
                  <div className='space-y-1'>
                    <Label htmlFor='menu-icon'>Ícono</Label>
                    <select
                      id='menu-icon'
                      className='flex h-9 w-full rounded-md border border-input bg-background px-2 py-1 text-sm'
                      value={menuForm.icon}
                      onChange={(e) => setMenuForm({ ...menuForm, icon: e.target.value })}
                    >
                      {AVAILABLE_ICONS.map((iconName) => (
                        <option key={iconName} value={iconName}>
                          {iconName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className='space-y-1'>
                    <Label htmlFor='menu-order'>Orden</Label>
                    <Input
                      id='menu-order'
                      type='number'
                      value={menuForm.sortOrder}
                      onChange={(e) => setMenuForm({ ...menuForm, sortOrder: Number(e.target.value) })}
                    />
                  </div>
                </div>
                <div className='flex items-center justify-between rounded-md border p-3'>
                  <Label htmlFor='menu-active'>Visible / Activo</Label>
                  <Switch
                    id='menu-active'
                    checked={menuForm.isActive}
                    onCheckedChange={(v) => setMenuForm({ ...menuForm, isActive: v })}
                  />
                </div>
                <div className='flex gap-2'>
                  <Button type='submit' className='flex-1' disabled={savingMenu}>
                    <IconPlus className='mr-1.5 h-4 w-4' />
                    {savingMenu ? 'Guardando...' : editingMenuId ? 'Guardar cambios' : 'Agregar al Árbol'}
                  </Button>
                  {editingMenuId && (
                    <Button type='button' variant='outline' onClick={resetMenuForm}>
                      Cancelar
                    </Button>
                  )}
                </div>
              </form>
            </CardContent>
          </Card>

          <Card className='lg:col-span-2'>
            <CardHeader className='flex flex-col justify-between gap-3 sm:flex-row sm:items-center'>
              <div>
                <CardTitle className='text-lg'>Árbol Jerárquico del Menú</CardTitle>
                <CardDescription>
                  Expande las ramas para ver y administrar cada nivel del menú en PostgreSQL.
                </CardDescription>
              </div>
              <div className='flex gap-2'>
                <Button size='sm' variant='outline' onClick={expandAllMenus}>
                  Expandir todo
                </Button>
                <Button size='sm' variant='outline' onClick={collapseAllMenus}>
                  Colapsar todo
                </Button>
              </div>
            </CardHeader>
            <CardContent className='max-h-[650px] overflow-y-auto'>
              {menuTree.map((rootNode) => renderMenuTreeNode(rootNode, 0))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ================================================================== */}
        {/* TAB 3: ROLES                                                        */}
        {/* ================================================================== */}
        <TabsContent value='roles' className='grid grid-cols-1 gap-6 lg:grid-cols-3'>
          <Card className='lg:col-span-1'>
            <CardHeader>
              <CardTitle className='text-lg'>
                {editingRoleId ? 'Editar Rol' : 'Crear Nuevo Rol'}
              </CardTitle>
              <CardDescription>
                {editingRoleId
                  ? 'Modifica el nombre, descripción o estado del rol.'
                  : 'Agrega un nuevo rol dinámico y opcionalmente clona permisos existentes.'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveRole} className='space-y-4'>
                <div className='space-y-1.5'>
                  <Label htmlFor='role-code'>Código único</Label>
                  <Input
                    id='role-code'
                    placeholder='Ej: SUPERVISOR_BODEGA'
                    value={roleForm.code}
                    onChange={(e) => setRoleForm({ ...roleForm, code: e.target.value })}
                    required
                  />
                </div>
                <div className='space-y-1.5'>
                  <Label htmlFor='role-name'>Nombre del Rol</Label>
                  <Input
                    id='role-name'
                    placeholder='Ej: Supervisor de Bodega'
                    value={roleForm.name}
                    onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })}
                    required
                  />
                </div>
                <div className='space-y-1.5'>
                  <Label htmlFor='role-desc'>Descripción</Label>
                  <Input
                    id='role-desc'
                    placeholder='¿Qué áreas maneja este rol?'
                    value={roleForm.description}
                    onChange={(e) => setRoleForm({ ...roleForm, description: e.target.value })}
                  />
                </div>
                {!editingRoleId && (
                  <div className='space-y-1.5'>
                    <Label htmlFor='role-clone'>Clonar permisos desde (opcional)</Label>
                    <select
                      id='role-clone'
                      className='flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm'
                      value={roleForm.cloneFromRoleId}
                      onChange={(e) => setRoleForm({ ...roleForm, cloneFromRoleId: e.target.value })}
                    >
                      <option value=''>Solo acceso básico (Dashboard + Cuenta)</option>
                      {roles.map((r) => (
                        <option key={r.id} value={r.id}>
                          Copiar permisos de: {r.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <div className='flex items-center justify-between rounded-md border p-3'>
                  <Label htmlFor='role-active' className='cursor-pointer'>
                    Rol activo
                  </Label>
                  <Switch
                    id='role-active'
                    checked={roleForm.isActive}
                    onCheckedChange={(v) => setRoleForm({ ...roleForm, isActive: v })}
                  />
                </div>
                <div className='flex gap-2'>
                  <Button type='submit' className='flex-1' disabled={savingRole}>
                    <IconPlus className='mr-1.5 h-4 w-4' />
                    {savingRole ? 'Guardando...' : editingRoleId ? 'Actualizar Rol' : 'Crear Rol'}
                  </Button>
                  {editingRoleId && (
                    <Button type='button' variant='outline' onClick={resetRoleForm}>
                      Cancelar
                    </Button>
                  )}
                </div>
              </form>
            </CardContent>
          </Card>

          <Card className='lg:col-span-2'>
            <CardHeader>
              <CardTitle className='text-lg'>Roles Configurados</CardTitle>
              <CardDescription>
                Haz clic en <strong>Probar menú</strong> en cualquier rol para ver el menú lateral cambiar al instante.
              </CardDescription>
            </CardHeader>
            <CardContent className='space-y-3'>
              {roles.map((role) => {
                const isCurrentPreview = activeRole?.id === role.id;
                return (
                  <div
                    key={role.id}
                    className={`flex flex-col justify-between gap-3 rounded-lg border p-3.5 sm:flex-row sm:items-center ${
                      isCurrentPreview ? 'border-emerald-500 bg-emerald-50/40' : ''
                    }`}
                  >
                    <div className='space-y-1'>
                      <div className='flex flex-wrap items-center gap-2'>
                        <span className='font-semibold'>{role.name}</span>
                        <Badge variant='secondary' className='font-mono text-xs'>
                          {role.code}
                        </Badge>
                        {role.isSystem && (
                          <Badge className='bg-emerald-600 text-xs text-white'>Sistema</Badge>
                        )}
                        {!role.isActive && (
                          <Badge variant='destructive' className='text-xs'>
                            Inactivo
                          </Badge>
                        )}
                      </div>
                      {role.description && (
                        <p className='text-xs text-muted-foreground'>{role.description}</p>
                      )}
                      <div className='flex gap-3 text-xs text-muted-foreground'>
                        <span>Menús visibles: <strong>{role.visibleMenusCount ?? 0}</strong></span>
                        <span>Usuarios asignados: <strong>{role.assignedUsersCount ?? 0}</strong></span>
                      </div>
                    </div>

                    <div className='flex flex-wrap items-center gap-2'>
                      <Button
                        size='sm'
                        variant={isCurrentPreview ? 'default' : 'outline'}
                        onClick={() => switchActiveRole(role.id)}
                      >
                        {isCurrentPreview ? 'Viendo este rol' : 'Probar menú'}
                      </Button>
                      <Button size='sm' variant='outline' onClick={() => handleEditRole(role)}>
                        <IconEdit className='h-4 w-4' />
                      </Button>
                      {!role.isSystem && (
                        <Button
                          size='sm'
                          variant='destructive'
                          onClick={() => handleDeleteRole(role)}
                        >
                          <IconTrash className='h-4 w-4' />
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ================================================================== */}
        {/* TAB 4: USUARIOS Y CAMBIO DE ROL                                     */}
        {/* ================================================================== */}
        <TabsContent value='users' className='space-y-6'>
          <Card>
            <CardHeader>
              <CardTitle className='text-lg'>Vincular o Cambiar Rol de un Usuario</CardTitle>
              <CardDescription>
                Asocia cualquier usuario de ERPNext con uno o varios roles dinámicos de PostgreSQL.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAssignNewUserEmail} className='flex flex-col gap-3 sm:flex-row'>
                <Input
                  placeholder='Email o usuario ERPNext (ej: operario@frutossecos.local)'
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                  className='flex-1'
                />
                <select
                  className='flex h-9 min-w-[200px] rounded-md border border-input bg-background px-3 py-1 text-sm'
                  value={newUserRoleId}
                  onChange={(e) => setNewUserRoleId(e.target.value)}
                >
                  {roles.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
                <Button type='submit' disabled={Boolean(savingUserEmail)}>
                  Asignar Rol
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className='text-lg'>Usuarios Registrados y Roles Asignados</CardTitle>
              <CardDescription>
                Marca los roles de cada usuario y guarda para aplicar al instante.
              </CardDescription>
            </CardHeader>
            <CardContent className='space-y-4'>
              {usersData.map((u) => {
                const draftIds = userRoleDrafts[u.email] || [];
                return (
                  <div key={u.email} className='space-y-3 rounded-lg border p-4'>
                    <div className='flex flex-col justify-between gap-2 sm:flex-row sm:items-center'>
                      <div>
                        <p className='font-semibold'>{u.fullName}</p>
                        <p className='font-mono text-xs text-muted-foreground'>{u.email}</p>
                      </div>
                      <Button
                        size='sm'
                        onClick={() => handleSaveUserRoles(u.email)}
                        disabled={savingUserEmail === u.email}
                      >
                        <IconCheck className='mr-1.5 h-4 w-4' />
                        {savingUserEmail === u.email ? 'Guardando...' : 'Guardar Roles'}
                      </Button>
                    </div>
                    <div className='flex flex-wrap gap-3'>
                      {roles
                        .filter((r) => r.isActive)
                        .map((role) => {
                          const checked = draftIds.includes(role.id);
                          return (
                            <label
                              key={role.id}
                              className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm transition ${
                                checked ? 'border-emerald-500 bg-emerald-50 font-medium' : 'hover:bg-muted/40'
                              }`}
                            >
                              <Checkbox
                                checked={checked}
                                onCheckedChange={(v) =>
                                  toggleUserRoleDraft(u.email, role.id, Boolean(v))
                                }
                              />
                              <span>{role.name}</span>
                            </label>
                          );
                        })}
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
