'use client';

import PageContainer from '@/components/layout/page-container';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function TeamPage() {
  return (
    <PageContainer
      pageTitle='Gestión de Equipo'
      pageDescription='Gestiona tu equipo de trabajo, miembros y roles.'
    >
      <Card>
        <CardHeader>
          <CardTitle>Equipo</CardTitle>
        </CardHeader>
        <CardContent>
          <p className='text-muted-foreground'>
            La gestión de equipos se integra con el sistema. Próximamente disponible.
          </p>
        </CardContent>
      </Card>
    </PageContainer>
  );
}
