import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';

export const MenuManagement: React.FC = () => {
  return (
    <div className="menu-management container mx-auto py-6">
      <Card>
        <CardHeader>
          <CardTitle>Gestión de Menú</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div>
              <h3 className="text-lg font-semibold">Módulos</h3>
              <p>Cargando módulos...</p>
            </div>
            <div>
              <h3 className="text-lg font-semibold">Páginas</h3>
              <p>Cargando páginas...</p>
            </div>
            <div>
              <h3 className="text-lg font-semibold">Reportes</h3>
              <p>Cargando reportes...</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default MenuManagement;
