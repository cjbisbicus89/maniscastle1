import React from 'react';
import { SidebarTrigger } from '../ui/sidebar';
import { Separator } from '../ui/separator';
import { Breadcrumbs } from '../breadcrumbs';
import { ThemeSelector } from '../themes/theme-selector';
import { ThemeModeToggle } from '../themes/theme-mode-toggle';
import { LanguageSwitcher } from './language-switcher';
import { NotificationCenter } from '@/features/notifications/components/notification-center';

export default function Header() {
  return (
    <header className='sticky top-0 z-20 flex h-14 w-full max-w-full shrink-0 items-center justify-between gap-2 overflow-x-clip border-b border-border/60 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 transition-[width,height] ease-linear'>
      <div className='flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden px-2.5 sm:gap-2 sm:px-4'>
        <SidebarTrigger className='-ml-1 shrink-0' />
        <Separator orientation='vertical' className='mr-1 h-4 shrink-0' />
        <div className='min-w-0 flex-1 overflow-hidden'>
          <Breadcrumbs />
        </div>
      </div>

      <div className='flex shrink-0 items-center gap-1.5 px-2.5 sm:gap-2 sm:px-4'>
        <LanguageSwitcher />
        <ThemeModeToggle />
        <div className='hidden xl:block'>
          <ThemeSelector />
        </div>
        <NotificationCenter />
      </div>
    </header>
  );
}
