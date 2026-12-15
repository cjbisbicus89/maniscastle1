import React, { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { toast } from 'sonner';
import { fetchClient } from '@/lib/api/fetch-client';

interface AccessLog {
  name: string;
  user: string;
  ip_address: string;
  user_agent: string;
  login_time: string;
  logout_time?: string;
  status: string;
}

interface AccessLogsProps {
  className?: string;
}

export const AccessLogs: React.FC<AccessLogsProps> = ({ className = '' }) => {
  const [logs, setLogs] = useState<AccessLog[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadAccessLogs();
  }, []);

  const loadAccessLogs = async () => {
    try {
      setLoading(true);
      setError(null);

      const res = await fetchClient<AccessLog[]>('/api/v1/audit/access');
      
      if (res.data && Array.isArray(res.data)) {
        setLogs(res.data);
      } else {
        setLogs([]);
      }
    } catch (err) {
      console.error('Error loading access logs:', err);
      setError('Failed to load access logs');
      toast.error('Error al cargar logs de acceso');
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status?: string) => {
    if (!status) return 'bg-gray-100 text-gray-800';
    switch (status.toLowerCase()) {
      case 'success':
        return 'bg-green-100 text-green-800';
      case 'failed':
        return 'bg-red-100 text-red-800';
      case 'timeout':
        return 'bg-yellow-100 text-yellow-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'N/A';
    try {
      return new Date(dateString).toLocaleString('es-ES', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
    } catch (e) {
      return dateString;
    }
  };

  if (loading) {
    return (
      <Card className={`access-logs ${className}`}>
        <CardContent className="p-6">
          <div className="flex justify-center py-8">
            <LoadingSpinner size="sm" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className={`access-logs ${className}`}>
        <CardContent className="p-6">
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={`access-logs ${className}`}>
      <CardHeader>
        <div className="flex justify-between items-center">
          <CardTitle>Logs de Acceso</CardTitle>
          <Button variant="outline" size="sm" onClick={loadAccessLogs}>
            Actualizar
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {logs.length === 0 ? (
          <Alert>
            <AlertDescription>
              No hay registros de acceso disponibles. Los logs de acceso se registrarán cuando los usuarios inicien sesión en el sistema.
            </AlertDescription>
          </Alert>
        ) : (
          <div className="space-y-4">
            <div className="text-sm text-muted-foreground">
              Mostrando {logs.length} registros de acceso
            </div>
            
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {logs.map((log) => (
                <div key={log.name} className="border rounded-lg p-4 space-y-2">
                  <div className="flex justify-between items-start">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{log.user}</Badge>
                        <Badge className={getStatusColor(log.status)}>
                          {log.status}
                        </Badge>
                      </div>
                      <div className="text-sm">
                        <div className="font-medium">IP: {log.ip_address}</div>
                        <div className="text-muted-foreground text-xs">
                          {log.user_agent ? log.user_agent.substring(0, 100) + '...' : 'N/A'}
                        </div>
                      </div>
                    </div>
                    <div className="text-xs text-muted-foreground space-y-1">
                      <div>Login: {formatDate(log.login_time)}</div>
                      {log.logout_time && (
                        <div>Logout: {formatDate(log.logout_time)}</div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default AccessLogs;
