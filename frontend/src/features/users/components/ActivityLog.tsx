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
 * ActivityLog Component - Visualización de Logs de Actividad
 * 
 * Muestra el historial de actividades del sistema con filtros avanzados
 * Prioridad 1 - Ítem #3 del Top 10 Faltantes
 */
const SELECT_ALL_VALUE = '__all__';
const isNonEmptyString = (value: string | null | undefined): value is string =>
  typeof value === 'string' && value.length > 0;

export const ActivityLogComponent: React.FC = () => {
  const {
    activityLogs,
    loading,
    error,
    fetchActivityLogs,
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
    fetchActivityLogs(filters);
  }, [fetchActivityLogs, filters]);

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
    fetchActivityLogs(filters);
  };

  const getStatusBadge = (status?: string) => {
    const statusColors: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
      'Success': 'default',
      'Completed': 'default',
      'Failed': 'destructive',
      'Error': 'destructive',
      'Pending': 'secondary',
      'In Progress': 'outline',
    };
    
    return (
      <Badge variant={statusColors[status || 'Unknown'] || 'secondary'}>
        {status || 'Unknown'}
      </Badge>
    );
  };

  const getOperationBadge = (operation: string) => {
    const operationColors: Record<string, 'default' | 'secondary' | 'outline'> = {
      'Create': 'default',
      'Update': 'outline',
      'Delete': 'outline',
      'Login': 'default',
      'Logout': 'secondary',
      'Export': 'outline',
      'Import': 'outline',
      'Share': 'default',
      'Revoke': 'outline',
    };
    
    return (
      <Badge variant={operationColors[operation] || 'secondary'}>
        {operation}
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

  const uniqueOperations = Array.from(new Set(activityLogs.map(log => log.operation))).filter(isNonEmptyString);
  const uniqueStatuses = Array.from(new Set(activityLogs.map(log => log.status))).filter(isNonEmptyString);
  const uniqueDoctypes = Array.from(new Set(activityLogs.map(log => log.reference_doctype))).filter(isNonEmptyString);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Logs de Actividad</h2>
          <p className="text-muted-foreground">
            Historial completo de actividades del sistema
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
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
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
              <Label htmlFor="operation-filter">Operación</Label>
              <Select
                value={filters.operation ?? SELECT_ALL_VALUE}
                onValueChange={(value) =>
                  handleFilterChange('operation', value === SELECT_ALL_VALUE ? undefined : value)
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Todas las operaciones" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SELECT_ALL_VALUE}>Todas las operaciones</SelectItem>
                  {uniqueOperations.map((operation) => (
                    <SelectItem key={operation} value={operation}>
                      {operation}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="status-filter">Estado</Label>
              <Select
                value={filters.status ?? SELECT_ALL_VALUE}
                onValueChange={(value) =>
                  handleFilterChange('status', value === SELECT_ALL_VALUE ? undefined : value)
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Todos los estados" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SELECT_ALL_VALUE}>Todos los estados</SelectItem>
                  {uniqueStatuses.map((status) => (
                    <SelectItem key={status} value={status}>
                      {status}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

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
          </div>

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

      {/* Activity Logs Table */}
      <Card>
        <CardHeader>
          <CardTitle>Registros de Actividad ({activityLogs.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <LoadingSpinner className="mr-2" />
              Cargando logs de actividad...
            </div>
          ) : activityLogs.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              No se encontraron registros de actividad con los filtros seleccionados
            </div>
          ) : (
            <ScrollArea className="h-[600px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Fecha y Hora</TableHead>
                    <TableHead>Usuario</TableHead>
                    <TableHead>Operación</TableHead>
                    <TableHead>Descripción</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead>Documento</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {activityLogs.map((log) => (
                    <TableRow key={log.name}>
                      <TableCell className="font-mono text-sm">
                        {formatDateTime(log.creation)}
                      </TableCell>
                      <TableCell>
                        {getUserDisplayName(log.user)}
                      </TableCell>
                      <TableCell>
                        {getOperationBadge(log.operation)}
                      </TableCell>
                      <TableCell className="max-w-xs truncate">
                        {log.subject}
                      </TableCell>
                      <TableCell>
                        {getStatusBadge(log.status)}
                      </TableCell>
                      <TableCell>
                        {log.reference_doctype && (
                          <div className="space-y-1">
                            <Badge variant="outline" className="text-xs">
                              {log.reference_doctype}
                            </Badge>
                            {log.reference_name && (
                              <div className="text-xs text-muted-foreground">
                                {log.reference_name}
                              </div>
                            )}
                          </div>
                        )}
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

export type { ActivityLog as ActivityLogType };
