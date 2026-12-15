import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent, CardHeader } from '@/components/ui/card';

export function InventoryMovementsAreaSkeleton() {
  return (
    <Card>
      <CardHeader>
        <Skeleton className='h-6 w-[220px]' />
        <Skeleton className='h-4 w-[280px] mt-2' />
      </CardHeader>
      <CardContent>
        <div className='h-[300px] flex items-end justify-around gap-1'>
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className='flex-1 flex flex-col gap-2'>
              <Skeleton className='h-[180px] w-full' />
              <Skeleton className='h-4 w-full' />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
