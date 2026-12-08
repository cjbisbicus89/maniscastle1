import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

interface UserAvatarProfileProps {
  className?: string;
  showInfo?: boolean;
  user: {
    image?: string;
    fullName?: string | null;
    email?: string;
  } | null;
}

function getDisplayName(user: UserAvatarProfileProps['user']): string {
  const rawName = (user?.fullName || '').trim();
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
  user
}: UserAvatarProfileProps) {
  const displayName = getDisplayName(user);
  const initials = getInitials(displayName);

  return (
    <div className='flex items-center gap-2'>
      <Avatar className={className}>
        <AvatarImage src={user?.image || ''} alt={displayName} />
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
