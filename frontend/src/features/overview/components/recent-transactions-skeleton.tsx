import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent, CardHeader } from '@/components/ui/card';

export function RecentTransactionsSkeleton() {
  return (
    <Card className='h-full'>
      <CardHeader>
        <Skeleton className='h-6 w-[180px]' />
        <Skeleton className='h-4 w-[220px] mt-2' />
      </CardHeader>
      <CardContent>
        <div className='space-y-8'>
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className='flex items-center'>
              <Skeleton className='h-9 w-9 rounded-full' />
              <div className='ml-4 space-y-1 flex-1'>
                <Skeleton className='h-4 w-[140px]' />
                <Skeleton className='h-4 w-[100px]' />
              </div>
              <Skeleton className='h-4 w-[90px]' />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
