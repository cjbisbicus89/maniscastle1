import React, { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { fetchClient } from '@/lib/api/fetch-client';

interface ModuleDef {
  name: string;
  module_name: string;
  app_name: string;
  custom: boolean;
  icon?: string;
  description?: string;
}

interface MenuPage {
  name: string;
  title: string;
  module: string;
  standard: string;
  system_page: boolean;
  roles: string[];
}

interface MenuReport {
  name: string;
  report_name: string;
  ref_doctype: string;
  module: string;
  is_standard: string;
  roles: string[];
  report_type: string;
  disabled: boolean;
}

export const MenuManagement: React.FC = () => {
  const [modules, setModules] = useState<ModuleDef[]>([]);
  const [pages, setPages] = useState<MenuPage[]>([]);
  const [reports, setReports] = useState<MenuReport[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadMenuData();
  }, []);

  const loadMenuData = async () => {
    try {
      setLoading(true);
      setError(null);

      // Cargar módulos
      const modulesRes = await fetchClient<ModuleDef[]>('/api/v1/menu/modules');
      setModules(modulesRes.data || []);

      // Cargar páginas
      const pagesRes = await fetchClient<MenuPage[]>('/api/v1/menu/pages');
      setPages(pagesRes.data || []);

      // Cargar reportes
      const reportsRes = await fetchClient<MenuReport[]>('/api/v1/menu/reports');
      setReports(reportsRes.data || []);

    } catch (err) {
      console.error('Error loading menu data:', err);
      setError('Failed to load menu data');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="menu-management container mx-auto py-6">
        <Card>
          <CardHeader>
            <CardTitle>Gestión de Menú</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-center py-8">
              <p>Cargando datos de menú...</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="menu-management container mx-auto py-6">
        <Card>
          <CardHeader>
            <CardTitle>Gestión de Menú</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-center py-8">
              <p className="text-red-500">Error: {error}</p>
              <Button onClick={loadMenuData} className="mt-4">
                Reintentar
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="menu-management container mx-auto py-6">
      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <CardTitle>Gestión de Menú</CardTitle>
            <Button variant="outline" onClick={loadMenuData}>
              Actualizar
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-6">
            {/* Módulos */}
            <div>
              <h3 className="text-lg font-semibold mb-3">Módulos ({modules.length})</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {modules.map((module) => (
                  <div key={module.name} className="border rounded-lg p-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="font-medium">{module.module_name}</div>
                        <div className="text-sm text-muted-foreground">{module.app_name}</div>
                      </div>
                      <Badge variant={module.custom ? 'secondary' : 'default'}>
                        {module.custom ? 'Custom' : 'Standard'}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Páginas */}
            <div>
              <h3 className="text-lg font-semibold mb-3">Páginas del Sistema ({pages.length})</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {pages.map((page) => (
                  <div key={page.name} className="border rounded-lg p-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="font-medium">{page.title}</div>
                        <div className="text-sm text-muted-foreground">{page.name}</div>
                        <div className="text-sm text-muted-foreground">{page.module}</div>
                      </div>
                      <Badge variant={page.standard === 'Yes' ? 'default' : 'secondary'}>
                        {page.standard}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Reportes */}
            <div>
              <h3 className="text-lg font-semibold mb-3">Reportes ({reports.length})</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {reports.map((report) => (
                  <div key={report.name} className="border rounded-lg p-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="font-medium">{report.report_name}</div>
                        <div className="text-sm text-muted-foreground">{report.ref_doctype}</div>
                        <div className="text-sm text-muted-foreground">{report.module}</div>
                      </div>
                      <Badge variant={report.is_standard === 'Yes' ? 'default' : 'secondary'}>
                        {report.is_standard}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default MenuManagement;
