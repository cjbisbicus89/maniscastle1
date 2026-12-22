import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Checkbox } from '@/components/ui/checkbox';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { roleManagementApi } from '@/services/api/role-management.api';
import { Role, CreateRoleDto, UpdateRoleDto, ApiResponse } from '@/types/user.types';

// Esquema de validación para el formulario de roles
const roleFormSchema = z.object({
  name: z.string().min(1, 'Role name is required'),
  disabled: z.boolean().default(false),
  desk_access: z.boolean().default(true),
  is_custom: z.boolean().default(true),
  restrict_to_domain: z.string().optional(),
  search_bar: z.boolean().default(true),
  notifications: z.boolean().default(true),
  list_sidebar: z.boolean().default(true),
  bulk_actions: z.boolean().default(true),
  view_switcher: z.boolean().default(true),
  form_sidebar: z.boolean().default(true),
  two_factor_auth: z.boolean().default(false),
  permissions: z.array(z.any()).optional(),
  blocked_modules: z.array(z.string()).optional()
});

type RoleFormData = z.infer<typeof roleFormSchema>;

interface RoleFormProps {
  role?: Role;
  onSubmit: (role: Role) => void;
  onCancel: () => void;
  loading?: boolean;
  mode: 'create' | 'edit';
}

export const RoleForm: React.FC<RoleFormProps> = ({
  role,
  onSubmit,
  onCancel,
  loading = false,
  mode
}) => {
  // Estado del componente
  const [availableDoctypes, setAvailableDoctypes] = useState<string[]>([]);
  const [availableModules, setAvailableModules] = useState<string[]>([]);
  const [loadingDoctypes, setLoadingDoctypes] = useState<boolean>(false);
  const [loadingModules, setLoadingModules] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Configuración del formulario
  const form = useForm<RoleFormData>({
    resolver: zodResolver(roleFormSchema) as any,
    defaultValues: {
      name: role?.name || '',
      disabled: role?.disabled || false,
      desk_access: role?.desk_access ?? true,
      is_custom: role?.is_custom ?? true,
      restrict_to_domain: role?.restrict_to_domain || '',
      search_bar: role?.search_bar ?? true,
      notifications: role?.notifications ?? true,
      list_sidebar: role?.list_sidebar ?? true,
      bulk_actions: role?.bulk_actions ?? true,
      view_switcher: role?.view_switcher ?? true,
      form_sidebar: role?.form_sidebar ?? true,
      two_factor_auth: role?.two_factor_auth || false,
      permissions: role?.permissions || [],
      blocked_modules: role?.blocked_modules.map((bm: any) => bm.module) || []
    }
  });

  // Cargar doctypes disponibles
  useEffect(() => {
    loadAvailableDoctypes();
  }, []);

  // Cargar módulos disponibles
  useEffect(() => {
    loadAvailableModules();
  }, []);

  /**
   * Cargar doctypes disponibles desde la API
   */
  const loadAvailableDoctypes = async () => {
    setLoadingDoctypes(true);
    try {
      // Mock de doctypes - en producción vendría de la API
      const doctypes = [
        'User', 'Role', 'User Permission', 'DocPerm', 'Activity Log',
        'Item', 'Sales Order', 'Purchase Order', 'Customer', 'Supplier',
        'File', 'ToDo', 'Note', 'Page', 'Report', 'Module Def'
      ];
      setAvailableDoctypes(doctypes);
    } catch (err) {
      console.error('Error loading doctypes:', err);
    } finally {
      setLoadingDoctypes(false);
    }
  };

  /**
   * Cargar módulos disponibles desde la API
   */
  const loadAvailableModules = async () => {
    setLoadingModules(true);
    try {
      // Mock de módulos - en producción vendría de la API
      const modules = [
        'Desk', 'Website', 'Email', 'Social', 'Integrations',
        'Printing', 'Geo', 'Contacts', 'Workflow', 'Automation',
        'Core', 'Stock', 'Manufacturing', 'Selling', 'Buying',
        'CRM', 'Accounts', 'Projects', 'Quality Management', 'Maintenance'
      ];
      setAvailableModules(modules);
    } catch (err) {
      console.error('Error loading modules:', err);
    } finally {
      setLoadingModules(false);
    }
  };

  /**
   * Manejar envío del formulario
   */
  const handleSubmit = async (data: RoleFormData) => {
    setError(null);

    try {
      let apiResponse: ApiResponse<Role>;

      if (mode === 'create') {
        const userResponse = await roleManagementApi.createRole(data as CreateRoleDto);
        apiResponse = {
          success: true,
          data: userResponse as unknown as Role,
          message: 'Role created successfully'
        };
      } else {
        const updatedUserResponse = await roleManagementApi.updateRole(role!.name, data as UpdateRoleDto);
        apiResponse = {
          success: true,
          data: updatedUserResponse as unknown as Role,
          message: 'Role updated successfully'
        };
      }

      if (apiResponse.success && apiResponse.data) {
        onSubmit(apiResponse.data);
      } else {
        setError(apiResponse.message || `Failed to ${mode} role`);
      }
    } catch (err) {
      setError(`Network error ${mode === 'create' ? 'creating' : 'updating'} role`);
      console.error(`Error ${mode === 'create' ? 'creating' : 'updating'} role:`, err);
    }
  };

  /**
   * Manejar errores del formulario
   */
  const onError = (errors: any) => {
    console.error('Form validation errors:', errors);
    setError('Please fix the validation errors');
  };

  return (
    <Card className="w-full max-w-4xl mx-auto">
      <CardHeader>
        <CardTitle>
          {mode === 'create' ? 'Create New Role' : 'Edit Role'}
        </CardTitle>
      </CardHeader>

      <CardContent>
        {/* Error Alert */}
        {error && (
          <Alert variant="destructive" className="mb-6">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <Form {...form} form={form} onSubmit={form.handleSubmit(handleSubmit, onError)}>
          <form onSubmit={form.handleSubmit(handleSubmit, onError)} className="space-y-6">
            <Tabs defaultValue="basic" className="w-full">
              <TabsList className="grid h-auto w-full grid-cols-1 sm:h-9 sm:grid-cols-3">
                <TabsTrigger value="basic">Basic Info</TabsTrigger>
                <TabsTrigger value="permissions">Permissions</TabsTrigger>
                <TabsTrigger value="ui">UI Configuration</TabsTrigger>
              </TabsList>

              {/* Basic Info Tab */}
              <TabsContent value="basic" className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control as any}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Role Name</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="Enter role name" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control as any}
                    name="restrict_to_domain"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Restrict to Domain</FormLabel>
                        <FormControl>
                          <Input {...field} placeholder="Enter domain (optional)" />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  <FormField
                    control={form.control as any}
                    name="disabled"
                    render={({ field }) => (
                      <FormItem className="flex items-center space-x-2">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                        <FormLabel className="text-sm font-normal">
                          Disabled
                        </FormLabel>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control as any}
                    name="desk_access"
                    render={({ field }) => (
                      <FormItem className="flex items-center space-x-2">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                        <FormLabel className="text-sm font-normal">
                          Desk Access
                        </FormLabel>
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control as any}
                    name="is_custom"
                    render={({ field }) => (
                      <FormItem className="flex items-center space-x-2">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                        <FormLabel className="text-sm font-normal">
                          Custom Role
                        </FormLabel>
                      </FormItem>
                    )}
                  />
                </div>
              </TabsContent>

              {/* Permissions Tab */}
              <TabsContent value="permissions" className="space-y-4">
                <div>
                  <h3 className="text-lg font-medium mb-4">Document Permissions</h3>
                  {loadingDoctypes ? (
                    <div className="flex justify-center py-4">
                      <LoadingSpinner size="sm" />
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {availableDoctypes.map((doctype) => (
                        <div key={doctype} className="border rounded p-3">
                          <h4 className="font-medium">{doctype}</h4>
                          <div className="mt-2 space-y-2">
                            <FormField
                              control={form.control as any}
                              name={`permissions.${doctype}.read`}
                              render={({ field }) => (
                                <FormItem className="flex items-center space-x-2">
                                  <FormControl>
                                    <Checkbox
                                      checked={field.value || false}
                                      onCheckedChange={field.onChange}
                                    />
                                  </FormControl>
                                  <FormLabel className="text-sm">Read</FormLabel>
                                </FormItem>
                              )}
                            />
                            <FormField
                              control={form.control as any}
                              name={`permissions.${doctype}.write`}
                              render={({ field }) => (
                                <FormItem className="flex items-center space-x-2">
                                  <FormControl>
                                    <Checkbox
                                      checked={field.value || false}
                                      onCheckedChange={field.onChange}
                                    />
                                  </FormControl>
                                  <FormLabel className="text-sm">Write</FormLabel>
                                </FormItem>
                              )}
                            />
                            <FormField
                              control={form.control as any}
                              name={`permissions.${doctype}.create`}
                              render={({ field }) => (
                                <FormItem className="flex items-center space-x-2">
                                  <FormControl>
                                    <Checkbox
                                      checked={field.value || false}
                                      onCheckedChange={field.onChange}
                                    />
                                  </FormControl>
                                  <FormLabel className="text-sm">Create</FormLabel>
                                </FormItem>
                              )}
                            />
                            <FormField
                              control={form.control as any}
                              name={`permissions.${doctype}.delete`}
                              render={({ field }) => (
                                <FormItem className="flex items-center space-x-2">
                                  <FormControl>
                                    <Checkbox
                                      checked={field.value || false}
                                      onCheckedChange={field.onChange}
                                    />
                                  </FormControl>
                                  <FormLabel className="text-sm">Delete</FormLabel>
                                </FormItem>
                              )}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </TabsContent>

              {/* UI Configuration Tab */}
              <TabsContent value="ui" className="space-y-4">
                <div>
                  <h3 className="text-lg font-medium mb-4">UI Settings</h3>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    <FormField
                      control={form.control as any}
                      name="search_bar"
                      render={({ field }) => (
                        <FormItem className="flex items-center space-x-2">
                          <FormControl>
                            <Checkbox
                              checked={field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                          <FormLabel className="text-sm">Search Bar</FormLabel>
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control as any}
                      name="notifications"
                      render={({ field }) => (
                        <FormItem className="flex items-center space-x-2">
                          <FormControl>
                            <Checkbox
                              checked={field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                          <FormLabel className="text-sm">Notifications</FormLabel>
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control as any}
                      name="list_sidebar"
                      render={({ field }) => (
                        <FormItem className="flex items-center space-x-2">
                          <FormControl>
                            <Checkbox
                              checked={field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                          <FormLabel className="text-sm">List Sidebar</FormLabel>
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control as any}
                      name="bulk_actions"
                      render={({ field }) => (
                        <FormItem className="flex items-center space-x-2">
                          <FormControl>
                            <Checkbox
                              checked={field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                          <FormLabel className="text-sm">Bulk Actions</FormLabel>
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control as any}
                      name="view_switcher"
                      render={({ field }) => (
                        <FormItem className="flex items-center space-x-2">
                          <FormControl>
                            <Checkbox
                              checked={field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                          <FormLabel className="text-sm">View Switcher</FormLabel>
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control as any}
                      name="form_sidebar"
                      render={({ field }) => (
                        <FormItem className="flex items-center space-x-2">
                          <FormControl>
                            <Checkbox
                              checked={field.value}
                              onCheckedChange={field.onChange}
                            />
                          </FormControl>
                          <FormLabel className="text-sm">Form Sidebar</FormLabel>
                        </FormItem>
                      )}
                    />
                  </div>
                </div>

                <div>
                  <h3 className="text-lg font-medium mb-4">Blocked Modules</h3>
                  {loadingModules ? (
                    <div className="flex justify-center py-4">
                      <LoadingSpinner size="sm" />
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                      {availableModules.map((module) => (
                        <FormField
                          key={module}
                          control={form.control as any}
                          name="blocked_modules"
                          render={({ field }) => (
                            <FormItem className="flex items-center space-x-2">
                              <FormControl>
                                <Checkbox
                                  checked={field.value?.includes(module)}
                                  onCheckedChange={(checked) => {
                                    const currentModules = field.value || [];
                                    if (checked) {
                                      field.onChange([...currentModules, module]);
                                    } else {
                                      field.onChange(currentModules.filter((m: string) => m !== module));
                                    }
                                  }}
                                />
                              </FormControl>
                              <FormLabel className="text-sm font-normal">
                                {module}
                              </FormLabel>
                            </FormItem>
                          )}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </TabsContent>
            </Tabs>

            <div className="flex justify-end space-x-2 pt-6 border-t">
              <Button
                type="button"
                variant="outline"
                onClick={onCancel}
                disabled={loading}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={loading}
              >
                {loading ? (
                  <LoadingSpinner size="sm" className="mr-2" />
                ) : null}
                {mode === 'create' ? 'Create Role' : 'Update Role'}
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
};
