import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Bell, Mail, Settings, Send, Users, AlertTriangle } from 'lucide-react';

// Interfaces basadas en el MD - Solo lo que está explícitamente definido
interface Role {
  name: string;
  disabled: boolean;
  desk_access: boolean;
  is_custom: boolean;
  restrict_to_domain?: string;
  search_bar: boolean;
  notifications: boolean;  // ÚNICO CAMPO DEFINIDO EN EL MD (línea 696)
  list_sidebar: boolean;
  bulk_actions: boolean;
  view_switcher: boolean;
  form_sidebar: boolean;
  two_factor_auth: boolean;
  permissions: any[];
  blocked_modules: any[];
}

// Interfaces mínimas para soportar acciones definidas en el MD
interface NotificationAction {
  type: 'send_welcome_email' | 'notify_affected_users';
  target?: string; // email del usuario afectado
  status: 'pending' | 'sent' | 'failed';
  timestamp: string;
}

interface NotificationCenterProps {
  roles?: Role[];
  notificationActions?: NotificationAction[];
}

const NotificationCenter: React.FC<NotificationCenterProps> = ({ 
  roles = [], 
  notificationActions = [] 
}) => {
  const [selectedRole, setSelectedRole] = useState<string>('');
  
  // Filtrar roles que tienen notificaciones habilitadas
  const rolesWithNotifications = roles.filter(role => role.notifications);
  
  // Acciones recientes de notificación (basadas en MD)
  const recentActions = notificationActions.slice(0, 5);
  
  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Configuración de Notificaciones</h1>
          <p className="text-muted-foreground">
            Administrar la configuración de notificaciones por rol según lo definido en el sistema
          </p>
        </div>
        <Button variant="outline">
          <Settings className="w-4 h-4 mr-2" />
          Configuración Global
        </Button>
      </div>

      {/* Roles con Notificaciones - Basado en MD línea 696 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Bell className="w-5 h-5 mr-2" />
            Roles con Notificaciones Habilitadas
          </CardTitle>
          <CardDescription>
            Roles que tienen permiso para recibir notificaciones del sistema
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {roles.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No hay roles configurados
              </div>
            ) : (
              roles.map((role) => (
                <div key={role.name} className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center">
                      <Mail className="w-4 h-4 text-primary" />
                    </div>
                    <div>
                      <h3 className="font-semibold">{role.name}</h3>
                      <p className="text-sm text-muted-foreground">
                        {role.disabled ? 'Rol deshabilitado' : 'Rol activo'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Badge variant={role.notifications ? 'default' : 'secondary'}>
                      {role.notifications ? 'Notificaciones Habilitadas' : 'Notificaciones Deshabilitadas'}
                    </Badge>
                    <Switch 
                      checked={role.notifications}
                      disabled={role.disabled}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
          
          {rolesWithNotifications.length > 0 && (
            <div className="mt-6 p-4 bg-muted/50 rounded-lg">
              <h4 className="font-semibold mb-2">Resumen</h4>
              <div className="text-sm text-muted-foreground">
                {rolesWithNotifications.length} de {roles.length} roles tienen notificaciones habilitadas
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Acciones de Notificación - Basado en MD líneas 927, 935 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <Send className="w-5 h-5 mr-2" />
            Acciones de Notificación Recientes
          </CardTitle>
          <CardDescription>
            Actividad del sistema de notificaciones (send_welcome_email, notify_affected_users)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {recentActions.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No hay acciones de notificación recientes
              </div>
            ) : (
              recentActions.map((action, index) => (
                <div key={index} className="flex items-center justify-between p-3 border rounded-lg">
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-blue-50 rounded-full flex items-center justify-center">
                      {action.type === 'send_welcome_email' ? (
                        <Mail className="w-4 h-4 text-blue-600" />
                      ) : (
                        <Users className="w-4 h-4 text-orange-600" />
                      )}
                    </div>
                    <div>
                      <h4 className="font-medium">
                        {action.type === 'send_welcome_email' ? 'Email de Bienvenida Enviado' : 'Usuarios Afectados Notificados'}
                      </h4>
                      <p className="text-sm text-muted-foreground">
                        {action.target && `Para: ${action.target}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-2">
                    <Badge variant={
                      action.status === 'sent' ? 'default' : 
                      action.status === 'failed' ? 'destructive' : 'secondary'
                    }>
                      {action.status === 'sent' ? 'Enviado' : 
                       action.status === 'failed' ? 'Falló' : 'Pendiente'}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {new Date(action.timestamp).toLocaleString()}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      {/* Configuración de Acciones Automáticas - Basado en MD ReactiveAgentConfig */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center">
            <AlertTriangle className="w-5 h-5 mr-2" />
            Configuración de Acciones Automáticas
          </CardTitle>
          <CardDescription>
            Eventos del sistema que activan notificaciones automáticas
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="p-4 border rounded-lg">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-medium">Usuario Creado</h4>
                  <p className="text-sm text-muted-foreground">
                    user_created → send_welcome_email
                  </p>
                </div>
                <Badge variant="outline">3s delay</Badge>
              </div>
            </div>
            
            <div className="p-4 border rounded-lg">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-medium">Permisos Actualizados</h4>
                  <p className="text-sm text-muted-foreground">
                    permission_updated → notify_affected_users
                  </p>
                </div>
                <Badge variant="outline">0s delay</Badge>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default NotificationCenter;
