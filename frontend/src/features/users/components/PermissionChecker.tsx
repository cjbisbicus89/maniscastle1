import React, { useState, useEffect, useCallback } from 'react';
import { 
  User, 
  Role,
  DocPerm 
} from '@/types/user.types';
import { userManagementApi } from '@/services/api/user-management.api';
import { permissionManagementApi } from '@/services/api/permission-management.api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { 
  CheckCircle, 
  XCircle, 
  AlertTriangle, 
  Search,
  Shield,
  Users,
  FileText,
  Lock,
  Unlock,
  RefreshCw,
  Eye,
  Info
} from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * PermissionChecker Component - Sprint 2 T2.10
 * Frontend Specialist Implementation
 * 
 * Componente para verificar permisos en tiempo real
 * Indicadores visuales de acceso
 * Validación de reglas
 */

interface PermissionCheckerProps {
  className?: string;
}

interface PermissionCheck {
  user: string;
  doctype: string;
  permission: string;
  documentId?: string;
  result: boolean;
  reason?: string;
  checkedAt: string;
  source: 'user_permission' | 'role_permission' | 'standard_permission';
}

interface PermissionRule {
  name: string;
  description: string;
  severity: 'error' | 'warning' | 'info';
  icon: React.ReactNode;
}

const PermissionChecker: React.FC<PermissionCheckerProps> = ({ className }) => {
  const [userEmail, setUserEmail] = useState('');
  const [doctype, setDoctype] = useState('');
  const [permission, setPermission] = useState('read');
  const [documentId, setDocumentId] = useState('');
  const [checking, setChecking] = useState(false);
  const [lastCheck, setLastCheck] = useState<PermissionCheck | null>(null);
  const [userDetails, setUserDetails] = useState<User | null>(null);
  const [userRoles, setUserRoles] = useState<Role[]>([]);
  const [doctypePermissions, setDoctypePermissions] = useState<DocPerm[]>([]);
  const [violations, setViolations] = useState<PermissionRule[]>([]);

  const permissions = [
    { value: 'read', label: 'Leer', icon: <Eye className="h-4 w-4" /> },
    { value: 'write', label: 'Escribir', icon: <FileText className="h-4 w-4" /> },
    { value: 'create', label: 'Crear', icon: <FileText className="h-4 w-4" /> },
    { value: 'delete', label: 'Eliminar', icon: <XCircle className="h-4 w-4" /> },
    { value: 'submit', label: 'Enviar', icon: <CheckCircle className="h-4 w-4" /> },
    { value: 'cancel', label: 'Cancelar', icon: <XCircle className="h-4 w-4" /> },
    { value: 'print', label: 'Imprimir', icon: <FileText className="h-4 w-4" /> },
    { value: 'email', label: 'Email', icon: <FileText className="h-4 w-4" /> },
    { value: 'report', label: 'Reporte', icon: <FileText className="h-4 w-4" /> },
    { value: 'import', label: 'Importar', icon: <FileText className="h-4 w-4" /> },
    { value: 'export', label: 'Exportar', icon: <FileText className="h-4 w-4" /> },
    { value: 'share', label: 'Compartir', icon: <Users className="h-4 w-4" /> }
  ];

  const commonDoctypes = [
    'User', 'Role', 'Item', 'Sales Order', 'Purchase Order', 
    'Customer', 'Supplier', 'Invoice', 'Payment Entry', 'Journal Entry'
  ];

  // Cargar detalles del usuario cuando cambia el email
  useEffect(() => {
    if (userEmail && userEmail.includes('@')) {
      loadUserDetails();
    } else {
      setUserDetails(null);
      setUserRoles([]);
    }
  }, [userEmail]);

  // Cargar permisos del doctype cuando cambia
  useEffect(() => {
    if (doctype) {
      loadDoctypePermissions();
    } else {
      setDoctypePermissions([]);
    }
  }, [doctype]);

  const loadUserDetails = async () => {
    try {
      const userResponse = await userManagementApi.getUser(userEmail);
      setUserDetails(userResponse.data);
      
      // Cargar roles del usuario
      const rolesResponse = await userManagementApi.getUserRoles(userEmail);
      setUserRoles(rolesResponse.data);
    } catch (error) {
      console.error('Error loading user details:', error);
      setUserDetails(null);
      setUserRoles([]);
    }
  };

  const loadDoctypePermissions = async () => {
    try {
      // Simular carga de permisos del doctype
      // En producción esto llamaría a un endpoint real
      const mockPermissions: DocPerm[] = [
        {
          parent: doctype,
          role: 'System Manager',
          permlevel: 0,
          read: true,
          write: true,
          create: true,
          delete: true,
          submit: true,
          cancel: true,
          print: true,
          email: true,
          report: true,
          import: true,
          export: true,
          share: true,
          set_user_permissions: true,
          amend: true,
          if_owner: false
        },
        {
          parent: doctype,
          role: 'Sales Manager',
          permlevel: 0,
          read: true,
          write: true,
          create: true,
          delete: false,
          submit: true,
          cancel: true,
          print: true,
          email: true,
          report: true,
          import: false,
          export: true,
          share: false,
          set_user_permissions: false,
          amend: true,
          if_owner: false
        }
      ];
      setDoctypePermissions(mockPermissions);
    } catch (error) {
      console.error('Error loading doctype permissions:', error);
      setDoctypePermissions([]);
    }
  };

  const checkPermission = useCallback(async () => {
    if (!userEmail || !doctype || !permission) {
      return;
    }

    setChecking(true);
    setViolations([]);

    try {
      // Simular validación de permisos
      // En producción esto llamaría al endpoint real
      const hasUserPermission = await userManagementApi.checkUserPermission(userEmail, doctype, permission, documentId);
      
      const check: PermissionCheck = {
        user: userEmail,
        doctype,
        permission,
        documentId: documentId || undefined,
        result: hasUserPermission,
        checkedAt: new Date().toISOString(),
        source: 'user_permission'
      };

      // Validar reglas de negocio
      const rulesViolated = validatePermissionRules(check);
      setViolations(rulesViolated);

      setLastCheck(check);
    } catch (error) {
      console.error('Error checking permission:', error);
      setLastCheck({
        user: userEmail,
        doctype,
        permission,
        documentId: documentId || undefined,
        result: false,
        reason: 'Error al verificar permiso',
        checkedAt: new Date().toISOString(),
        source: 'user_permission'
      });
    } finally {
      setChecking(false);
    }
  }, [userEmail, doctype, permission, documentId]);

  const validatePermissionRules = (check: PermissionCheck): PermissionRule[] => {
    const rules: PermissionRule[] = [];

    // Regla 1: Usuario debe existir y estar activo
    if (!userDetails) {
      rules.push({
        name: 'VR-USER-001',
        description: 'Usuario no encontrado o inactivo',
        severity: 'error',
        icon: <XCircle className="h-4 w-4 text-red-600" />
      });
    } else if (!userDetails.enabled) {
      rules.push({
        name: 'VR-USER-002',
        description: 'Usuario está deshabilitado',
        severity: 'error',
        icon: <Lock className="h-4 w-4 text-red-600" />
      });
    }

    // Regla 2: Usuario debe tener roles asignados
    if (userRoles.length === 0) {
      rules.push({
        name: 'VR-ROLE-001',
        description: 'Usuario no tiene roles asignados',
        severity: 'error',
        icon: <AlertTriangle className="h-4 w-4 text-yellow-600" />
      });
    }

    // Regla 3: Validar permisos específicos del doctype
    const hasPermissionInRoles = userRoles.some(role => 
      doctypePermissions.some(perm => 
        perm.role === role.name && perm[permission as keyof DocPerm] === true
      )
    );

    if (!hasPermissionInRoles && check.result) {
      rules.push({
        name: 'VR-PERM-001',
        description: 'Permiso concedido pero no encontrado en roles de usuario',
        severity: 'warning',
        icon: <AlertTriangle className="h-4 w-4 text-yellow-600" />
      });
    }

    // Regla 4: Validar acceso a documentos específicos
    if (documentId && permission === 'delete') {
      rules.push({
        name: 'VR-DOC-001',
        description: 'Eliminación de documento específico requiere validación adicional',
        severity: 'info',
        icon: <Info className="h-4 w-4 text-blue-600" />
      });
    }

    return rules;
  };

  const getPermissionIcon = (result: boolean) => {
    return result 
      ? <CheckCircle className="h-5 w-5 text-green-600" />
      : <XCircle className="h-5 w-5 text-red-600" />;
  };

  const getPermissionColor = (result: boolean) => {
    return result 
      ? 'border-green-200 bg-green-50' 
      : 'border-red-200 bg-red-50';
  };

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'error': return 'border-red-200 bg-red-50';
      case 'warning': return 'border-yellow-200 bg-yellow-50';
      case 'info': return 'border-blue-200 bg-blue-50';
      default: return 'border-gray-200 bg-gray-50';
    }
  };

  return (
    <div className={cn("w-full space-y-6", className)}>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Verificador de Permisos en Tiempo Real
          </CardTitle>
          <CardDescription>
            Verifica si un usuario tiene permisos específicos sobre un doctype
          </CardDescription>
        </CardHeader>
        
        <CardContent className="space-y-4">
          {/* Formulario de verificación */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="text-sm font-medium mb-1 block">Email Usuario</label>
              <Input
                type="email"
                placeholder="usuario@ejemplo.com"
                value={userEmail}
                onChange={(e) => setUserEmail(e.target.value)}
                className="w-full"
              />
            </div>
            
            <div>
              <label className="text-sm font-medium mb-1 block">DocType</label>
              <Input
                placeholder="User, Item, Sales Order..."
                list="doctypes"
                value={doctype}
                onChange={(e) => setDoctype(e.target.value)}
                className="w-full"
              />
              <datalist id="doctypes">
                {commonDoctypes.map(dt => (
                  <option key={dt} value={dt} />
                ))}
              </datalist>
            </div>
            
            <div>
              <label className="text-sm font-medium mb-1 block">Permiso</label>
              <select
                value={permission}
                onChange={(e) => setPermission(e.target.value)}
                className="w-full p-2 border rounded"
              >
                {permissions.map(perm => (
                  <option key={perm.value} value={perm.value}>
                    {perm.label}
                  </option>
                ))}
              </select>
            </div>
            
            <div>
              <label className="text-sm font-medium mb-1 block">ID Documento (Opcional)</label>
              <Input
                placeholder="DOC-00123"
                value={documentId}
                onChange={(e) => setDocumentId(e.target.value)}
                className="w-full"
              />
            </div>
          </div>
          
          <Button 
            onClick={checkPermission}
            disabled={!userEmail || !doctype || !permission || checking}
            className="w-full"
          >
            {checking ? (
              <>
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                Verificando...
              </>
            ) : (
              <>
                <Search className="h-4 w-4 mr-2" />
                Verificar Permiso
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* Resultado de la verificación */}
      {lastCheck && (
        <Card className={getPermissionColor(lastCheck.result)}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {getPermissionIcon(lastCheck.result)}
              Resultado de la Verificación
            </CardTitle>
          </CardHeader>
          
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <span className="text-sm font-medium">Usuario:</span>
                <p className="text-sm">{lastCheck.user}</p>
              </div>
              <div>
                <span className="text-sm font-medium">DocType:</span>
                <p className="text-sm">{lastCheck.doctype}</p>
              </div>
              <div>
                <span className="text-sm font-medium">Permiso:</span>
                <p className="text-sm capitalize">{lastCheck.permission}</p>
              </div>
              <div>
                <span className="text-sm font-medium">Resultado:</span>
                <Badge variant={lastCheck.result ? "default" : "destructive"}>
                  {lastCheck.result ? 'PERMITIDO' : 'DENEGADO'}
                </Badge>
              </div>
            </div>
            
            {lastCheck.documentId && (
              <div>
                <span className="text-sm font-medium">Documento:</span>
                <p className="text-sm">{lastCheck.documentId}</p>
              </div>
            )}
            
            <div>
              <span className="text-sm font-medium">Fuente:</span>
              <p className="text-sm">{lastCheck.source}</p>
            </div>
            
            <div>
              <span className="text-sm font-medium">Verificado:</span>
              <p className="text-sm">{new Date(lastCheck.checkedAt).toLocaleString()}</p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Información del usuario */}
      {userDetails && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Información del Usuario
            </CardTitle>
          </CardHeader>
          
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <span className="text-sm font-medium">Nombre:</span>
                <p className="text-sm">{userDetails.full_name || 'N/A'}</p>
              </div>
              <div>
                <span className="text-sm font-medium">Estado:</span>
                <Badge variant={userDetails.enabled ? "default" : "destructive"}>
                  {userDetails.enabled ? 'Activo' : 'Inactivo'}
                </Badge>
              </div>
              <div>
                <span className="text-sm font-medium">Tipo:</span>
                <p className="text-sm">{userDetails.user_type}</p>
              </div>
              <div>
                <span className="text-sm font-medium">Roles ({userRoles.length}):</span>
                <div className="flex flex-wrap gap-1 mt-1">
                  {userRoles.map(role => (
                    <Badge key={role.name} variant="outline" className="text-xs">
                      {role.name}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Reglas violadas */}
      {violations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-yellow-600" />
              Validaciones de Reglas
            </CardTitle>
          </CardHeader>
          
          <CardContent className="space-y-3">
            {violations.map((violation, index) => (
              <Alert key={index} className={getSeverityColor(violation.severity)}>
                <div className="flex items-start gap-2">
                  {violation.icon}
                  <div className="flex-1">
                    <div className="font-medium text-sm">{violation.name}</div>
                    <AlertDescription className="text-sm">
                      {violation.description}
                    </AlertDescription>
                  </div>
                </div>
              </Alert>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Permisos del Doctype */}
      {doctypePermissions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Shield className="h-5 w-5" />
              Permisos del DocType: {doctype}
            </CardTitle>
          </CardHeader>
          
          <CardContent>
            <div className="space-y-3">
              {doctypePermissions.map((perm, index) => (
                <div key={index} className="p-3 border rounded">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-medium">{perm.role}</span>
                    <Badge variant="outline">Nivel {perm.permlevel}</Badge>
                  </div>
                  
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                    {Object.entries(perm).map(([key, value]) => {
                      if (typeof value === 'boolean' && key !== 'if_owner') {
                        return (
                          <div key={key} className="flex items-center gap-1">
                            {value ? (
                              <CheckCircle className="h-3 w-3 text-green-600" />
                            ) : (
                              <XCircle className="h-3 w-3 text-red-600" />
                            )}
                            <span className="capitalize">{key}</span>
                          </div>
                        );
                      }
                      return null;
                    })}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default PermissionChecker;
