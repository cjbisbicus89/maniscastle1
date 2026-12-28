'use client';

import PageContainer from '@/components/layout/page-container';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function WorkspacesPage() {
  return (
    <PageContainer
      pageTitle='Espacios de Trabajo'
      pageDescription='Gestiona tus espacios de trabajo'
    >
      <Card>
        <CardHeader>
          <CardTitle>Frutos Secos ERP</CardTitle>
        </CardHeader>
        <CardContent>
          <p className='text-muted-foreground'>
            Espacio de trabajo principal. La gestión de equipos se integra con el sistema.
          </p>
        </CardContent>
      </Card>
    </PageContainer>
  );
}

