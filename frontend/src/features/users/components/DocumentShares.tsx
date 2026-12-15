import React, { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { toast } from 'sonner';
import { fetchClient } from '@/lib/api/fetch-client';

interface DocumentShare {
  name: string;
  shared_by: string;
  shared_with: string;
  document_name: string;
  document_type: string;
  permission: string;
  shared_on: string;
  expires_on?: string;
  status: string;
}

interface DocumentSharesProps {
  className?: string;
}

export const DocumentShares: React.FC<DocumentSharesProps> = ({ className = '' }) => {
  const [shares, setShares] = useState<DocumentShare[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadDocumentShares();
  }, []);

  const loadDocumentShares = async () => {
    try {
      setLoading(true);
      setError(null);

      const res = await fetchClient<DocumentShare[]>('/api/v1/audit/shares');
      
      if (res.data && Array.isArray(res.data)) {
        setShares(res.data);
      } else {
        setShares([]);
      }
    } catch (err) {
      console.error('Error loading document shares:', err);
      setError('Failed to load document shares');
      toast.error('Error al cargar documentos compartidos');
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status?: string) => {
    if (!status) return 'bg-gray-100 text-gray-800';
    switch (status.toLowerCase()) {
      case 'active':
        return 'bg-green-100 text-green-800';
      case 'expired':
        return 'bg-red-100 text-red-800';
      case 'revoked':
        return 'bg-yellow-100 text-yellow-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getPermissionColor = (permission?: string) => {
    if (!permission) return 'bg-gray-100 text-gray-800';
    switch (permission.toLowerCase()) {
      case 'read':
        return 'bg-blue-100 text-blue-800';
      case 'write':
        return 'bg-orange-100 text-orange-800';
      case 'admin':
        return 'bg-purple-100 text-purple-800';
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
      <Card className={`document-shares ${className}`}>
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
      <Card className={`document-shares ${className}`}>
        <CardContent className="p-6">
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={`document-shares ${className}`}>
      <CardHeader>
        <div className="flex justify-between items-center">
          <CardTitle>Documentos Compartidos</CardTitle>
          <Button variant="outline" size="sm" onClick={loadDocumentShares}>
            Actualizar
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {shares.length === 0 ? (
          <Alert>
            <AlertDescription>
              No hay documentos compartidos registrados. Los documentos compartidos aparecerán aquí cuando los usuarios compartan archivos con otros usuarios.
            </AlertDescription>
          </Alert>
        ) : (
          <div className="space-y-4">
            <div className="text-sm text-muted-foreground">
              Mostrando {shares.length} documentos compartidos
            </div>
            
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {shares.map((share) => (
                <div key={share.name} className="border rounded-lg p-4 space-y-2">
                  <div className="flex justify-between items-start">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge variant="outline">{share.shared_by}</Badge>
                        <span className="text-sm text-muted-foreground">compartió con</span>
                        <Badge variant="outline">{share.shared_with}</Badge>
                        <Badge className={getStatusColor(share.status)}>
                          {share.status}
                        </Badge>
                        <Badge className={getPermissionColor(share.permission)}>
                          {share.permission}
                        </Badge>
                      </div>
                      <div className="font-medium">{share.document_name}</div>
                      <div className="text-sm text-muted-foreground">
                        Tipo: {share.document_type}
                      </div>
                    </div>
                    <div className="text-xs text-muted-foreground space-y-1">
                      <div>Compartido: {formatDate(share.shared_on)}</div>
                      {share.expires_on && (
                        <div>Expira: {formatDate(share.expires_on)}</div>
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

export default DocumentShares;
