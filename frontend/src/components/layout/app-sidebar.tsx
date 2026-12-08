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
  IconSettings,
  IconShield,
  IconUserCircle
} from '@tabler/icons-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import * as React from 'react';
import { Icons } from '../icons';
import { OrgSwitcher } from '../org-switcher';

interface SidebarTreeItem {
  id: string;
  title: string;
  url: string;
  icon?: keyof typeof Icons;
  isActive?: boolean;
  items?: SidebarTreeItem[];
}

function isRouteMatch(
  itemUrl: string,
  pathname: string | null,
  currentTab: string | null
): boolean {
  if (!pathname || !itemUrl || itemUrl === '#') return false;
  const [baseUrl, queryStr] = itemUrl.split('?');
  const cleanBase = baseUrl.replace(/\/+$/, '') || '/';
  const cleanPath = pathname.replace(/\/+$/, '') || '/';

  if (queryStr) {
    const expectedTab = new URLSearchParams(queryStr).get('tab');
    return cleanPath === cleanBase && currentTab === expectedTab;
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
  currentTab: string | null
): boolean {
  if (!pathname) return false;
  if (isRouteMatch(node.url, pathname, currentTab)) return true;
  if (
    node.url &&
    node.url !== '#' &&
    !node.url.includes('?') &&
    pathname.startsWith(`${node.url.replace(/\/+$/, '')}/`)
  ) {
    return true;
  }
  return (node.items || []).some((child) =>
    hasActiveDescendant(child, pathname, currentTab)
  );
}

function mapDynamicTree(
  nodes: DynamicMenuNode[],
  pathname: string | null,
  currentTab: string | null
): SidebarTreeItem[] {
  return nodes.map((node) => ({
    id: node.id,
    title: node.title,
    url: node.url,
    icon: (node.icon as keyof typeof Icons) || 'page',
    isActive: hasActiveDescendant(node, pathname, currentTab),
    items: node.items?.length
      ? mapDynamicTree(node.items, pathname, currentTab)
      : []
  }));
}

function renderSubTree(
  items: SidebarTreeItem[],
  pathname: string | null,
  currentTab: string | null
) {
  return (
    <SidebarMenuSub>
      {items.map((subItem) => {
        const hasChildren = Boolean(subItem.items && subItem.items.length > 0);
        const active = isRouteMatch(subItem.url, pathname, currentTab);
        if (hasChildren) {
          return (
            <Collapsible
              key={subItem.id}
              asChild
              defaultOpen={subItem.isActive}
              className='group/subcollapsible'
            >
              <SidebarMenuSubItem>
                <CollapsibleTrigger asChild>
                  <SidebarMenuSubButton isActive={active}>
                    <span>{subItem.title}</span>
                    <IconChevronRight className='ml-auto h-3.5 w-3.5 transition-transform duration-200 group-data-[state=open]/subcollapsible:rotate-90' />
                  </SidebarMenuSubButton>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  {renderSubTree(subItem.items!, pathname, currentTab)}
                </CollapsibleContent>
              </SidebarMenuSubItem>
            </Collapsible>
          );
        }
        return (
          <SidebarMenuSubItem key={subItem.id}>
            <SidebarMenuSubButton asChild isActive={active}>
              <Link href={subItem.url}>
                <span>{subItem.title}</span>
              </Link>
            </SidebarMenuSubButton>
          </SidebarMenuSubItem>
        );
      })}
    </SidebarMenuSub>
  );
}

export default function AppSidebar() {
  const { t } = useTranslation('navigation');
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const currentTab = searchParams?.get('tab') ?? null;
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

  // Usa el menú dinámico en árbol desde PostgreSQL vía BFF; fallback solo si hay fallo de red
  const itemsToRender: SidebarTreeItem[] = React.useMemo(() => {
    if (!isMenuError && (dynamicMenu.length > 0 || !isMenuLoading)) {
      return mapDynamicTree(dynamicMenu, pathname, currentTab);
    }
    return fallbackItems.map((item, idx) => ({
      id: `fallback-${idx}-${item.title}`,
      title: item.title,
      url: item.url,
      icon: item.icon as keyof typeof Icons,
      isActive: item.isActive,
      items: (item.items || []).map((sub, sidx) => ({
        id: `fallback-${idx}-${sidx}-${sub.title}`,
        title: sub.title,
        url: sub.url,
        icon: sub.icon as keyof typeof Icons
      }))
    }));
  }, [dynamicMenu, isMenuError, isMenuLoading, fallbackItems, pathname, currentTab]);

  React.useEffect(() => {
    // Side effects based on sidebar state changes
  }, [isOpen]);

  return (
    <Sidebar collapsible='icon'>
      <SidebarHeader className='group-data-[collapsible=icon]:pt-4'>
        <OrgSwitcher />

        {/* Indicador o selector de rol activo (estricto según permisos RBAC) */}
        {activeRole && (
          <div className='px-2 pb-1 group-data-[collapsible=icon]:hidden'>
            {canSwitchRoles ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
                    type='button'
                    className={`flex w-full items-center justify-between rounded-md border px-2.5 py-1.5 text-left text-xs transition ${
                      isSimulatingRole
                        ? 'border-amber-400/70 bg-amber-50/80 text-amber-950 hover:bg-amber-100/80 dark:bg-amber-950/30 dark:text-amber-200'
                        : 'border-sidebar-border bg-sidebar-accent/40 hover:bg-sidebar-accent'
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
                        <IconShield className='h-3.5 w-3.5 shrink-0 text-emerald-600' />
                      )}
                      <span className='truncate'>
                        {isSimulatingRole ? 'Vista: ' : 'Rol: '}
                        {activeRole.name}
                      </span>
                    </span>
                    <IconChevronsDown className='h-3.5 w-3.5 shrink-0 opacity-60' />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align='start' className='w-60'>
                  <DropdownMenuLabel className='text-xs font-medium text-muted-foreground'>
                    {isAdmin ? 'Cambiar vista de rol' : 'Mis roles asignados'}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {isSimulatingRole && adminRoleOption && (
                    <>
                      <DropdownMenuItem
                        onClick={() => switchActiveRole(adminRoleOption.id)}
                        className='flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-300'
                      >
                        <IconShield className='h-3.5 w-3.5' />
                        <span>Restaurar rol Administrador</span>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                    </>
                  )}
                  {switchableRoles.map((role) => {
                    const selected = activeRole?.id === role.id;
                    return (
                      <DropdownMenuItem
                        key={role.id}
                        onClick={() => switchActiveRole(role.id)}
                        className='flex items-center justify-between'
                      >
                        <span className='truncate'>{role.name}</span>
                        {selected && <IconCheck className='h-4 w-4 text-emerald-600' />}
                      </DropdownMenuItem>
                    );
                  })}
                  {isAdmin && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        onClick={() => router.push('/dashboard/menu-management')}
                        className='flex items-center gap-2 text-xs font-medium text-emerald-700'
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
            ) : (
              itemsToRender.map((item) => {
                const Icon =
                  item.icon && Icons[item.icon] ? Icons[item.icon] : Icons.logo;
                return item?.items && item?.items?.length > 0 ? (
                  <Collapsible
                    key={item.id}
                    asChild
                    defaultOpen={item.isActive}
                    className='group/collapsible'
                  >
                    <SidebarMenuItem>
                      <CollapsibleTrigger asChild>
                        <SidebarMenuButton
                          tooltip={item.title}
                          isActive={isRouteMatch(item.url, pathname, currentTab)}
                        >
                          {item.icon && <Icon />}
                          <span>{item.title}</span>
                          <IconChevronRight className='ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90' />
                        </SidebarMenuButton>
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        {renderSubTree(item.items, pathname, currentTab)}
                      </CollapsibleContent>
                    </SidebarMenuItem>
                  </Collapsible>
                ) : (
                  <SidebarMenuItem key={item.id}>
                    <SidebarMenuButton
                      asChild
                      tooltip={item.title}
                      isActive={isRouteMatch(item.url, pathname, currentTab)}
                    >
                      <Link href={item.url}>
                        <Icon />
                        <span>{item.title}</span>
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
