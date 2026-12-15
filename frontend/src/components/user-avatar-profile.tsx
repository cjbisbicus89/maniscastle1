'use client';

import { useEffect, useState } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { fetchClient } from '@/lib/api/fetch-client';

interface UserAvatarProfileProps {
  className?: string;
  showInfo?: boolean;
  user: {
    image?: string;
    fullName?: string | null;
    email?: string;
  } | null;
}

interface CachedProfileMeta {
  image?: string;
  fullName?: string;
}

const profileCache = new Map<string, CachedProfileMeta>();
const inFlightRequests = new Map<string, Promise<CachedProfileMeta>>();

async function resolveProfileMeta(email: string): Promise<CachedProfileMeta> {
  const key = email.trim().toLowerCase();
  if (profileCache.has(key)) {
    return profileCache.get(key)!;
  }
  if (inFlightRequests.has(key)) {
    return inFlightRequests.get(key)!;
  }

  const req = (async () => {
    try {
      const res = await fetchClient<{ image?: string; fullName?: string }>('/auth/profile');
      const meta: CachedProfileMeta = {
        image: res?.data?.image || undefined,
        fullName: res?.data?.fullName || undefined,
      };
      profileCache.set(key, meta);
      return meta;
    } catch {
      const empty: CachedProfileMeta = {};
      profileCache.set(key, empty);
      return empty;
    } finally {
      inFlightRequests.delete(key);
    }
  })();

  inFlightRequests.set(key, req);
  return req;
}

function getDisplayName(
  user: UserAvatarProfileProps['user'],
  enrichedFullName?: string
): string {
  const rawName = (enrichedFullName || user?.fullName || '').trim();
  const email = (user?.email || '').trim();
  if (
    email.toLowerCase() === 'administrator' &&
    (!rawName || rawName.toLowerCase() === 'test update')
  ) {
    return 'Administrador';
  }
  return rawName || email || 'Usuario';
}

function getInitials(displayName: string): string {
  const parts = displayName
    .split(/\s+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  if (parts.length === 1 && parts[0].length >= 2) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return 'MC';
}

export function UserAvatarProfile({
  className,
  showInfo = false,
  user,
}: UserAvatarProfileProps) {
  const emailKey = (user?.email || '').trim().toLowerCase();
  const [resolvedMeta, setResolvedMeta] = useState<CachedProfileMeta | null>(() =>
    emailKey && profileCache.has(emailKey) ? profileCache.get(emailKey)! : null
  );

  useEffect(() => {
    let active = true;
    if (!emailKey || user?.image) return;
    const token =
      typeof window !== 'undefined' ? localStorage.getItem('auth_access_token') : null;
    if (!token) return;

    resolveProfileMeta(emailKey).then((meta) => {
      if (active) {
        setResolvedMeta(meta);
      }
    });

    return () => {
      active = false;
    };
  }, [emailKey, user?.image]);

  const effectiveImage = user?.image || resolvedMeta?.image || '';
  const displayName = getDisplayName(user, resolvedMeta?.fullName);
  const initials = getInitials(displayName);

  return (
    <div className='flex items-center gap-2'>
      <Avatar className={className}>
        {effectiveImage ? <AvatarImage src={effectiveImage} alt={displayName} /> : null}
        <AvatarFallback className='rounded-lg bg-emerald-600/15 font-semibold text-emerald-800 dark:text-emerald-300'>
          {initials}
        </AvatarFallback>
      </Avatar>

      {showInfo && (
        <div className='grid flex-1 text-left text-sm leading-tight'>
          <span className='truncate font-semibold'>{displayName}</span>
          <span className='text-muted-foreground truncate text-xs'>
            {user?.email || ''}
          </span>
        </div>
      )}
    </div>
  );
}
