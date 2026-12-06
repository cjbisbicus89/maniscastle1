import React, { useState, useEffect } from 'react';
import { 
  User, 
  Role,
  ApiResponse,
  CreateUserDto,
  UpdateUserDto
} from '@/types/user.types';
import { userManagementApi } from '@/services/api/user-management.api';
import { roleManagementApi } from '@/services/api/role-management.api';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { LoadingSpinner, Alert, AlertDescription } from '@/components/ui';
import { UserCircle, Shield, Key, Settings, Globe, Clock, Phone, MapPin, Mail, User as UserIcon } from 'lucide-react';
import { Separator } from '@/components/ui/separator';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';

/**
 * UserForm Component - Sprint 1 T1.10
 * Frontend Specialist Implementation
 * 
 * Formulario completo de usuario con todas las secciones
 * Validaciones Zod integradas
 * UI accesible y responsiva
 */
interface UserFormProps {
  user?: User | null;
  onSubmit: (user: User) => void;
  onCancel: () => void;
  loading?: boolean;
  mode: 'create' | 'edit';
}

// Schema de validación para el formulario
const userFormSchema = z.object({
  email: z.string().email('Invalid email address'),
  first_name: z.string().min(1, 'First name is required').max(50, 'First name too long'),
  last_name: z.string().max(50, 'Last name too long').optional().or(z.literal('')),
  username: z.string().min(3, 'Username must be at least 3 characters').max(50, 'Username too long').optional().or(z.literal('')),
  user_type: z.enum(['System User', 'Website User', 'System Manager']),
  enabled: z.boolean(),
  role_profile_name: z.string().optional().or(z.literal('')),
  module_profile: z.string().optional().or(z.literal('')),
  user_image: z.string().url('Invalid image URL').optional().or(z.literal('')),
  language: z.string().optional().or(z.literal('')),
  time_zone: z.string().optional().or(z.literal('')),
  phone: z.string().regex(/^[+]?[\d\s\-\(\)]*$/, 'Invalid phone number').optional().or(z.literal('')),
  mobile_no: z.string().regex(/^[+]?[\d\s\-\(\)]*$/, 'Invalid mobile number').optional().or(z.literal('')),
  gender: z.enum(['Male', 'Female', 'Other']).optional().or(z.literal('')),
  birth_date: z.string().regex(/^(\d{4}-\d{2}-\d{2})?$/, 'Invalid date format (YYYY-MM-DD)').optional().or(z.literal('')),
  bio: z.string().max(500, 'Bio too long').optional().or(z.literal('')),
  location: z.string().max(200, 'Location too long').optional().or(z.literal('')),
  simultaneous_sessions: z.number().int().min(1).max(10).optional().default(1),
  restrict_ip: z.string().optional().or(z.literal('')),
  login_after: z.string().regex(/^([01]?[0-9]|2[0-3]):[0-5][0-9]|$/, 'Invalid time format (HH:MM)').optional().or(z.literal('')),
  login_before: z.string().regex(/^([01]?[0-9]|2[0-3]):[0-5][0-9]|$/, 'Invalid time format (HH:MM)').optional().or(z.literal('')),
  bypass_restrict_ip_check_if_2fa: z.boolean().optional(),
  two_factor_auth: z.boolean(),
  roles: z.array(z.string()).optional(),
  block_modules: z.array(z.string()).optional()
});

type UserFormData = {
  email: string;
  first_name: string;
  last_name?: string | "";
  username?: string | "";
  user_type: 'System User' | 'Website User' | 'System Manager';
  enabled: boolean;
  role_profile_name?: string | "";
  module_profile?: string | "";
  user_image?: string | "";
  language?: string | "";
  time_zone?: string | "";
  phone?: string | "";
  mobile_no?: string | "";
  gender?: 'Male' | 'Female' | 'Other' | "";
  birth_date?: string | "";
  bio?: string | "";
  location?: string | "";
  simultaneous_sessions?: number;
  restrict_ip?: string | "";
  login_after?: string | "";
  login_before?: string | "";
  bypass_restrict_ip_check_if_2fa?: boolean;
  two_factor_auth: boolean;
  roles?: string[];
  block_modules?: string[];
};

export const UserForm: React.FC<UserFormProps> = ({
  user,
  onSubmit,
  onCancel,
  loading = false,
  mode
}) => {
  // Estado del componente
  const [availableRoles, setAvailableRoles] = useState<Role[]>([]);
  const [availableModules, setAvailableModules] = useState<string[]>([]);
  const [roleProfiles, setRoleProfiles] = useState<string[]>([]);
  const [moduleProfiles, setModuleProfiles] = useState<string[]>([]);
  const [loadingRoles, setLoadingRoles] = useState<boolean>(false);
  const [loadingModules, setLoadingModules] = useState<boolean>(false);
  const [loadingProfiles, setLoadingProfiles] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Configuración del formulario
  const form = useForm<UserFormData>({
    resolver: zodResolver(userFormSchema),
    defaultValues: {
      email: user?.email || '',
      first_name: user?.first_name || '',
      last_name: user?.last_name || '',
      username: user?.username || '',
      user_type: user?.user_type || 'System User',
      enabled: user?.enabled ?? true,
      role_profile_name: user?.role_profile_name || 'none_profile',
      module_profile: user?.module_profile || 'none_profile',
      user_image: user?.user_image || '',
      language: user?.language || 'en',
      time_zone: user?.time_zone || 'UTC',
      phone: user?.phone || '',
      mobile_no: user?.mobile_no || '',
      gender: user?.gender || undefined,
      birth_date: user?.birth_date || '',
      bio: user?.bio || '',
      location: user?.location || '',
      simultaneous_sessions: user?.simultaneous_sessions || 1,
      restrict_ip: user?.restrict_ip || '',
      login_after: user?.login_after || '',
      login_before: user?.login_before || '',
      bypass_restrict_ip_check_if_2fa: user?.bypass_restrict_ip_check_if_2fa || false,
      two_factor_auth: user?.two_factor_auth || false,
      roles: user?.roles.map(r => r.role) || [],
      block_modules: user?.block_modules.map(bm => bm.module) || []
    }
  });

  const { control, handleSubmit: hookFormSubmit } = form;

  // Cargar roles disponibles
  useEffect(() => {
    loadAvailableRoles();
    loadAvailableModules();
    loadProfiles();
  }, []);

  /**
   * Cargar roles disponibles desde la API
   */
  const loadAvailableRoles = async () => {
    setLoadingRoles(true);
    try {
      const response = await roleManagementApi.getRoles({ limit: 100 });
      if (response.success) {
        setAvailableRoles(response.data || []);
      }
    } catch (err) {
      console.error('Error loading roles:', err);
    } finally {
      setLoadingRoles(false);
    }
  };

  /**
   * Cargar módulos disponibles
   */
  const loadAvailableModules = async () => {
    console.log('Fetching all available modules...');
    setLoadingModules(true);
    try {
      const response = await userManagementApi.getAllModules();
      console.log('All modules response:', response);
      if (response.success && response.data) {
        setAvailableModules(response.data.map(m => m.name));
      }
    } catch (err) {
      console.error('Error loading modules:', err);
    } finally {
      setLoadingModules(false);
    }
  };

  /**
   * Cargar Role y Module Profiles
   */
  const loadProfiles = async () => {
    console.log('Fetching profiles...');
    setLoadingProfiles(true);
    try {
      const [roleRes, moduleRes] = await Promise.all([
        userManagementApi.getRoleProfiles(),
        userManagementApi.getModuleProfiles()
      ]);

      console.log('Role Profiles response:', roleRes);
      console.log('Module Profiles response:', moduleRes);

      if (roleRes.success && roleRes.data) {
        setRoleProfiles(roleRes.data.map(r => r.name));
      }
      if (moduleRes.success && moduleRes.data) {
        setModuleProfiles(moduleRes.data.map(m => m.name));
      }
    } catch (err) {
      console.error('Error loading profiles:', err);
    } finally {
      setLoadingProfiles(false);
    }
  };

  /**
   * Manejar envío del formulario
   */
  const handleSubmit = async (data: UserFormData) => {
    setError(null);

    // Mapear "none_profile" a vacío
    const role_profile_name = data.role_profile_name === 'none_profile' ? '' : data.role_profile_name;
    const module_profile = data.module_profile === 'none_profile' ? '' : data.module_profile;

    // Transformar roles y módulos para el BFF
    const roles = data.roles?.map(r => ({ role: r })) || [];
    const block_modules = data.block_modules?.map(m => ({ module: m })) || [];

    // Limpiar el objeto data de las versiones originales de roles y block_modules
    // para evitar duplicados en el payload
    const { roles: _, block_modules: __, ...restData } = data;

    const payload = {
      ...restData,
      role_profile_name,
      module_profile,
      roles,
      block_modules
    };

    console.log('Sending payload to BFF:', payload);

    try {
      let apiResponse: ApiResponse<User>;

      if (mode === 'create') {
        const userCreated = await userManagementApi.createUser(payload as any);
        apiResponse = {
          success: true,
          data: userCreated,
          message: 'User created successfully'
        };
      } else {
        const updatedUser = await userManagementApi.updateUser(user!.email, payload as any);
        apiResponse = {
          success: true,
          data: updatedUser,
          message: 'User updated successfully'
        };
      }

      if (apiResponse.success && apiResponse.data) {
        toast.success(`User ${mode === 'create' ? 'created' : 'updated'} successfully`);
        onSubmit(apiResponse.data);
      } else {
        setError(apiResponse.message || `Failed to ${mode} user`);
      }
    } catch (err: any) {
      const errorMessage = err.message || `Error ${mode === 'create' ? 'creating' : 'updating'} user`;
      setError(errorMessage);
      toast.error(errorMessage);
      console.error(`Error ${mode === 'create' ? 'creating' : 'updating'} user:`, err);
    }
  };

  /**
   * Manejar errores del formulario
   */
  const onError = (errors: any) => {
    console.error('Detailed form validation errors:', errors);
    
    // Extraer nombres de campos con errores para feedback más claro
    const errorFields = Object.keys(errors);
    if (errorFields.length > 0) {
      toast.error(`Please fix validation errors in: ${errorFields.join(', ')}`);
    } else {
      toast.error('Please fix the validation errors');
    }
  };

  /**
   * Obtener iniciales para avatar
   */
  const getInitials = (firstName: string, lastName: string): string => {
    return `${firstName.charAt(0)}${lastName?.charAt(0) || ''}`.toUpperCase();
  };

  return (
    <div className="user-form-container">
      {/* Error Alert */}
      {error && (
        <Alert variant="destructive" className="mb-6 border-red-200 bg-red-50 text-red-800">
          <AlertDescription className="flex items-center">
            <Shield className="w-4 h-4 mr-2" />
            {error}
          </AlertDescription>
        </Alert>
      )}

      <Form {...form} form={form} onSubmit={hookFormSubmit(handleSubmit, onError)} className="space-y-6">
        <Tabs defaultValue="basic" className="w-full border rounded-xl overflow-hidden bg-card shadow-sm">
            <TabsList className="grid w-full grid-cols-4 bg-muted/40 p-1 h-12 rounded-none border-b">
              <TabsTrigger value="basic" className="data-[state=active]:bg-background data-[state=active]:shadow-sm">
                <UserIcon className="w-4 h-4 mr-2" />
                Básico
              </TabsTrigger>
              <TabsTrigger value="personal" className="data-[state=active]:bg-background data-[state=active]:shadow-sm">
                <Globe className="w-4 h-4 mr-2" />
                Personal
              </TabsTrigger>
              <TabsTrigger value="security" className="data-[state=active]:bg-background data-[state=active]:shadow-sm">
                <Shield className="w-4 h-4 mr-2" />
                Seguridad
              </TabsTrigger>
              <TabsTrigger value="permissions" className="data-[state=active]:bg-background data-[state=active]:shadow-sm">
                <Key className="w-4 h-4 mr-2" />
                Permisos
              </TabsTrigger>
            </TabsList>

            <div className="p-6">
              {/* Basic Info Tab */}
              <TabsContent value="basic" className="space-y-6 mt-0">
                <div className="flex items-center space-x-2 text-green-700 font-semibold mb-2">
                  <UserCircle className="w-5 h-5" />
                  <span>Información de Cuenta</span>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-foreground/70">Email Institucional *</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                            <Input 
                              {...field} 
                              type="email"
                              disabled={mode === 'edit'}
                              placeholder="ejemplo@frutossecos.co"
                              className="pl-10 h-11 border-border/60 focus:border-green-500 focus:ring-green-500"
                              data-testid="user-email-input"
                            />
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="username"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-foreground/70">Nombre de Usuario</FormLabel>
                        <FormControl>
                          <Input 
                            {...field} 
                            placeholder="username"
                            className="h-11 border-border/60 focus:border-green-500 focus:ring-green-500"
                            data-testid="user-username-input" 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField
                    control={form.control}
                    name="first_name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-foreground/70">Nombres *</FormLabel>
                        <FormControl>
                          <Input 
                            {...field} 
                            className="h-11 border-border/60 focus:border-green-500 focus:ring-green-500"
                            data-testid="user-firstname-input" 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="last_name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-foreground/70">Apellidos</FormLabel>
                        <FormControl>
                          <Input 
                            {...field} 
                            className="h-11 border-border/60 focus:border-green-500 focus:ring-green-500"
                            data-testid="user-lastname-input" 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <Separator className="my-6 opacity-50" />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField
                    control={form.control}
                    name="user_type"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-foreground/70">Tipo de Acceso</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger className="h-11 border-border/60 focus:border-green-500 focus:ring-green-500" data-testid="user-type-select">
                              <SelectValue placeholder="Seleccionar tipo" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="System User">System User (Interno)</SelectItem>
                            <SelectItem value="Website User">Website User (Externo)</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="enabled"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3 shadow-sm bg-muted/10">
                        <div className="space-y-0.5">
                          <FormLabel className="text-sm font-medium">Estado del Usuario</FormLabel>
                          <FormDescription className="text-xs">Habilitar acceso al sistema</FormDescription>
                        </div>
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            className="h-5 w-5 data-[state=checked]:bg-green-600 data-[state=checked]:border-green-600"
                            data-testid="user-enabled-checkbox"
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </div>
              </TabsContent>

              {/* Personal Tab */}
              <TabsContent value="personal" className="space-y-6 mt-0">
                <div className="flex items-center space-x-2 text-green-700 font-semibold mb-2">
                  <Settings className="w-5 h-5" />
                  <span>Configuración Personal</span>
                </div>

                <div className="flex items-center space-x-6 p-4 border rounded-lg bg-muted/5">
                  <Avatar className="h-20 w-20 ring-2 ring-green-100 ring-offset-2">
                    <AvatarImage src={form.watch('user_image')} />
                    <AvatarFallback className="bg-green-50 text-green-700 font-bold text-xl">
                      {getInitials(form.watch('first_name') || '', form.watch('last_name') || '')}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    <FormField
                      control={form.control}
                      name="user_image"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-foreground/70">URL de Imagen de Perfil</FormLabel>
                          <FormControl>
                            <Input 
                              {...field} 
                              placeholder="https://images.frutossecos.co/avatars/user.jpg" 
                              className="h-10 border-border/60"
                            />
                          </FormControl>
                          <FormDescription className="text-[10px]">Debe ser una URL pública de imagen</FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField
                    control={form.control}
                    name="language"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-foreground/70">Idioma</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger className="h-10 border-border/60">
                              <SelectValue placeholder="Seleccionar idioma" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="es">Español (Colombia)</SelectItem>
                            <SelectItem value="en">English (US)</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="time_zone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-foreground/70">Zona Horaria</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger className="h-10 border-border/60">
                              <SelectValue placeholder="Seleccionar timezone" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="America/Bogota">Bogotá (UTC-5)</SelectItem>
                            <SelectItem value="UTC">UTC (Universal)</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <FormField
                    control={form.control}
                    name="phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-foreground/70">Teléfono</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Phone className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                            <Input {...field} placeholder="+57 300 000 0000" className="pl-10 h-10 border-border/60" />
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="location"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-foreground/70">Ubicación</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <MapPin className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                            <Input {...field} placeholder="Ciudad, Sede" className="pl-10 h-10 border-border/60" />
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </TabsContent>

              {/* Security Tab */}
              <TabsContent value="security" className="space-y-6 mt-0">
                <div className="flex items-center space-x-2 text-green-700 font-semibold mb-2">
                  <Shield className="w-5 h-5" />
                  <span>Seguridad y Restricciones</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="two_factor_auth"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4 shadow-sm bg-muted/5">
                        <div className="space-y-0.5">
                          <FormLabel className="text-sm font-semibold">Autenticación 2FA</FormLabel>
                          <FormDescription className="text-xs">Requiere validación por email o móvil</FormDescription>
                        </div>
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            className="h-5 w-5 data-[state=checked]:bg-green-600 data-[state=checked]:border-green-600"
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="bypass_restrict_ip_check_if_2fa"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4 shadow-sm bg-muted/5">
                        <div className="space-y-0.5">
                          <FormLabel className="text-sm font-semibold">Bypass IP con 2FA</FormLabel>
                          <FormDescription className="text-xs">Permitir cualquier IP si usa 2FA</FormDescription>
                        </div>
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            className="h-5 w-5 data-[state=checked]:bg-green-600 data-[state=checked]:border-green-600"
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </div>

                <Separator className="my-4 opacity-50" />

                <div className="space-y-4">
                  <FormField
                    control={form.control}
                    name="restrict_ip"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-foreground/70 font-semibold">Restricción de IP (Whitelist)</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="192.168.1.0/24, 10.0.0.1" className="h-10 border-border/60" />
                        </FormControl>
                        <FormDescription className="text-[10px]">Separar por comas (CIDR o IPs individuales)</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <FormField
                      control={form.control}
                      name="login_after"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-foreground/70 font-semibold flex items-center">
                            <Clock className="w-3 h-3 mr-2 text-green-600" />
                            Acceso desde
                          </FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="08:00" className="h-10 border-border/60" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="login_before"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-foreground/70 font-semibold flex items-center">
                            <Clock className="w-3 h-3 mr-2 text-green-600" />
                            Acceso hasta
                          </FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="18:30" className="h-10 border-border/60" />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>
              </TabsContent>

              {/* Permissions Tab */}
              <TabsContent value="permissions" className="space-y-8 mt-0">
                <div className="flex items-center space-x-2 text-green-700 font-semibold mb-4">
                  <Key className="w-5 h-5" />
                  <span>Control de Acceso y Plantillas</span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 p-5 border rounded-xl bg-green-50/20 border-green-100 shadow-inner">
                  <FormField
                    control={form.control}
                    name="role_profile_name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="font-bold text-green-900">Perfil de Roles (Template)</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || "none_profile"}>
                          <FormControl>
                            <SelectTrigger className="h-11 bg-white border-green-200" data-testid="role-profile-select">
                              <SelectValue placeholder="Seleccionar perfil" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="none_profile">Ninguno (Asignación Manual)</SelectItem>
                            {roleProfiles.map(profile => (
                              <SelectItem key={profile} value={profile}>{profile}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormDescription className="text-[10px] text-green-800/70">
                          Aplica automáticamente un conjunto de roles corporativos.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="module_profile"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="font-bold text-green-900">Perfil de Módulos (Template)</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value || "none_profile"}>
                          <FormControl>
                            <SelectTrigger className="h-11 bg-white border-green-200" data-testid="module-profile-select">
                              <SelectValue placeholder="Seleccionar perfil" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="none_profile">Ninguno (Ver todos los módulos)</SelectItem>
                            {moduleProfiles.map(profile => (
                              <SelectItem key={profile} value={profile}>{profile}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormDescription className="text-[10px] text-green-800/70">
                          Controla qué iconos aparecen en el escritorio del usuario.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b pb-2">
                    <Label className="text-base font-bold text-foreground">Roles Individuales Adicionales</Label>
                    <Badge variant="outline" className="text-[10px] bg-muted/50 uppercase tracking-tighter">
                      Personalización Granular
                    </Badge>
                  </div>
                  
                  <FormField
                    control={form.control}
                    name="roles"
                    render={({ field }) => (
                      <FormItem>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 p-1 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                          {loadingRoles ? (
                            <div className="col-span-full flex flex-col items-center justify-center py-10 opacity-50">
                              <LoadingSpinner size="lg" className="mb-2" />
                              <span className="text-xs font-medium">Cargando roles de ERPNext...</span>
                            </div>
                          ) : (
                            availableRoles.map((role) => {
                              const isChecked = field.value?.includes(role.name);
                              const id = `role-${role.name}`;
                              
                              return (
                                <div
                                  key={role.name}
                                  className={cn(
                                    "flex items-center space-x-3 space-y-0 rounded-lg border p-3 transition-all hover:border-green-500/50 hover:bg-green-50/30",
                                    isChecked && "border-green-600 bg-green-50/50 ring-1 ring-green-600"
                                  )}
                                >
                                  <Checkbox
                                    id={id}
                                    checked={!!isChecked}
                                    onCheckedChange={(checked) => {
                                      const currentRoles = field.value || [];
                                      if (checked) {
                                        field.onChange([...currentRoles, role.name]);
                                      } else {
                                        field.onChange(currentRoles.filter(r => r !== role.name));
                                      }
                                    }}
                                    className="h-4 w-4 data-[state=checked]:bg-green-700 data-[state=checked]:border-green-700"
                                  />
                                  <label 
                                    htmlFor={id}
                                    className="flex flex-col min-w-0 flex-1 cursor-pointer"
                                  >
                                    <span className="text-xs font-bold truncate text-green-900">{role.name}</span>
                                    <span className="text-[9px] uppercase font-semibold text-muted-foreground">
                                      {role.desk_access ? 'Escritorio: SÍ' : 'Escritorio: NO'}
                                    </span>
                                  </label>
                                </div>
                              );
                            })
                          )}
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="block_modules"
                  render={({ field }) => (
                    <FormItem className="mt-8 border-t pt-8">
                      <div className="flex items-center justify-between mb-4">
                        <div>
                          <FormLabel className="text-base font-bold text-red-900 flex items-center">
                            <Shield className="w-4 h-4 mr-2" />
                            Exclusión de Módulos (Blacklist)
                          </FormLabel>
                          <FormDescription className="text-xs text-red-700/60">
                            Marca los módulos que el usuario NO podrá ver bajo ninguna circunstancia.
                          </FormDescription>
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 p-1">
                        {loadingModules ? (
                          <div className="col-span-full flex flex-col items-center justify-center py-10 border border-dashed rounded-xl bg-muted/20">
                            <LoadingSpinner size="sm" className="mb-2" />
                            <span className="text-xs font-medium">Sincronizando módulos...</span>
                          </div>
                        ) : availableModules.length === 0 ? (
                          <div className="col-span-full py-10 text-center border border-dashed rounded-xl bg-yellow-50 text-yellow-700">
                            <Shield className="w-8 h-8 mx-auto mb-2 opacity-50" />
                            <p className="text-sm font-medium">No se detectaron módulos instalados en ERPNext.</p>
                          </div>
                        ) : (
                          availableModules.map((module) => {
                            const isChecked = field.value?.includes(module);
                            const id = `module-${module}`;
                            
                            return (
                              <div
                                key={module}
                                className={cn(
                                  "flex flex-row items-center space-x-3 rounded-lg border p-3 hover:bg-red-50/30 transition-all",
                                  isChecked && "border-red-500 bg-red-50/50 ring-1 ring-red-500"
                                )}
                              >
                                <Checkbox
                                  id={id}
                                  checked={!!isChecked}
                                  onCheckedChange={(checked) => {
                                    const currentModules = field.value || [];
                                    if (checked) {
                                      field.onChange([...currentModules, module]);
                                    } else {
                                      field.onChange(currentModules.filter(m => m !== module));
                                    }
                                  }}
                                  className="h-4 w-4 data-[state=checked]:bg-red-600 data-[state=checked]:border-red-600"
                                />
                                <label 
                                  htmlFor={id}
                                  className="text-xs font-medium truncate text-foreground flex-1 cursor-pointer"
                                >
                                  {module}
                                </label>
                              </div>
                            );
                          })
                        )}
                      </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
              </TabsContent>
            </div>
          </Tabs>

          {/* Form Actions */}
          <div className="flex items-center justify-between pt-6 mt-4 border-t border-dashed">
            <p className="text-[10px] text-muted-foreground flex items-center italic">
              <Shield className="w-3 h-3 mr-1 opacity-50" />
              * Campos obligatorios para el cumplimiento de reglas ERPNext
            </p>
            <div className="flex space-x-3">
              <Button
                type="button"
                variant="ghost"
                onClick={onCancel}
                disabled={loading}
                className="h-11 px-6 rounded-lg text-muted-foreground hover:bg-muted"
                data-testid="cancel-button"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={loading}
                className={cn(
                  "h-11 px-8 rounded-lg font-bold shadow-md transition-all active:scale-95",
                  mode === 'create' ? "bg-green-600 hover:bg-green-700 shadow-green-200" : "bg-green-700 hover:bg-green-800 shadow-green-100"
                )}
                data-testid="submit-button"
              >
                {loading && <LoadingSpinner size="sm" className="mr-2" />}
                {mode === 'create' ? 'Crear Usuario Master' : 'Guardar Cambios'}
              </Button>
            </div>
          </div>
        </Form>
    </div>
  );
};

export default UserForm;
