import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';

export function KPICardsSkeleton() {
  return (
    <div className='grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4'>
      {Array.from({ length: 4 }).map((_, i) => (
        <Card key={i} className='@container/card'>
          <CardHeader>
            <Skeleton className='h-4 w-[100px]' />
            <Skeleton className='h-8 w-[120px] mt-2' />
            <Skeleton className='h-6 w-[80px] mt-2' />
          </CardHeader>
          <CardFooter className='flex-col items-start gap-1.5 text-sm'>
            <Skeleton className='h-4 w-[140px]' />
            <Skeleton className='h-4 w-[160px]' />
          </CardFooter>
        </Card>
      ))}
    </div>
  );
}
