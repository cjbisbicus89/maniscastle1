// UserForm Component - ERP Frutos Secos con Branding
import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  User,
  Mail,
  Phone,
  Calendar,
  MapPin,
  Shield,
  Lock,
  Clock,
  Globe,
  Users,
  Key,
  Eye,
  EyeOff,
  Upload,
  X,
  Check,
  AlertCircle,
  Info
} from 'lucide-react';

import {
  UserFormData,
  UserFormProps,
  FRUTOS_SECOS_COLORS,
  FRUTOS_SECOS_ANIMATIONS,
  ValidationError
} from '../../types/user-admin.types';

// Schema de validación con Zod
const userFormSchema = z.object({
  email: z.string().email('Email inválido').min(1, 'Email es requerido'),
  firstName: z.string().min(2, 'Nombre debe tener al menos 2 caracteres'),
  lastName: z.string().optional(),
  username: z.string()
    .min(3, 'Username debe tener al menos 3 caracteres')
    .regex(/^[a-zA-Z0-9_]+$/, 'Solo letras, números y guiones bajos')
    .optional(),
  userType: z.enum(['System User', 'Website User', 'System Manager']),
  language: z.string().optional(),
  timeZone: z.string().optional(),
  phone: z.string()
    .regex(/^[+]?[\d\s\-\(\)]+$/, 'Teléfono no válido')
    .optional(),
  mobileNo: z.string()
    .regex(/^[+]?[\d\s\-\(\)]+$/, 'Móvil no válido')
    .optional(),
  gender: z.enum(['Male', 'Female', 'Other']).optional(),
  birthDate: z.string().optional(),
  bio: z.string().max(500, 'Biografía máxima 500 caracteres').optional(),
  location: z.string().optional(),
  simultaneousSessions: z.number().min(1).max(10).optional(),
  restrictIp: z.string().optional(),
  loginAfter: z.string().optional(),
  loginBefore: z.string().optional(),
  bypassRestrictIpCheckIf2fa: z.boolean().optional(),
  roleProfileName: z.string().optional(),
  moduleProfile: z.string().optional(),
  roles: z.array(z.string()).optional(),
});

// Componentes con branding
const BrandedFormField = ({ children, error }: { children: React.ReactNode; error?: string }) => (
  <FormItem className={`relative ${error ? 'border-red-300' : ''}`}>
    {children}
    {error && (
      <div className="absolute -bottom-5 left-0 text-xs text-red-600 flex items-center">
        <AlertCircle className="h-3 w-3 mr-1" />
        {error}
      </div>
    )}
  </FormItem>
);

const BrandedInput = ({ 
  icon, 
  label, 
  placeholder, 
  error, 
  type = 'text',
  ...props 
}: {
  icon: React.ReactNode;
  label: string;
  placeholder: string;
  error?: string;
  type?: string;
}) => (
  <div className="relative">
    <div className="absolute left-3 top-1/2 transform -translate-y-1/2 text-amber-600">
      {icon}
    </div>
    <Input
      type={type}
      placeholder={placeholder}
      className={`pl-10 pr-3 ${error ? 'border-red-300 focus:border-red-500' : 'border-amber-300 focus:border-green-500'} focus:ring-green-500`}
      {...props}
    />
  </div>
);

const BrandedAvatar = ({ user, onImageChange }: { user?: any; onImageChange?: (file: File) => void }) => {
  const [preview, setPreview] = useState<string | null>(null);

  const handleImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreview(reader.result as string);
        onImageChange?.(file);
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="flex flex-col items-center space-y-4">
      <div className="relative">
        <Avatar className="h-24 w-24 border-4 border-amber-200">
          <AvatarImage src={preview || user?.userImage} alt="Avatar" />
          <AvatarFallback className="bg-green-100 text-green-800 text-2xl font-semibold">
            {user?.firstName?.charAt(0)}{user?.lastName?.charAt(0)}
          </AvatarFallback>
        </Avatar>
        <label className="absolute bottom-0 right-0 bg-green-600 text-white p-1 rounded-full cursor-pointer hover:bg-green-700 transition-colors">
          <Upload className="h-4 w-4" />
          <input
            type="file"
            accept="image/*"
            onChange={handleImageChange}
            className="hidden"
          />
        </label>
      </div>
      <p className="text-sm text-amber-700 text-center">
        Click para cambiar avatar
      </p>
    </div>
  );
};

export const UserForm: React.FC<UserFormProps> = ({
  user,
  onSubmit,
  onCancel,
  loading = false,
  theme = 'light',
  showAdvancedOptions = false,
  validationErrors = []
}) => {
  const [activeTab, setActiveTab] = useState('basic');
  const [showPassword, setShowPassword] = useState(false);
  const [selectedRoles, setSelectedRoles] = useState<string[]>(user?.roles?.map(r => r.role) || []);

  const form = useForm<UserFormData>({
    resolver: zodResolver(userFormSchema),
    defaultValues: {
      email: user?.email || '',
      firstName: user?.firstName || '',
      lastName: user?.lastName || '',
      username: user?.username || '',
      userType: user?.userType || 'System User',
      language: user?.language || '',
      timeZone: user?.timeZone || '',
      phone: user?.phone || '',
      mobileNo: user?.mobileNo || '',
      gender: user?.gender || undefined,
      birthDate: user?.birthDate || '',
      bio: user?.bio || '',
      location: user?.location || '',
      simultaneousSessions: user?.simultaneousSessions || 1,
      restrictIp: user?.restrictIp || '',
      loginAfter: user?.loginAfter || '',
      loginBefore: user?.loginBefore || '',
      bypassRestrictIpCheckIf2fa: user?.bypassRestrictIpCheckIf2fa || false,
      roleProfileName: user?.roleProfileName || '',
      moduleProfile: user?.moduleProfile || '',
      roles: selectedRoles,
    },
  });

  const handleSubmit = (data: UserFormData) => {
    onSubmit({ ...data, roles: selectedRoles });
  };

  const getFieldError = (fieldName: string) => {
    return validationErrors.find(error => error.field === fieldName)?.message;
  };

  return (
    <div className="w-full max-w-4xl mx-auto">
      <Card className="border-amber-200">
        <CardHeader className="bg-gradient-to-r from-green-50 to-amber-50">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-green-600 rounded-lg">
                <User className="h-6 w-6 text-white" />
              </div>
              <div>
                <CardTitle className="text-2xl font-bold text-green-800">
                  {user ? 'Editar Usuario' : 'Nuevo Usuario'}
                </CardTitle>
                <p className="text-amber-700">
                  {user ? 'Modifica la información del usuario' : 'Crea un nuevo usuario en el sistema'}
                </p>
              </div>
            </div>
            <Button
              variant="outline"
              onClick={onCancel}
              className="border-amber-300 text-amber-700 hover:bg-amber-50"
            >
              <X className="h-4 w-4 mr-2" />
              Cancelar
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-6">
          <Form form={form} onSubmit={form.handleSubmit(handleSubmit)}>
            <div className="space-y-6">
              <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                <TabsList className="grid h-auto w-full grid-cols-2 bg-amber-100 sm:h-9 sm:grid-cols-4">
                  <TabsTrigger value="basic" className="data-[state=active]:bg-green-600 data-[state=active]:text-white">
                    <User className="h-4 w-4 mr-2" />
                    Básico
                  </TabsTrigger>
                  <TabsTrigger value="personal" className="data-[state=active]:bg-green-600 data-[state=active]:text-white">
                    <Users className="h-4 w-4 mr-2" />
                    Personal
                  </TabsTrigger>
                  <TabsTrigger value="security" className="data-[state=active]:bg-green-600 data-[state=active]:text-white">
                    <Shield className="h-4 w-4 mr-2" />
                    Seguridad
                  </TabsTrigger>
                  <TabsTrigger value="roles" className="data-[state=active]:bg-green-600 data-[state=active]:text-white">
                    <Key className="h-4 w-4 mr-2" />
                    Roles
                  </TabsTrigger>
                </TabsList>

                {/* Tab Básico */}
                <TabsContent value="basic" className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="md:col-span-2">
                      <BrandedFormField error={getFieldError('email')}>
                        <FormLabel className="text-amber-700 font-medium">Email *</FormLabel>
                        <BrandedInput
                          icon={<Mail className="h-4 w-4" />}
                          label="Email"
                          placeholder="correo@ejemplo.com"
                          error={getFieldError('email')}
                          type="email"
                          {...form.register('email')}
                        />
                        <FormDescription className="text-amber-600 text-sm">
                          Este será el email de login del usuario
                        </FormDescription>
                      </BrandedFormField>
                    </div>

                    <BrandedFormField error={getFieldError('firstName')}>
                      <FormLabel className="text-amber-700 font-medium">Nombre *</FormLabel>
                      <BrandedInput
                        icon={<User className="h-4 w-4" />}
                        label="Nombre"
                        placeholder="Juan"
                        error={getFieldError('firstName')}
                        {...form.register('firstName')}
                      />
                    </BrandedFormField>

                    <BrandedFormField error={getFieldError('lastName')}>
                      <FormLabel className="text-amber-700 font-medium">Apellido</FormLabel>
                      <BrandedInput
                        icon={<User className="h-4 w-4" />}
                        label="Apellido"
                        placeholder="Pérez"
                        error={getFieldError('lastName')}
                        {...form.register('lastName')}
                      />
                    </BrandedFormField>

                    <BrandedFormField error={getFieldError('username')}>
                      <FormLabel className="text-amber-700 font-medium">Username</FormLabel>
                      <BrandedInput
                        icon={<Users className="h-4 w-4" />}
                        label="Username"
                        placeholder="jperez"
                        error={getFieldError('username')}
                        {...form.register('username')}
                      />
                      <FormDescription className="text-amber-600 text-sm">
                        Único en todo el sistema
                      </FormDescription>
                    </BrandedFormField>

                    <BrandedFormField error={getFieldError('userType')}>
                      <FormLabel className="text-amber-700 font-medium">Tipo de Usuario *</FormLabel>
                      <Select 
                        value={form.watch('userType')} 
                        onValueChange={(value) => form.setValue('userType', value as any)}
                      >
                        <SelectTrigger className="border-amber-300 focus:border-green-500">
                          <SelectValue placeholder="Selecciona tipo de usuario" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="System User">System User</SelectItem>
                          <SelectItem value="Website User">Website User</SelectItem>
                          <SelectItem value="System Manager">System Manager</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormDescription className="text-amber-600 text-sm">
                        Define el nivel de acceso del usuario
                      </FormDescription>
                    </BrandedFormField>
                  </div>
                </TabsContent>

                {/* Tab Personal */}
                <TabsContent value="personal" className="space-y-6">
                  <div className="flex justify-center mb-6">
                    <BrandedAvatar user={user} />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <BrandedFormField error={getFieldError('phone')}>
                      <FormLabel className="text-amber-700 font-medium">Teléfono</FormLabel>
                      <BrandedInput
                        icon={<Phone className="h-4 w-4" />}
                        label="Teléfono"
                        placeholder="+52 555 123 4567"
                        error={getFieldError('phone')}
                        {...form.register('phone')}
                      />
                    </BrandedFormField>

                    <BrandedFormField error={getFieldError('mobileNo')}>
                      <FormLabel className="text-amber-700 font-medium">Móvil</FormLabel>
                      <BrandedInput
                        icon={<Phone className="h-4 w-4" />}
                        label="Móvil"
                        placeholder="+52 1 555 123 4567"
                        error={getFieldError('mobileNo')}
                        {...form.register('mobileNo')}
                      />
                    </BrandedFormField>

                    <BrandedFormField error={getFieldError('gender')}>
                      <FormLabel className="text-amber-700 font-medium">Género</FormLabel>
                      <Select 
                        value={form.watch('gender') || ''} 
                        onValueChange={(value) => value && form.setValue('gender', value as 'Male' | 'Female' | 'Other')}
                      >
                        <SelectTrigger className="border-amber-300 focus:border-green-500">
                          <SelectValue placeholder="Selecciona género" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Male">Masculino</SelectItem>
                          <SelectItem value="Female">Femenino</SelectItem>
                          <SelectItem value="Other">Otro</SelectItem>
                        </SelectContent>
                      </Select>
                    </BrandedFormField>

                    <BrandedFormField error={getFieldError('birthDate')}>
                      <FormLabel className="text-amber-700 font-medium">Fecha de Nacimiento</FormLabel>
                      <BrandedInput
                        icon={<Calendar className="h-4 w-4" />}
                        label="Fecha de Nacimiento"
                        placeholder="DD/MM/YYYY"
                        error={getFieldError('birthDate')}
                        type="date"
                        {...form.register('birthDate')}
                      />
                    </BrandedFormField>

                    <BrandedFormField error={getFieldError('location')}>
                      <FormLabel className="text-amber-700 font-medium">Ubicación</FormLabel>
                      <BrandedInput
                        icon={<MapPin className="h-4 w-4" />}
                        label="Ubicación"
                        placeholder="Ciudad, País"
                        error={getFieldError('location')}
                        {...form.register('location')}
                      />
                    </BrandedFormField>

                    <BrandedFormField error={getFieldError('language')}>
                      <FormLabel className="text-amber-700 font-medium">Idioma</FormLabel>
                      <Select 
                        value={form.watch('language')} 
                        onValueChange={(value) => form.setValue('language', value)}
                      >
                        <SelectTrigger className="border-amber-300 focus:border-green-500">
                          <SelectValue placeholder="Selecciona idioma" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="es">Español</SelectItem>
                          <SelectItem value="en">English</SelectItem>
                        </SelectContent>
                      </Select>
                    </BrandedFormField>

                    <BrandedFormField error={getFieldError('timeZone')}>
                      <FormLabel className="text-amber-700 font-medium">Zona Horaria</FormLabel>
                      <Select 
                        value={form.watch('timeZone')} 
                        onValueChange={(value) => form.setValue('timeZone', value)}
                      >
                        <SelectTrigger className="border-amber-300 focus:border-green-500">
                          <SelectValue placeholder="Selecciona zona horaria" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="America/Mexico_City">Ciudad de México</SelectItem>
                          <SelectItem value="America/New_York">Nueva York</SelectItem>
                          <SelectItem value="Europe/Madrid">Madrid</SelectItem>
                        </SelectContent>
                      </Select>
                    </BrandedFormField>

                    <div className="md:col-span-2">
                      <BrandedFormField error={getFieldError('bio')}>
                        <FormLabel className="text-amber-700 font-medium">Biografía</FormLabel>
                        <Textarea
                          placeholder="Breve descripción sobre el usuario..."
                          className={`border-amber-300 focus:border-green-500 ${getFieldError('bio') ? 'border-red-300' : ''}`}
                          rows={3}
                          {...form.register('bio')}
                        />
                        <FormDescription className="text-amber-600 text-sm">
                          Máximo 500 caracteres
                        </FormDescription>
                      </BrandedFormField>
                    </div>
                  </div>
                </TabsContent>

                {/* Tab Seguridad */}
                <TabsContent value="security" className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <BrandedFormField error={getFieldError('simultaneousSessions')}>
                      <FormLabel className="text-amber-700 font-medium">Sesiones Simultáneas</FormLabel>
                      <Select 
                        value={form.watch('simultaneousSessions')?.toString()} 
                        onValueChange={(value) => form.setValue('simultaneousSessions', parseInt(value))}
                      >
                        <SelectTrigger className="border-amber-300 focus:border-green-500">
                          <SelectValue placeholder="Selecciona número" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="1">1 sesión</SelectItem>
                          <SelectItem value="2">2 sesiones</SelectItem>
                          <SelectItem value="3">3 sesiones</SelectItem>
                          <SelectItem value="5">5 sesiones</SelectItem>
                          <SelectItem value="10">10 sesiones</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormDescription className="text-amber-600 text-sm">
                        Máximo de sesiones activas permitidas
                      </FormDescription>
                    </BrandedFormField>

                    <BrandedFormField error={getFieldError('restrictIp')}>
                      <FormLabel className="text-amber-700 font-medium">Restringir por IP</FormLabel>
                      <BrandedInput
                        icon={<Shield className="h-4 w-4" />}
                        label="IPs permitidas"
                        placeholder="192.168.1.100, 10.0.0.50"
                        error={getFieldError('restrictIp')}
                        {...form.register('restrictIp')}
                      />
                      <FormDescription className="text-amber-600 text-sm">
                        Separadas por coma. Dejar vacío para no restringir
                      </FormDescription>
                    </BrandedFormField>

                    <BrandedFormField error={getFieldError('loginAfter')}>
                      <FormLabel className="text-amber-700 font-medium">Login después de</FormLabel>
                      <BrandedInput
                        icon={<Clock className="h-4 w-4" />}
                        label="Hora mínima"
                        placeholder="09:00"
                        error={getFieldError('loginAfter')}
                        type="time"
                        {...form.register('loginAfter')}
                      />
                      <FormDescription className="text-amber-600 text-sm">
                        Hora más temprana permitida para login
                      </FormDescription>
                    </BrandedFormField>

                    <BrandedFormField error={getFieldError('loginBefore')}>
                      <FormLabel className="text-amber-700 font-medium">Login antes de</FormLabel>
                      <BrandedInput
                        icon={<Clock className="h-4 w-4" />}
                        label="Hora máxima"
                        placeholder="18:00"
                        error={getFieldError('loginBefore')}
                        type="time"
                        {...form.register('loginBefore')}
                      />
                      <FormDescription className="text-amber-600 text-sm">
                        Hora más tardía permitida para login
                      </FormDescription>
                    </BrandedFormField>

                    <div className="md:col-span-2">
                      <FormField
                        control={form.control}
                        name="bypassRestrictIpCheckIf2fa"
                        render={({ field }) => (
                          <FormItem className="flex flex-row items-start space-x-3 space-y-0">
                            <FormControl>
                              <Checkbox
                                checked={field.value}
                                onCheckedChange={field.onChange}
                                className="border-amber-300 text-green-600 focus:ring-green-500"
                              />
                            </FormControl>
                            <div className="space-y-1 leading-none">
                              <FormLabel className="text-amber-700 font-medium">
                                Omitir restricción IP con 2FA
                              </FormLabel>
                              <FormDescription className="text-amber-600 text-sm">
                                Permite login desde cualquier IP si el usuario tiene 2FA activado
                              </FormDescription>
                            </div>
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>
                </TabsContent>

                {/* Tab Roles */}
                <TabsContent value="roles" className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <BrandedFormField error={getFieldError('roleProfileName')}>
                      <FormLabel className="text-amber-700 font-medium">Perfil de Rol</FormLabel>
                      <Select 
                        value={form.watch('roleProfileName')} 
                        onValueChange={(value) => form.setValue('roleProfileName', value)}
                      >
                        <SelectTrigger className="border-amber-300 focus:border-green-500">
                          <SelectValue placeholder="Selecciona perfil de rol" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Administrator">Administrator</SelectItem>
                          <SelectItem value="Sales Manager">Sales Manager</SelectItem>
                          <SelectItem value="Stock Manager">Stock Manager</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormDescription className="text-amber-600 text-sm">
                        Perfil predefinido de roles
                      </FormDescription>
                    </BrandedFormField>

                    <BrandedFormField error={getFieldError('moduleProfile')}>
                      <FormLabel className="text-amber-700 font-medium">Perfil de Módulo</FormLabel>
                      <Select 
                        value={form.watch('moduleProfile')} 
                        onValueChange={(value) => form.setValue('moduleProfile', value)}
                      >
                        <SelectTrigger className="border-amber-300 focus:border-green-500">
                          <SelectValue placeholder="Selecciona perfil de módulo" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Standard">Standard</SelectItem>
                          <SelectItem value="Restricted">Restricted</SelectItem>
                          <SelectItem value="Full Access">Full Access</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormDescription className="text-amber-600 text-sm">
                        Módulos disponibles para el usuario
                      </FormDescription>
                    </BrandedFormField>

                    <div className="md:col-span-2">
                      <FormLabel className="text-amber-700 font-medium">Roles Individuales</FormLabel>
                      <div className="border-amber-200 rounded-lg p-4 bg-amber-50">
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                          {['Administrator', 'Sales Manager', 'Stock User', 'HR Manager', 'Projects User', 'Quality Manager'].map((role) => (
                            <div key={role} className="flex items-center space-x-2">
                              <Checkbox
                                id={role}
                                checked={selectedRoles.includes(role)}
                                onCheckedChange={(checked) => {
                                  if (checked) {
                                    setSelectedRoles(prev => [...prev, role]);
                                  } else {
                                    setSelectedRoles(prev => prev.filter(r => r !== role));
                                  }
                                }}
                                className="border-amber-300 text-green-600 focus:ring-green-500"
                              />
                              <label htmlFor={role} className="text-sm text-amber-700">
                                {role}
                              </label>
                            </div>
                          ))}
                        </div>
                      </div>
                      <FormDescription className="text-amber-600 text-sm">
                        Selecciona roles adicionales para el usuario
                      </FormDescription>
                    </div>
                  </div>
                </TabsContent>
              </Tabs>

              {/* Acciones */}
              <Separator className="bg-amber-200" />
              
              <div className="flex justify-end space-x-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={onCancel}
                  className="border-amber-300 text-amber-700 hover:bg-amber-50"
                  disabled={loading}
                >
                  <X className="h-4 w-4 mr-2" />
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  className="bg-green-600 hover:bg-green-700 text-white"
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      Guardando...
                    </>
                  ) : (
                    <>
                      <Check className="h-4 w-4 mr-2" />
                      {user ? 'Actualizar Usuario' : 'Crear Usuario'}
                    </>
                  )}
                </Button>
              </div>
            </div>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
};

export default UserForm;
