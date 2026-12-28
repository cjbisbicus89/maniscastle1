'use client';
import { useTranslation } from 'react-i18next';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger
} from '@/components/ui/collapsible';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail
} from '@/components/ui/sidebar';
import { UserAvatarProfile } from '@/components/user-avatar-profile';
import { navItems } from '@/config/nav-config';
import { useMediaQuery } from '@/hooks/use-media-query';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useFilteredNavItems } from '@/hooks/use-nav';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';
import type { DynamicMenuNode } from '@/services/api/rbac-menu.api';
import {
  IconBell,
  IconCheck,
  IconChevronRight,
  IconChevronsDown,
  IconEye,
  IconLock,
  IconLogout,
  IconSearch,
  IconSettings,
  IconShield,
  IconUserCircle,
  IconX
} from '@tabler/icons-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import * as React from 'react';
import { Icons } from '../icons';
import { OrgSwitcher } from '../org-switcher';

interface SidebarTreeItem {
  id: string;
  code: string;
  title: string;
  url: string;
  icon?: keyof typeof Icons;
  isActive?: boolean;
  items?: SidebarTreeItem[];
}

interface ModuleAccent {
  icon: string;
  iconMuted: string;
  activeBg: string;
  activeText: string;
  activeBorder: string;
  parentOpenBg: string;
  parentActiveBg: string;
  parentActiveText: string;
  hoverBg: string;
  branchBorder: string;
  branchTick: string;
  branchTickActive: string;
  dot: string;
  countBadge: string;
}

const MODULE_ACCENTS: Record<string, ModuleAccent> = {
  dashboard: {
    icon: 'text-emerald-600 dark:text-emerald-400',
    iconMuted: 'text-emerald-600/70 dark:text-emerald-400/70',
    activeBg: 'bg-emerald-500/15 dark:bg-emerald-500/20',
    activeText: 'text-emerald-900 dark:text-emerald-200 font-semibold',
    activeBorder: 'border-l-2 border-l-emerald-600 dark:border-l-emerald-400',
    parentOpenBg: 'hover:bg-emerald-500/10',
    parentActiveBg: 'bg-emerald-500/12 dark:bg-emerald-500/15',
    parentActiveText: 'text-emerald-900 dark:text-emerald-200 font-semibold',
    hoverBg: 'hover:bg-emerald-500/10 hover:text-emerald-900 dark:hover:text-emerald-200',
    branchBorder: 'border-emerald-300/80 dark:border-emerald-700/70',
    branchTick: 'bg-emerald-300/80 dark:bg-emerald-700/70',
    branchTickActive: 'bg-emerald-600 dark:bg-emerald-400',
    dot: 'bg-emerald-600 dark:bg-emerald-400',
    countBadge: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
  },
  compras: {
    icon: 'text-green-600 dark:text-green-400',
    iconMuted: 'text-green-600/75 dark:text-green-400/75',
    activeBg: 'bg-green-500/15 dark:bg-green-500/20',
    activeText: 'text-green-900 dark:text-green-200 font-semibold',
    activeBorder: 'border-l-2 border-l-green-600 dark:border-l-green-400',
    parentOpenBg: 'hover:bg-green-500/10',
    parentActiveBg: 'bg-green-500/12 dark:bg-green-500/15',
    parentActiveText: 'text-green-900 dark:text-green-200 font-semibold',
    hoverBg: 'hover:bg-green-500/10 hover:text-green-900 dark:hover:text-green-200',
    branchBorder: 'border-green-300/85 dark:border-green-700/70',
    branchTick: 'bg-green-300/85 dark:bg-green-700/70',
    branchTickActive: 'bg-green-600 dark:bg-green-400',
    dot: 'bg-green-600 dark:bg-green-400',
    countBadge: 'bg-green-500/12 text-green-700 dark:text-green-300'
  },
  produccion: {
    icon: 'text-amber-600 dark:text-amber-400',
    iconMuted: 'text-amber-600/75 dark:text-amber-400/75',
    activeBg: 'bg-amber-500/15 dark:bg-amber-500/20',
    activeText: 'text-amber-950 dark:text-amber-200 font-semibold',
    activeBorder: 'border-l-2 border-l-amber-600 dark:border-l-amber-400',
    parentOpenBg: 'hover:bg-amber-500/10',
    parentActiveBg: 'bg-amber-500/12 dark:bg-amber-500/15',
    parentActiveText: 'text-amber-950 dark:text-amber-200 font-semibold',
    hoverBg: 'hover:bg-amber-500/10 hover:text-amber-950 dark:hover:text-amber-200',
    branchBorder: 'border-amber-300/85 dark:border-amber-700/70',
    branchTick: 'bg-amber-300/85 dark:bg-amber-700/70',
    branchTickActive: 'bg-amber-600 dark:bg-amber-400',
    dot: 'bg-amber-500 dark:bg-amber-400',
    countBadge: 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
  },
  inventario: {
    icon: 'text-blue-600 dark:text-blue-400',
    iconMuted: 'text-blue-600/75 dark:text-blue-400/75',
    activeBg: 'bg-blue-500/15 dark:bg-blue-500/20',
    activeText: 'text-blue-950 dark:text-blue-200 font-semibold',
    activeBorder: 'border-l-2 border-l-blue-600 dark:border-l-blue-400',
    parentOpenBg: 'hover:bg-blue-500/10',
    parentActiveBg: 'bg-blue-500/12 dark:bg-blue-500/15',
    parentActiveText: 'text-blue-950 dark:text-blue-200 font-semibold',
    hoverBg: 'hover:bg-blue-500/10 hover:text-blue-950 dark:hover:text-blue-200',
    branchBorder: 'border-blue-300/85 dark:border-blue-700/70',
    branchTick: 'bg-blue-300/85 dark:bg-blue-700/70',
    branchTickActive: 'bg-blue-600 dark:bg-blue-400',
    dot: 'bg-blue-600 dark:bg-blue-400',
    countBadge: 'bg-blue-500/12 text-blue-700 dark:text-blue-300'
  },
  ventas: {
    icon: 'text-teal-600 dark:text-teal-400',
    iconMuted: 'text-teal-600/75 dark:text-teal-400/75',
    activeBg: 'bg-teal-500/15 dark:bg-teal-500/20',
    activeText: 'text-teal-950 dark:text-teal-200 font-semibold',
    activeBorder: 'border-l-2 border-l-teal-600 dark:border-l-teal-400',
    parentOpenBg: 'hover:bg-teal-500/10',
    parentActiveBg: 'bg-teal-500/12 dark:bg-teal-500/15',
    parentActiveText: 'text-teal-950 dark:text-teal-200 font-semibold',
    hoverBg: 'hover:bg-teal-500/10 hover:text-teal-950 dark:hover:text-teal-200',
    branchBorder: 'border-teal-300/85 dark:border-teal-700/70',
    branchTick: 'bg-teal-300/85 dark:bg-teal-700/70',
    branchTickActive: 'bg-teal-600 dark:bg-teal-400',
    dot: 'bg-teal-600 dark:bg-teal-400',
    countBadge: 'bg-teal-500/12 text-teal-700 dark:text-teal-300'
  },
  facturacion: {
    icon: 'text-indigo-600 dark:text-indigo-400',
    iconMuted: 'text-indigo-600/75 dark:text-indigo-400/75',
    activeBg: 'bg-indigo-500/15 dark:bg-indigo-500/20',
    activeText: 'text-indigo-950 dark:text-indigo-200 font-semibold',
    activeBorder: 'border-l-2 border-l-indigo-600 dark:border-l-indigo-400',
    parentOpenBg: 'hover:bg-indigo-500/10',
    parentActiveBg: 'bg-indigo-500/12 dark:bg-indigo-500/15',
    parentActiveText: 'text-indigo-950 dark:text-indigo-200 font-semibold',
    hoverBg: 'hover:bg-indigo-500/10 hover:text-indigo-950 dark:hover:text-indigo-200',
    branchBorder: 'border-indigo-300/85 dark:border-indigo-700/70',
    branchTick: 'bg-indigo-300/85 dark:bg-indigo-700/70',
    branchTickActive: 'bg-indigo-600 dark:bg-indigo-400',
    dot: 'bg-indigo-600 dark:bg-indigo-400',
    countBadge: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300'
  },
  reportes: {
    icon: 'text-violet-600 dark:text-violet-400',
    iconMuted: 'text-violet-600/75 dark:text-violet-400/75',
    activeBg: 'bg-violet-500/15 dark:bg-violet-500/20',
    activeText: 'text-violet-950 dark:text-violet-200 font-semibold',
    activeBorder: 'border-l-2 border-l-violet-600 dark:border-l-violet-400',
    parentOpenBg: 'hover:bg-violet-500/10',
    parentActiveBg: 'bg-violet-500/12 dark:bg-violet-500/15',
    parentActiveText: 'text-violet-950 dark:text-violet-200 font-semibold',
    hoverBg: 'hover:bg-violet-500/10 hover:text-violet-950 dark:hover:text-violet-200',
    branchBorder: 'border-violet-300/85 dark:border-violet-700/70',
    branchTick: 'bg-violet-300/85 dark:bg-violet-700/70',
    branchTickActive: 'bg-violet-600 dark:bg-violet-400',
    dot: 'bg-violet-600 dark:bg-violet-400',
    countBadge: 'bg-violet-500/12 text-violet-700 dark:text-violet-300'
  },
  administracion: {
    icon: 'text-rose-600 dark:text-rose-400',
    iconMuted: 'text-rose-600/75 dark:text-rose-400/75',
    activeBg: 'bg-rose-500/15 dark:bg-rose-500/20',
    activeText: 'text-rose-950 dark:text-rose-200 font-semibold',
    activeBorder: 'border-l-2 border-l-rose-600 dark:border-l-rose-400',
    parentOpenBg: 'hover:bg-rose-500/10',
    parentActiveBg: 'bg-rose-500/12 dark:bg-rose-500/15',
    parentActiveText: 'text-rose-950 dark:text-rose-200 font-semibold',
    hoverBg: 'hover:bg-rose-500/10 hover:text-rose-950 dark:hover:text-rose-200',
    branchBorder: 'border-rose-300/85 dark:border-rose-700/70',
    branchTick: 'bg-rose-300/85 dark:bg-rose-700/70',
    branchTickActive: 'bg-rose-600 dark:bg-rose-400',
    dot: 'bg-rose-600 dark:bg-rose-400',
    countBadge: 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
  },
  cuenta: {
    icon: 'text-cyan-600 dark:text-cyan-400',
    iconMuted: 'text-cyan-600/75 dark:text-cyan-400/75',
    activeBg: 'bg-cyan-500/15 dark:bg-cyan-500/20',
    activeText: 'text-cyan-950 dark:text-cyan-200 font-semibold',
    activeBorder: 'border-l-2 border-l-cyan-600 dark:border-l-cyan-400',
    parentOpenBg: 'hover:bg-cyan-500/10',
    parentActiveBg: 'bg-cyan-500/12 dark:bg-cyan-500/15',
    parentActiveText: 'text-cyan-950 dark:text-cyan-200 font-semibold',
    hoverBg: 'hover:bg-cyan-500/10 hover:text-cyan-950 dark:hover:text-cyan-200',
    branchBorder: 'border-cyan-300/85 dark:border-cyan-700/70',
    branchTick: 'bg-cyan-300/85 dark:bg-cyan-700/70',
    branchTickActive: 'bg-cyan-600 dark:bg-cyan-400',
    dot: 'bg-cyan-600 dark:bg-cyan-400',
    countBadge: 'bg-cyan-500/12 text-cyan-700 dark:text-cyan-300'
  }
};

function getModuleAccent(code?: string, title?: string): ModuleAccent {
  const rootKey = (code || title || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split('.')[0]
    .trim();

  if (MODULE_ACCENTS[rootKey]) return MODULE_ACCENTS[rootKey];
  if (rootKey.includes('compra')) return MODULE_ACCENTS.compras;
  if (rootKey.includes('produc')) return MODULE_ACCENTS.produccion;
  if (rootKey.includes('invent')) return MODULE_ACCENTS.inventario;
  if (rootKey.includes('venta') || rootKey.includes('pos')) return MODULE_ACCENTS.ventas;
  if (rootKey.includes('factur')) return MODULE_ACCENTS.facturacion;
  if (rootKey.includes('report')) return MODULE_ACCENTS.reportes;
  if (rootKey.includes('admin')) return MODULE_ACCENTS.administracion;
  if (rootKey.includes('cuent') || rootKey.includes('perfil')) return MODULE_ACCENTS.cuenta;
  return MODULE_ACCENTS.dashboard;
}

function isRouteMatch(
  itemUrl: string,
  pathname: string | null,
  currentTab: string | null,
  currentView: string | null
): boolean {
  if (!pathname || !itemUrl || itemUrl === '#') return false;
  const [baseUrl, queryStr] = itemUrl.split('?');
  const cleanBase = baseUrl.replace(/\/+$/, '') || '/';
  const cleanPath = pathname.replace(/\/+$/, '') || '/';

  if (queryStr) {
    const sp = new URLSearchParams(queryStr);
    const expectedTab = sp.get('tab');
    const expectedView = sp.get('view');
    const tabMatches = currentTab === expectedTab;
    const viewMatches = expectedView ? currentView === expectedView : !currentView;
    return cleanPath === cleanBase && tabMatches && viewMatches;
  }

  if (cleanBase === '/dashboard/user-admin' && currentTab) {
    return false;
  }

  if (cleanPath === cleanBase) return true;

  // Mantener activo el ítem del listado al abrir /detalle/[id], /actualizar/[id], etc.
  if (cleanBase.endsWith('/listado')) {
    const sectionRoot = cleanBase.slice(0, -'/listado'.length);
    if (
      cleanPath.startsWith(`${sectionRoot}/detalle/`) ||
      cleanPath.startsWith(`${sectionRoot}/actualizar/`)
    ) {
      return true;
    }
  }

  return false;
}

function hasActiveDescendant(
  node: DynamicMenuNode,
  pathname: string | null,
  currentTab: string | null,
  currentView: string | null
): boolean {
  if (!pathname) return false;
  if (isRouteMatch(node.url, pathname, currentTab, currentView)) return true;
  if (
    node.url &&
    node.url !== '#' &&
    !node.url.includes('?') &&
    pathname.startsWith(`${node.url.replace(/\/+$/, '')}/`)
  ) {
    return true;
  }
  return (node.items || []).some((child) =>
    hasActiveDescendant(child, pathname, currentTab, currentView)
  );
}

function mapDynamicTree(
  nodes: DynamicMenuNode[],
  pathname: string | null,
  currentTab: string | null,
  currentView: string | null
): SidebarTreeItem[] {
  return nodes.map((node) => ({
    id: node.id,
    code: node.code || node.title,
    title: node.title,
    url: node.url,
    icon: (node.icon as keyof typeof Icons) || 'page',
    isActive: hasActiveDescendant(node, pathname, currentTab, currentView),
    items: node.items?.length
      ? mapDynamicTree(node.items, pathname, currentTab, currentView)
      : []
  }));
}

function renderSubTree(
  items: SidebarTreeItem[],
  pathname: string | null,
  currentTab: string | null,
  currentView: string | null,
  accent: ModuleAccent
) {
  return (
    <SidebarMenuSub className='ml-3.5 mr-1 flex flex-col gap-0.5 border-l-0 py-1 pl-3 pr-0'>
      {items.map((subItem, idx) => {
        const isLast = idx === items.length - 1;
        const hasChildren = Boolean(subItem.items && subItem.items.length > 0);
        const active = isRouteMatch(
          subItem.url,
          pathname,
          currentTab,
          currentView
        );
        const SubIcon =
          subItem.icon && Icons[subItem.icon] ? Icons[subItem.icon] : Icons.page;

        if (hasChildren) {
          return (
            <Collapsible
              key={subItem.id}
              asChild
              defaultOpen={subItem.isActive}
              className='group/subcollapsible'
            >
              <SidebarMenuSubItem>
                {/* Tronco vertical superior */}
                <span
                  aria-hidden='true'
                  className={`pointer-events-none absolute -left-3 -top-1 h-5 w-[1.5px] ${accent.branchTick}`}
                />
                {/* Tronco vertical inferior (solo si no es el último hijo) */}
                {!isLast && (
                  <span
                    aria-hidden='true'
                    className={`pointer-events-none absolute -left-3 bottom-0 top-4 w-[1.5px] ${accent.branchTick}`}
                  />
                )}
                {/* Conector horizontal al ras */}
                <span
                  aria-hidden='true'
                  className={`pointer-events-none absolute -left-3 top-4 h-[1.5px] w-3 rounded-r-full ${
                    active || subItem.isActive
                      ? accent.branchTickActive
                      : accent.branchTick
                  }`}
                />
                <CollapsibleTrigger asChild>
                  <SidebarMenuSubButton
                    isActive={active}
                    className={`h-8 gap-2 rounded-md px-2 text-[13px] transition-colors ${
                      active
                        ? `${accent.activeBg} ${accent.activeText} ${accent.activeBorder}`
                        : subItem.isActive
                          ? `${accent.parentActiveBg} ${accent.parentActiveText}`
                          : accent.hoverBg
                    }`}
                  >
                    <span className='flex shrink-0 items-center'>
                      <SubIcon
                        className={`h-3.5 w-3.5 ${
                          active || subItem.isActive ? accent.icon : accent.iconMuted
                        }`}
                      />
                    </span>
                    <span className='truncate'>{subItem.title}</span>
                    <IconChevronRight className='ml-auto h-3.5 w-3.5 opacity-60 transition-transform duration-200 group-data-[state=open]/subcollapsible:rotate-90' />
                  </SidebarMenuSubButton>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  {renderSubTree(
                    subItem.items!,
                    pathname,
                    currentTab,
                    currentView,
                    accent
                  )}
                </CollapsibleContent>
              </SidebarMenuSubItem>
            </Collapsible>
          );
        }

        return (
          <SidebarMenuSubItem key={subItem.id}>
            {/* Tronco vertical superior */}
            <span
              aria-hidden='true'
              className={`pointer-events-none absolute -left-3 -top-1 bottom-1/2 w-[1.5px] ${accent.branchTick}`}
            />
            {/* Tronco vertical inferior (solo si no es el último hijo) */}
            {!isLast && (
              <span
                aria-hidden='true'
                className={`pointer-events-none absolute -left-3 -bottom-1 top-1/2 w-[1.5px] ${accent.branchTick}`}
              />
            )}
            {/* Conector horizontal al ras */}
            <span
              aria-hidden='true'
              className={`pointer-events-none absolute -left-3 top-1/2 h-[1.5px] w-3 -translate-y-1/2 rounded-r-full ${
                active ? accent.branchTickActive : accent.branchTick
              }`}
            />
            <SidebarMenuSubButton
              asChild
              isActive={active}
              className={`h-8 gap-2 rounded-md px-2 text-[13px] transition-colors ${
                active
                  ? `${accent.activeBg} ${accent.activeText} ${accent.activeBorder}`
                  : accent.hoverBg
              }`}
            >
              <Link href={subItem.url} prefetch={false} target={subItem.url === '/pedidos' ? '_blank' : undefined} rel={subItem.url === '/pedidos' ? 'noopener noreferrer' : undefined}>
                <span className='flex shrink-0 items-center'>
                  <SubIcon
                    className={`h-3.5 w-3.5 ${
                      active ? accent.icon : accent.iconMuted
                    }`}
                  />
                </span>
                <span className='truncate'>{subItem.title}</span>
                {active && (
                  <span
                    aria-hidden='true'
                    className={`ml-auto h-1.5 w-1.5 shrink-0 rounded-full ${accent.dot}`}
                  />
                )}
              </Link>
            </SidebarMenuSubButton>
          </SidebarMenuSubItem>
        );
      })}
    </SidebarMenuSub>
  );
}

function normalizeMenuText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function filterSidebarTree(
  items: SidebarTreeItem[],
  query: string
): SidebarTreeItem[] {
  const q = normalizeMenuText(query);
  if (!q) return items;

  const result: SidebarTreeItem[] = [];
  for (const item of items) {
    const selfMatches = normalizeMenuText(item.title).includes(q);
    if (item.items && item.items.length > 0) {
      if (selfMatches) {
        result.push(item);
      } else {
        const matchedChildren = filterSidebarTree(item.items, q);
        if (matchedChildren.length > 0) {
          result.push({ ...item, items: matchedChildren });
        }
      }
    } else if (selfMatches) {
      result.push(item);
    }
  }
  return result;
}

function SidebarTreeBranch({
  item,
  pathname,
  currentTab,
  currentView,
  accent,
  open,
  onOpenChange
}: {
  item: SidebarTreeItem;
  pathname: string | null;
  currentTab: string | null;
  currentView: string | null;
  accent: ModuleAccent;
  open: boolean;
  onOpenChange: (nextOpen: boolean) => void;
}) {
  const Icon =
    item.icon && Icons[item.icon] ? Icons[item.icon] : Icons.logo;
  const directActive = isRouteMatch(
    item.url,
    pathname,
    currentTab,
    currentView
  );
  const branchActive = Boolean(item.isActive || directActive);

  return (
    <Collapsible
      asChild
      open={open}
      onOpenChange={onOpenChange}
      className='group/collapsible'
    >
      <SidebarMenuItem>
        <CollapsibleTrigger asChild>
          <SidebarMenuButton
            tooltip={item.title}
            isActive={directActive}
            className={`transition-colors ${
              branchActive
                ? `${accent.parentActiveBg} ${accent.parentActiveText} ${accent.activeBorder}`
                : accent.parentOpenBg
            }`}
          >
            <Icon className={`shrink-0 ${accent.icon}`} />
            <span className='truncate'>{item.title}</span>
            {item.items && item.items.length > 0 && (
              <span
                className={`ml-auto mr-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none group-data-[collapsible=icon]:hidden ${accent.countBadge}`}
              >
                {item.items.length}
              </span>
            )}
            <IconChevronRight className='h-4 w-4 shrink-0 opacity-65 transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90 group-data-[collapsible=icon]:hidden' />
          </SidebarMenuButton>
        </CollapsibleTrigger>
        <CollapsibleContent>
          {item.items &&
            renderSubTree(
              item.items,
              pathname,
              currentTab,
              currentView,
              accent
            )}
        </CollapsibleContent>
      </SidebarMenuItem>
    </Collapsible>
  );
}

export default function AppSidebar() {
  const { t } = useTranslation('navigation');
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentTab = searchParams?.get('tab') ?? null;
  const currentView = searchParams?.get('view') ?? null;
  const { isOpen } = useMediaQuery();
  const { user, logout } = useAuth();
  const router = useRouter();
  const fallbackItems = useFilteredNavItems(navItems);
  const {
    menu: dynamicMenu,
    activeRole,
    switchableRoles,
    isAdmin,
    isLoading: isMenuLoading,
    isError: isMenuError,
    switchActiveRole
  } = useDynamicMenu();

  const canSwitchRoles = isAdmin || switchableRoles.length > 1;
  const isSimulatingRole = Boolean(
    isAdmin && activeRole && activeRole.code !== 'ADMIN'
  );
  const adminRoleOption = React.useMemo(
    () => switchableRoles.find((r) => r.code === 'ADMIN') ?? null,
    [switchableRoles]
  );

  const handleSwitchRole = React.useCallback(
    async (roleId: string, roleCode?: string) => {
      await switchActiveRole(roleId);
      const code = String(roleCode || '').toUpperCase();
      const landingByRole: Record<string, string> = {
        ADMIN: '/dashboard/overview',
        COMPRAS: '/dashboard/compras',
        PRODUCCION: '/dashboard/produccion',
        INVENTARIO: '/dashboard/inventario',
        VENTAS: '/dashboard/ventas/pos',
        CALIDAD: '/dashboard/compras/calidad/listado',
        CONSULTA: '/dashboard/overview',
        AUDITOR: '/dashboard/overview',
      };
      const target = landingByRole[code] || '/dashboard/overview';
      if (pathname !== target) {
        router.push(target);
      }
    },
    [switchActiveRole, pathname, router]
  );

  // Usa el menú dinámico en árbol desde PostgreSQL vía BFF; fallback solo si hay fallo de red
  const itemsToRender: SidebarTreeItem[] = React.useMemo(() => {
    if (!isMenuError && (dynamicMenu.length > 0 || !isMenuLoading)) {
      return mapDynamicTree(dynamicMenu, pathname, currentTab, currentView);
    }
    return fallbackItems.map((item, idx) => ({
      id: `fallback-${idx}-${item.title}`,
      code: item.title,
      title: item.title,
      url: item.url,
      icon: item.icon as keyof typeof Icons,
      isActive: item.isActive,
      items: (item.items || []).map((sub, sidx) => ({
        id: `fallback-${idx}-${sidx}-${sub.title}`,
        code: `${item.title}.${sub.title}`,
        title: sub.title,
        url: sub.url,
        icon: sub.icon as keyof typeof Icons
      }))
    }));
  }, [
    dynamicMenu,
    isMenuError,
    isMenuLoading,
    fallbackItems,
    pathname,
    currentTab,
    currentView
  ]);

  // Buscador rápido y acordeón exclusivo (solo 1 módulo abierto a la vez)
  const [menuSearch, setMenuSearch] = React.useState('');
  const [openBranchId, setOpenBranchId] = React.useState<string | null>(null);

  // Sincronizar el módulo abierto automáticamente con la ruta activa
  React.useEffect(() => {
    const activeParent = itemsToRender.find(
      (item) => item.items && item.items.length > 0 && item.isActive
    );
    if (activeParent) {
      setOpenBranchId(activeParent.id);
    }
  }, [pathname, currentTab, currentView, itemsToRender]);

  const visibleItems = React.useMemo(
    () => filterSidebarTree(itemsToRender, menuSearch),
    [itemsToRender, menuSearch]
  );

  const isSearchingMenu = menuSearch.trim().length > 0;

  React.useEffect(() => {
    // Side effects based on sidebar state changes
  }, [isOpen]);

  return (
    <Sidebar collapsible='icon'>
      <SidebarHeader className='group-data-[collapsible=icon]:pt-4'>
        <OrgSwitcher />
        <div className='px-1 pt-1 group-data-[collapsible=icon]:hidden'>
          <div className='relative flex items-center'>
            <IconSearch className='pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-muted-foreground' />
            <input
              type='text'
              value={menuSearch}
              onChange={(e) => setMenuSearch(e.target.value)}
              placeholder='Buscar módulo...'
              aria-label='Buscar módulo en el menú'
              className='h-8 w-full rounded-lg border border-emerald-950/15 bg-white/90 pl-8 pr-7 text-xs text-foreground placeholder:text-muted-foreground focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 dark:bg-card'
            />
            {menuSearch && (
              <button
                type='button'
                onClick={() => setMenuSearch('')}
                aria-label='Limpiar búsqueda de menú'
                className='absolute right-1.5 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground'
              >
                <IconX className='h-3.5 w-3.5' />
              </button>
            )}
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent className='overflow-x-hidden'>
        <SidebarGroup>
          <SidebarGroupLabel>{t('menu.overview')}</SidebarGroupLabel>
          <SidebarMenu>
            {isMenuLoading && dynamicMenu.length === 0 ? (
              <div className='space-y-2 px-2 py-2'>
                {[1, 2, 3, 4, 5].map((n) => (
                  <div
                    key={n}
                    className='h-7 animate-pulse rounded-md bg-sidebar-accent/60'
                  />
                ))}
              </div>
            ) : visibleItems.length === 0 ? (
              <div className='px-3 py-4 text-center text-xs text-muted-foreground group-data-[collapsible=icon]:hidden'>
                Sin módulos que coincidan con &ldquo;{menuSearch.trim()}&rdquo;
              </div>
            ) : (
              visibleItems.map((item) => {
                const accent = getModuleAccent(item.code, item.title);
                if (item?.items && item.items.length > 0) {
                  return (
                    <SidebarTreeBranch
                      key={item.id}
                      item={item}
                      pathname={pathname}
                      currentTab={currentTab}
                      currentView={currentView}
                      accent={accent}
                      open={isSearchingMenu ? true : openBranchId === item.id}
                      onOpenChange={(nextOpen) => {
                        if (isSearchingMenu) return;
                        setOpenBranchId(nextOpen ? item.id : null);
                      }}
                    />
                  );
                }

                const Icon =
                  item.icon && Icons[item.icon] ? Icons[item.icon] : Icons.logo;
                const active = isRouteMatch(
                  item.url,
                  pathname,
                  currentTab,
                  currentView
                );

                return (
                  <SidebarMenuItem key={item.id}>
                    <SidebarMenuButton
                      asChild
                      tooltip={item.title}
                      isActive={active}
                      className={`transition-colors ${
                        active
                          ? `${accent.activeBg} ${accent.activeText} ${accent.activeBorder}`
                          : accent.hoverBg
                      }`}
                    >
                      <Link href={item.url} prefetch={false}>
                        <Icon className={`shrink-0 ${accent.icon}`} />
                        <span className='truncate'>{item.title}</span>
                        {active && (
                          <span
                            aria-hidden='true'
                            className={`ml-auto h-1.5 w-1.5 shrink-0 rounded-full group-data-[collapsible=icon]:hidden ${accent.dot}`}
                          />
                        )}
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })
            )}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        {/* Indicador o selector de rol activo en el bloque inferior de Administrador */}
        {activeRole && (
          <div className='px-1 pb-1 group-data-[collapsible=icon]:hidden'>
            {canSwitchRoles ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type='button'
                    className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-2 text-left text-xs transition ${
                      isSimulatingRole
                        ? 'border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100/80 dark:bg-amber-950/30 dark:text-amber-200'
                        : 'border-emerald-950/15 bg-white text-foreground shadow-2xs hover:bg-emerald-50/60 dark:bg-card'
                    }`}
                    title={
                      isSimulatingRole
                        ? 'Modo vista previa de rol activo (clic para cambiar o restaurar)'
                        : 'Cambiar vista de rol'
                    }
                  >
                    <span className='flex items-center gap-1.5 truncate font-medium'>
                      {isSimulatingRole ? (
                        <IconEye className='h-3.5 w-3.5 shrink-0 text-amber-600' />
                      ) : (
                        <IconShield className='h-3.5 w-3.5 shrink-0 text-emerald-700' />
                      )}
                      <span className='truncate'>
                        {isSimulatingRole ? 'Vista: ' : 'Rol: '}
                        {activeRole.name}
                      </span>
                    </span>
                    <IconChevronsDown className='h-3.5 w-3.5 shrink-0 opacity-60' />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  side='top'
                  align='start'
                  sideOffset={8}
                  className='w-64 rounded-xl border border-emerald-950/10 bg-white p-1.5 shadow-lg dark:bg-card'
                >
                  <DropdownMenuLabel className='px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground'>
                    {isAdmin ? 'Cambiar vista de rol' : 'Mis roles asignados'}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator className='my-1 bg-emerald-950/10' />
                  {isSimulatingRole && adminRoleOption && (
                    <>
                      <DropdownMenuItem
                        onClick={() => handleSwitchRole(adminRoleOption.id, adminRoleOption.code)}
                        className='mb-1 flex cursor-pointer items-center gap-2 rounded-lg bg-amber-50/80 px-2.5 py-2 text-xs font-semibold text-amber-900 focus:bg-amber-100/80 dark:bg-amber-950/40 dark:text-amber-200'
                      >
                        <IconShield className='h-3.5 w-3.5 text-amber-700' />
                        <span>Restaurar rol Administrador</span>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator className='my-1 bg-emerald-950/10' />
                    </>
                  )}
                  <div className='space-y-0.5'>
                    {switchableRoles.map((role) => {
                      const selected = activeRole?.id === role.id;
                      return (
                        <DropdownMenuItem
                          key={role.id}
                          onClick={() => handleSwitchRole(role.id, role.code)}
                          className={`flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-xs ${
                            selected
                              ? 'bg-emerald-50 font-semibold text-emerald-900 focus:bg-emerald-100/80'
                              : 'text-foreground focus:bg-slate-50'
                          }`}
                        >
                          <span className='truncate'>{role.name}</span>
                          {selected && <IconCheck className='h-3.5 w-3.5 text-emerald-700' />}
                        </DropdownMenuItem>
                      );
                    })}
                  </div>
                  {isAdmin && (
                    <>
                      <DropdownMenuSeparator className='my-1 bg-emerald-950/10' />
                      <DropdownMenuItem
                        onClick={async () => {
                          if (isSimulatingRole && adminRoleOption) {
                            await switchActiveRole(adminRoleOption.id);
                          }
                          router.push('/dashboard/menu-management');
                        }}
                        className='flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-emerald-700 focus:bg-emerald-50'
                      >
                        <IconSettings className='h-3.5 w-3.5' />
                        <span>Gestionar roles y menú</span>
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <div
                className='flex w-full items-center gap-1.5 rounded-md border border-sidebar-border/80 bg-sidebar-accent/30 px-2.5 py-1.5 text-xs text-muted-foreground'
                title='Rol asignado a tu cuenta'
              >
                <IconLock className='h-3.5 w-3.5 shrink-0 text-emerald-600' />
                <span className='truncate font-medium text-foreground'>
                  Rol: {activeRole.name}
                </span>
              </div>
            )}
          </div>
        )}
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton
                  size='lg'
                  className='data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground'
                >
                  {user && (
                    <UserAvatarProfile
                      className='h-8 w-8 rounded-lg'
                      showInfo
                      user={user}
                    />
                  )}
                  <IconChevronsDown className='ml-auto size-4' />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                className='w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg'
                side='top'
                align='end'
                sideOffset={6}
              >
                <DropdownMenuLabel className='p-0 font-normal'>
                  <div className='space-y-1.5 px-2 py-2'>
                    {user && (
                      <UserAvatarProfile
                        className='h-8 w-8 rounded-lg'
                        showInfo
                        user={user}
                      />
                    )}
                    {activeRole && (
                      <div className='flex items-center gap-1.5 rounded bg-emerald-500/10 px-2 py-1 text-[11px] font-medium text-emerald-800 dark:text-emerald-300'>
                        <IconShield className='h-3 w-3 shrink-0' />
                        <span className='truncate'>Rol activo: {activeRole.name}</span>
                      </div>
                    )}
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />

                <DropdownMenuGroup>
                  <DropdownMenuItem
                    onClick={() => router.push('/dashboard/profile')}
                  >
                    <IconUserCircle className='mr-2 h-4 w-4' />
                    {t('menu.profile')}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => router.push('/dashboard/notifications')}
                  >
                    <IconBell className='mr-2 h-4 w-4' />
                    {t('menu.notifications')}
                  </DropdownMenuItem>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => logout()}
                  className='text-red-600 focus:text-red-600'
                >
                  <IconLogout className='mr-2 h-4 w-4' />
                  {t('menu.logout')}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
