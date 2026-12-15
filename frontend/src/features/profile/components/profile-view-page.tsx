'use client';

import { useAuth } from '@/features/auth/hooks/useAuth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { UserAvatarProfile } from '@/components/user-avatar-profile';

export default function ProfileViewPage() {
  const { user } = useAuth();

  return (
    <div className='flex w-full flex-col p-4'>
      <Card>
        <CardHeader>
          <CardTitle>Perfil de Usuario</CardTitle>
        </CardHeader>
        <CardContent className='space-y-4'>
          {user && (
            <>
              <UserAvatarProfile user={user} showInfo className='h-16 w-16' />
              <div className='grid gap-2 pt-4'>
                <div>
                  <span className='text-sm font-medium text-muted-foreground'>Email</span>
                  <p>{user.email}</p>
                </div>
                <div>
                  <span className='text-sm font-medium text-muted-foreground'>Nombre</span>
                  <p>{user.fullName}</p>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
