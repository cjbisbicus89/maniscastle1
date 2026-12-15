'use client';

import {
  KBarAnimator,
  KBarPortal,
  KBarPositioner,
  KBarProvider,
  KBarSearch,
  useRegisterActions,
  type Action
} from 'kbar';
import { useRouter } from 'next/navigation';
import { useMemo } from 'react';
import RenderResults from './render-result';
import useThemeSwitching from './use-theme-switching';
import { useDynamicMenu } from '@/hooks/use-dynamic-menu';
import type { DynamicMenuNode } from '@/services/api/rbac-menu.api';

function collectMenuActions(
  nodes: DynamicMenuNode[],
  sectionName: string,
  navigateTo: (url: string) => void
): Action[] {
  const result: Action[] = [];

  for (const node of nodes || []) {
    if (!node.permissions?.canView) continue;

    const hasRealUrl = Boolean(node.url && node.url !== '#');
    const children = Array.isArray(node.items) ? node.items : [];

    if (hasRealUrl) {
      result.push({
        id: `rbac-${node.code}`,
        name: node.title,
        shortcut: node.shortcut?.length ? node.shortcut : undefined,
        keywords: `${node.title} ${node.code} ${sectionName}`.toLowerCase(),
        section: sectionName,
        subtitle: `Ir a ${node.title}`,
        perform: () => navigateTo(node.url)
      });
    }

    if (children.length > 0) {
      result.push(
        ...collectMenuActions(
          children,
          node.title || sectionName,
          navigateTo
        )
      );
    }
  }

  return result;
}

export default function KBar({ children }: { children: React.ReactNode }) {
  return (
    <KBarProvider actions={[]}>
      <KBarComponent>{children}</KBarComponent>
    </KBarProvider>
  );
}

const KBarComponent = ({ children }: { children: React.ReactNode }) => {
  const router = useRouter();
  const { menu } = useDynamicMenu();

  useThemeSwitching();

  const dynamicActions = useMemo(() => {
    const navigateTo = (url: string) => {
      router.push(url);
    };
    return collectMenuActions(menu || [], 'Navegación Principal', navigateTo);
  }, [menu, router]);

  useRegisterActions(dynamicActions, [dynamicActions]);

  return (
    <>
      <KBarPortal>
        <KBarPositioner className='bg-background/80 fixed inset-0 z-99999 p-0! backdrop-blur-sm'>
          <KBarAnimator className='bg-card text-card-foreground relative mt-64! w-full max-w-[600px] -translate-y-12! overflow-hidden rounded-xl border shadow-xl'>
            <div className='bg-card border-border sticky top-0 z-10 border-b'>
              <KBarSearch
                defaultPlaceholder='Escribe un módulo, pantalla o acción para ir rápido...'
                className='bg-card w-full border-none px-6 py-4 text-base outline-hidden focus:ring-0 focus:ring-offset-0 focus:outline-hidden'
              />
            </div>
            <div className='max-h-[400px] overflow-y-auto'>
              <RenderResults />
            </div>
          </KBarAnimator>
        </KBarPositioner>
      </KBarPortal>
      {children}
    </>
  );
};
