import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent, CardHeader } from '@/components/ui/card';

export function ComprasProduccionBarSkeleton() {
  return (
    <Card>
      <CardHeader>
        <Skeleton className='h-6 w-[200px]' />
        <Skeleton className='h-4 w-[150px] mt-2' />
      </CardHeader>
      <CardContent>
        <div className='h-[300px] flex items-end justify-around gap-2'>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className='flex-1 flex flex-col gap-2'>
              <Skeleton className='h-[200px] w-full' />
              <Skeleton className='h-4 w-full' />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
