'use client';

import PageContainer from '@/components/layout/page-container';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from '@/components/ui/card';
import { BadgeCheck } from 'lucide-react';

export default function ExclusivePage() {
  return (
    <PageContainer>
      <div className='space-y-6'>
        <div>
          <h1 className='flex items-center gap-2 text-3xl font-bold tracking-tight'>
            <BadgeCheck className='h-7 w-7 text-green-600' />
            Área Exclusiva
          </h1>
          <p className='text-muted-foreground'>
            Funcionalidades avanzadas del ERP Frutos Secos.
          </p>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Próximamente</CardTitle>
            <CardDescription>
              Funcionalidades exclusivas en desarrollo.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className='text-lg text-muted-foreground'>
              Esta sección estará disponible próximamente.
            </div>
          </CardContent>
        </Card>
      </div>
    </PageContainer>
  );
}

