'use client';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import { UserAvatarProfile } from '@/components/user-avatar-profile';
import { LanguageSelectorCompact } from '@/components/ui/language-selector';
import { useAuth } from '@/features/auth/hooks/useAuth';
import { useTranslationEnhanced } from '@/hooks/use-translation';
import { useRouter } from 'next/navigation';
import { LogOut, User, Bell, Settings } from 'lucide-react';

export function UserNav() {
  const { user, logout, isAuthenticated } = useAuth();
  const { t } = useTranslationEnhanced();
  const router = useRouter();

  if (isAuthenticated && user) {
    return (
      <div className="flex items-center gap-2">
        <LanguageSelectorCompact />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant='ghost' className='relative h-8 w-8 rounded-full'>
              <UserAvatarProfile user={user} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className='w-56'
            align='end'
            sideOffset={10}
            forceMount
          >
          <DropdownMenuLabel className='font-normal'>
            <div className='flex flex-col space-y-1'>
              <p className='text-sm leading-none font-medium'>
                {user.fullName}
              </p>
              <p className='text-muted-foreground text-xs leading-none'>
                {user.email}
              </p>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuItem onClick={() => router.push('/dashboard/profile')}>
              <User className='mr-2 h-4 w-4' />
              {String(t('common.profile'))}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push('/dashboard/notifications')}>
              <Bell className='mr-2 h-4 w-4' />
              {String(t('common.notifications'))}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push('/dashboard/settings')}>
              <Settings className='mr-2 h-4 w-4' />
              {String(t('common.settings'))}
            </DropdownMenuItem>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => logout()}>
            <LogOut className='mr-2 h-4 w-4' />
            {String(t('common.logout'))}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
    );
  }
  return null;
}
