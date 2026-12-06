'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import { fetchClient } from '@/lib/api/fetch-client';
import { sessionManager } from '@/lib/auth/session-manager';

interface UserProfile {
  email: string;
  fullName: string;
  erpnextSid: string;
  image?: string;
  lastLogin?: string;
}

export default function UserProfilePage() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadUserProfile();
  }, []);

  const loadUserProfile = async () => {
    try {
      setLoading(true);
      setError(null);

      const res = await fetchClient<UserProfile>('/auth/me');

      if (res.success && res.data) {
        setUser(res.data);
      } else {
        setUser(null);
      }
    } catch (err) {
      console.error('Error loading user profile:', err);
      setError('Failed to load user profile');
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetchClient('/auth/logout', { method: 'POST' });
    } catch (err) {
      console.error('Error during logout:', err);
    } finally {
      await sessionManager.handleSessionExpired();
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto py-6">
        <Card>
          <CardHeader>
            <CardTitle>Perfil de Usuario</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-center py-8">
              <p>Cargando información del perfil...</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error || !user) {
    return (
      <div className="container mx-auto py-6">
        <Card>
          <CardHeader>
            <CardTitle>Perfil de Usuario</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-center py-8">
              <p className="text-red-500 mb-4">
                {error || 'No se pudo cargar la información del usuario'}
              </p>
              <Button onClick={loadUserProfile} variant="outline">
                Reintentar
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto py-6 space-y-6">
      {/* Información Principal */}
      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <CardTitle>Perfil de Usuario</CardTitle>
            <Button variant="outline" onClick={loadUserProfile}>
              Actualizar
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Avatar y Nombre */}
          <div className="flex items-center space-x-4">
            <Avatar className="h-20 w-20">
              <AvatarImage src={user.image} alt={user.fullName} />
              <AvatarFallback className="text-lg">
                {user.fullName.split(' ').map(n => n[0]).join('').toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div>
              <h2 className="text-2xl font-bold">{user.fullName}</h2>
              <p className="text-muted-foreground">{user.email}</p>
              <Badge variant="secondary" className="mt-1">
                Activo
              </Badge>
            </div>
          </div>

          <Separator />

          {/* Información Detallada */}
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <h3 className="text-lg font-semibold mb-3">Información de Cuenta</h3>
              <div className="space-y-3">
                <div>
                  <span className="text-sm font-medium text-muted-foreground">Email</span>
                  <p className="font-mono">{user.email}</p>
                </div>
                <div>
                  <span className="text-sm font-medium text-muted-foreground">Nombre Completo</span>
                  <p>{user.fullName}</p>
                </div>
                <div>
                  <span className="text-sm font-medium text-muted-foreground">ID de Sesión</span>
                  <p className="font-mono text-sm">{user.erpnextSid}</p>
                </div>
                {user.lastLogin && (
                  <div>
                    <span className="text-sm font-medium text-muted-foreground">Último Acceso</span>
                    <p>{new Date(user.lastLogin).toLocaleString('es-ES')}</p>
                  </div>
                )}
              </div>
            </div>

            <div>
              <h3 className="text-lg font-semibold mb-3">Estado del Sistema</h3>
              <div className="space-y-3">
                <div>
                  <span className="text-sm font-medium text-muted-foreground">Estado</span>
                  <div className="flex items-center space-x-2 mt-1">
                    <div className="w-2 h-2 bg-green-500 rounded-full"></div>
                    <span>Conectado</span>
                  </div>
                </div>
                <div>
                  <span className="text-sm font-medium text-muted-foreground">Sistema</span>
                  <p>ERP Frutos Secos</p>
                </div>
                <div>
                  <span className="text-sm font-medium text-muted-foreground">Versión</span>
                  <p>v2.0.0</p>
                </div>
                <div>
                  <span className="text-sm font-medium text-muted-foreground">Rol Principal</span>
                  <p>Administrator</p>
                </div>
              </div>
            </div>
          </div>

          <Separator />

          {/* Acciones */}
          <div className="flex justify-between items-center">
            <div className="text-sm text-muted-foreground">
              Última actualización: {new Date().toLocaleString('es-ES')}
            </div>
            <Button onClick={handleLogout} variant="destructive">
              Cerrar Sesión
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Información Adicional */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Permisos</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span>Administración</span>
                <Badge>Completo</Badge>
              </div>
              <div className="flex justify-between">
                <span>Usuarios</span>
                <Badge>Completo</Badge>
              </div>
              <div className="flex justify-between">
                <span>Reportes</span>
                <Badge>Completo</Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Actividad</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span>Logins hoy</span>
                <span className="text-sm font-medium">3</span>
              </div>
              <div className="flex justify-between">
                <span>Operaciones</span>
                <span className="text-sm font-medium">47</span>
              </div>
              <div className="flex justify-between">
                <span>Tiempo activo</span>
                <span className="text-sm font-medium">2h 15m</span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Seguridad</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span>2FA</span>
                <Badge variant="outline">Desactivado</Badge>
              </div>
              <div className="flex justify-between">
                <span>Sesiones activas</span>
                <span className="text-sm font-medium">1</span>
              </div>
              <div className="flex justify-between">
                <span>Último cambio</span>
                <span className="text-sm font-medium">Nunca</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
