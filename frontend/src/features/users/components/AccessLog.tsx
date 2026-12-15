import React, { useState, useEffect } from 'react';
import { ActivityLog, AccessLog, DocShare } from '@/types/user.types';
import { useAuditStore } from '@/features/users/store/audit.store';
import { useUserManagementStore } from '@/features/users/store/user-management.store';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Button,
  Input,
  Label,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableCell,
  TableHead,
  Badge,
  LoadingSpinner,
  Alert,
  AlertDescription,
  ScrollArea,
  Separator,
  // DatePicker,
  // DatePickerContent,
  // DatePickerTrigger,
  Calendar,
} from '@/components/ui';

/**
 * ActivityLog Component - Visualización de Logs de Acceso
 * 
 * Muestra el historial de accesos y exportaciones del sistema con filtros avanzados
 * Prioridad 1 - Ítem #7 del Top 10 Faltantes
 */
export type { ActivityLog as ActivityLogType };
const SELECT_ALL_VALUE = '__all__';

export const ActivityLogComponent: React.FC = () => {
  const {
    accessLogs,
    loading,
    error,
    fetchAccessLogs,
    clearError,
  } = useAuditStore();

  const { users } = useUserManagementStore();
  
  const [filters, setFilters] = useState<any>({
    limit: 50,
    offset: 0,
  });

  const [dateRange, setDateRange] = useState<{
    from?: Date;
    to?: Date;
  }>({});

  useEffect(() => {
    fetchAccessLogs(filters);
  }, [fetchAccessLogs, filters]);

  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => clearError(), 5000);
      return () => clearTimeout(timer);
    }
  }, [error, clearError]);

  const handleFilterChange = (key: string, value: any) => {
    const newFilters = { ...filters, [key]: value, offset: 0 };
    setFilters(newFilters);
  };

  const handleDateRangeChange = (type: 'from' | 'to', date?: Date) => {
    const newDateRange = { ...dateRange, [type]: date };
    setDateRange(newDateRange);
    
    if (date) {
      const dateStr = date.toISOString().split('T')[0];
      handleFilterChange(type === 'from' ? 'date_from' : 'date_to', dateStr);
    } else {
      handleFilterChange(type === 'from' ? 'date_from' : 'date_to', undefined);
    }
  };

  const handleRefresh = () => {
    fetchAccessLogs(filters);
  };

  const getExportTypeBadge = (exportType?: string) => {
    const typeColors: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
      'PDF': 'default',
      'Excel': 'outline',
      'CSV': 'secondary',
      'Print': 'outline',
      'Revoke': 'outline',
    };
    
    return (
      <Badge variant={typeColors[exportType || 'Unknown'] || 'secondary'}>
        {exportType || 'Unknown'}
      </Badge>
    );
  };

  const getMethodBadge = (method?: string) => {
    const methodColors: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
      'GET': 'default',
      'POST': 'outline',
      'PUT': 'secondary',
      'Delete': 'outline',
      'PATCH': 'outline',
    };
    
    return (
      <Badge variant={methodColors[method || 'Unknown'] || 'secondary'}>
        {method || 'Unknown'}
      </Badge>
    );
  };

  const getUserDisplayName = (userEmail?: string) => {
    if (!userEmail) return 'System';
    const user = users.find(u => u.email === userEmail);
    return user?.full_name || userEmail;
  };

  const formatDateTime = (dateTime: string) => {
    try {
      const date = new Date(dateTime);
      return date.toLocaleString('es-ES', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch {
      return dateTime;
    }
  };

  const uniqueExportTypes = Array.from(new Set(accessLogs.map(log => log.export_type).filter(Boolean))) as string[];
  const uniqueDoctypes = Array.from(new Set(accessLogs.map(log => log.reference_doctype).filter(Boolean))) as string[];
  const uniqueReports = Array.from(new Set(accessLogs.map(log => log.report_name).filter(Boolean))) as string[];
  const uniquePages = Array.from(new Set(accessLogs.map(log => log.page).filter(Boolean))) as string[];
  const uniqueMethods = Array.from(new Set(accessLogs.map(log => log.method).filter(Boolean))) as string[];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Logs de Acceso</h2>
          <p className="text-muted-foreground">
            Historial de accesos, exportaciones y llamadas al sistema
          </p>
        </div>
        <Button onClick={handleRefresh} disabled={loading}>
          {loading ? <LoadingSpinner className="mr-2 h-4 w-4" /> : null}
          Actualizar
        </Button>
      </div>

      {/* Error Alert */}
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Filtros</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="user-filter">Usuario</Label>
              <Select
                value={filters.user ?? SELECT_ALL_VALUE}
                onValueChange={(value) =>
                  handleFilterChange('user', value === SELECT_ALL_VALUE ? undefined : value)
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Todos los usuarios" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SELECT_ALL_VALUE}>Todos los usuarios</SelectItem>
                  {users.map((user) => (
                    <SelectItem key={user.email} value={user.email}>
                      {user.full_name || user.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="export-type-filter">Tipo de Exportación</Label>
              <Select
                value={filters.export_type ?? SELECT_ALL_VALUE}
                onValueChange={(value) =>
                  handleFilterChange('export_type', value === SELECT_ALL_VALUE ? undefined : value)
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Todos los tipos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SELECT_ALL_VALUE}>Todos los tipos</SelectItem>
                  {uniqueExportTypes.map((type) => (
                    <SelectItem key={type} value={type}>
                      {type}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="method-filter">Método HTTP</Label>
              <Select
                value={filters.method ?? SELECT_ALL_VALUE}
                onValueChange={(value) =>
                  handleFilterChange('method', value === SELECT_ALL_VALUE ? undefined : value)
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Todos los métodos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SELECT_ALL_VALUE}>Todos los métodos</SelectItem>
                  {uniqueMethods.map((method) => (
                    <SelectItem key={method} value={method}>
                      {method}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
            <div className="space-y-2">
              <Label htmlFor="doctype-filter">Tipo de Documento</Label>
              <Select
                value={filters.doctype ?? SELECT_ALL_VALUE}
                onValueChange={(value) =>
                  handleFilterChange('doctype', value === SELECT_ALL_VALUE ? undefined : value)
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Todos los tipos" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SELECT_ALL_VALUE}>Todos los tipos</SelectItem>
                  {uniqueDoctypes.map((doctype) => (
                    <SelectItem key={doctype} value={doctype}>
                      {doctype}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="report-filter">Reporte</Label>
              <Select
                value={filters.report ?? SELECT_ALL_VALUE}
                onValueChange={(value) =>
                  handleFilterChange('report', value === SELECT_ALL_VALUE ? undefined : value)
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Todos los reportes" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SELECT_ALL_VALUE}>Todos los reportes</SelectItem>
                  {uniqueReports.map((report) => (
                    <SelectItem key={report} value={report}>
                      {report}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="page-filter">Página</Label>
              <Select
                value={filters.page ?? SELECT_ALL_VALUE}
                onValueChange={(value) =>
                  handleFilterChange('page', value === SELECT_ALL_VALUE ? undefined : value)
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Todas las páginas" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SELECT_ALL_VALUE}>Todas las páginas</SelectItem>
                  {uniquePages.map((page) => (
                    <SelectItem key={page} value={page}>
                      {page}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <Separator className="my-4" />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-xs font-medium">Fecha Desde</Label>
              <Input
                type="date"
                value={dateRange.from ? dateRange.from.toISOString().split('T')[0] : ''}
                onChange={(e) => {
                  const date = e.target.value ? new Date(e.target.value) : undefined;
                  handleDateRangeChange('from', date);
                }}
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-medium">Fecha Hasta</Label>
              <Input
                type="date"
                value={dateRange.to ? dateRange.to.toISOString().split('T')[0] : ''}
                onChange={(e) => {
                  const date = e.target.value ? new Date(e.target.value) : undefined;
                  handleDateRangeChange('to', date);
                }}
              />
            </div>
          </div>

          <div className="flex justify-end space-x-2 mt-4">
            <Button
              variant="outline"
              onClick={() => {
                setFilters({ limit: 50, offset: 0 });
                setDateRange({});
              }}
            >
              Limpiar Filtros
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Access Logs Table */}
      <Card>
        <CardHeader>
          <CardTitle>Registros de Acceso ({accessLogs.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <LoadingSpinner className="mr-2" />
              Cargando logs de acceso...
            </div>
          ) : accessLogs.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No se encontraron registros de acceso con los filtros seleccionados
            </div>
          ) : (
            <ScrollArea className="h-[600px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Fecha y Hora</TableHead>
                    <TableHead>Usuario</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Documento</TableHead>
                    <TableHead>Reporte/Página</TableHead>
                    <TableHead>Método</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {accessLogs.map((log) => (
                    <TableRow key={log.name}>
                      <TableCell className="font-mono text-sm">
                        {formatDateTime(log.creation)}
                      </TableCell>
                      <TableCell>
                        {getUserDisplayName(log.user)}
                      </TableCell>
                      <TableCell>
                        {log.export_type && getExportTypeBadge(log.export_type)}
                      </TableCell>
                      <TableCell>
                        {log.reference_doctype && (
                          <div className="space-y-1">
                            <Badge variant="outline" className="text-xs">
                              {log.reference_doctype}
                            </Badge>
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          {log.report_name && (
                            <Badge variant="secondary" className="text-xs">
                              Report: {log.report_name}
                            </Badge>
                          )}
                          {log.page && (
                            <Badge variant="outline" className="text-xs">
                              Page: {log.page}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        {log.method && getMethodBadge(log.method)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export type { AccessLog as AccessLogType };
