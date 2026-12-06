import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent, CardHeader } from '@/components/ui/card';

export function StockWarehousePieSkeleton() {
  return (
    <Card className='flex h-full flex-col'>
      <CardHeader className='items-center pb-0'>
        <Skeleton className='h-6 w-[150px]' />
        <Skeleton className='h-4 w-[180px] mt-2' />
      </CardHeader>
      <CardContent className='flex flex-1 items-center justify-center pb-0'>
        <Skeleton className='h-[250px] w-[250px] rounded-full' />
      </CardContent>
    </Card>
  );
}
