import React, { useState, useEffect } from 'react';
import { User, Role } from '@/features/user-admin/types/user-admin.types';
import { userManagementApi } from '@/services/api/user-management.api';
import { roleManagementApi } from '@/services/api/role-management.api';
import { bulkOperationsApi } from '@/services/api/bulk-operations.api';
import { 
  Card, 
  CardHeader, 
  CardTitle, 
  CardContent,
  Button,
  Input,
  Label,
  Textarea,
  Switch,
  Badge,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  Alert,
  AlertDescription,
  LoadingSpinner,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableCell,
  TableBody,
  Checkbox,
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  Progress
} from '@/components/ui';
import { toast } from 'sonner';

/**
 * BulkEditor Component - Sprint 2 T2.9
 * Frontend Specialist Implementation
 * 
 * Editor masivo de usuarios y roles
 * UI para operaciones bulk con previsualización
 */
export const BulkEditor: React.FC = () => {
  // Estado del componente
  const [activeTab, setActiveTab] = useState<string>('users');
  const [loading, setLoading] = useState<boolean>(false);
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [operationType, setOperationType] = useState<string>('create');
  const [previewData, setPreviewData] = useState<any[]>([]);
  const [csvData, setCsvData] = useState<string>('');
  const [isPreviewDialogOpen, setIsPreviewDialogOpen] = useState<boolean>(false);
  const [isProgressDialogOpen, setIsProgressDialogOpen] = useState<boolean>(false);
  const [operationProgress, setOperationProgress] = useState<number>(0);
  const [operationResult, setOperationResult] = useState<any>(null);

  // Estado de operaciones
  const [userOperation, setUserOperation] = useState({
    type: 'create',
    data: [] as any[],
    options: {
      skipDuplicates: false,
      updateExisting: false,
      sendWelcomeEmail: false
    }
  });

  const [roleOperation, setRoleOperation] = useState({
    type: 'create',
    data: [] as any[],
    options: {
      skipDuplicates: false,
      updateExisting: false
    }
  });

  // Estado de filtros
  const [userFilters, setUserFilters] = useState<{
    enabled: boolean | undefined;
    user_type: string | undefined;
    roles: string[];
    search: string;
  }>({
    enabled: undefined,
    user_type: undefined,
    roles: [],
    search: ''
  });

  const [roleFilters, setRoleFilters] = useState<{
    disabled: boolean | undefined;
    is_custom: boolean | undefined;
  }>({
    disabled: undefined,
    is_custom: undefined
  });

  // Cargar datos iniciales
  useEffect(() => {
    loadUsers();
    loadRoles();
  }, []);

  /**
   * Cargar usuarios
   */
  const loadUsers = async () => {
    setLoading(true);
    try {
      const response = await userManagementApi.getUsers(userFilters);
      
      if (response.success) {
        // Transformar datos para tabla
        const tableData = response.data.map(user => ({
          ...user,
          selected: false
        }));
        setPreviewData(tableData);
      } else {
        toast.error('Error loading users');
      }
    } catch (error) {
      toast.error('Failed to load users');
      console.error('Error loading users:', error);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Cargar roles
   */
  const loadRoles = async () => {
    setLoading(true);
    try {
      const response = await roleManagementApi.getRoles(roleFilters);
      
      if (response.success) {
        // Transformar datos para tabla
        const tableData = response.data.map(role => ({
          ...role,
          selected: false
        }));
        setPreviewData(tableData);
      } else {
        toast.error('Error loading roles');
      }
    } catch (error) {
      toast.error('Failed to load roles');
      console.error('Error loading roles:', error);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Parsear CSV
   */
  const parseCSV = (csvString: string): any[] => {
    const lines = csvString.split('\n').filter(line => line.trim());
    if (lines.length === 0) return [];

    const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, ''));
    const data = [];

    for (let i = 1; i < lines.length; i++) {
      const values = lines[i].split(',').map(v => v.trim().replace(/"/g, ''));
      
      if (values.length === headers.length) {
        const row: any = {};
        headers.forEach((header, index) => {
          row[header] = values[index] || '';
        });
        data.push(row);
      }
    }

    return data;
  };

  /**
   * Previsualizar operación
   */
  const handlePreview = async () => {
    if (activeTab === 'users' && !csvData.trim()) {
      toast.error('Please enter CSV data for users');
      return;
    }

    if (activeTab === 'roles' && !csvData.trim()) {
      toast.error('Please enter CSV data for roles');
      return;
    }

    setLoading(true);
    try {
      const parsedData = parseCSV(csvData);
      
      if (parsedData.length === 0) {
        toast.error('No valid data found in CSV');
        return;
      }

      if (activeTab === 'users') {
        const response = await bulkOperationsApi.previewUserImport('csv', csvData);
        
        if (response.success) {
          setPreviewData(response.preview.sampleData);
          setIsPreviewDialogOpen(true);
        }
      } else if (activeTab === 'roles') {
        const response = await bulkOperationsApi.previewRoleImport('csv', csvData);
        
        if (response.success) {
          setPreviewData(response.preview.sampleData);
          setIsPreviewDialogOpen(true);
        }
      }

    } catch (error) {
      toast.error('Failed to preview data');
      console.error('Error previewing:', error);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Ejecutar operación masiva
   */
  const handleExecute = async () => {
    if (!csvData.trim()) {
      toast.error('Please enter CSV data');
      return;
    }

    setIsProgressDialogOpen(true);
    setOperationProgress(0);

    try {
      const parsedData = parseCSV(csvData);
      
      let result;
      if (activeTab === 'users') {
        result = await bulkOperationsApi.importUsers('csv', csvData, userOperation.options);
      } else if (activeTab === 'roles') {
        result = await bulkOperationsApi.importRoles('csv', csvData, roleOperation.options);
      }

      // Simular progreso
      for (let i = 0; i <= 100; i += 10) {
        setOperationProgress(i);
        await new Promise(resolve => setTimeout(resolve, 100));
      }

      setOperationResult(result);
      setIsProgressDialogOpen(false);

      if (result.success) {
        toast.success(`Operation completed successfully`);
        loadUsers();
        loadRoles();
      } else {
        toast.error('Operation completed with errors');
      }

    } catch (error) {
      toast.error('Failed to execute operation');
      console.error('Error executing:', error);
      setIsProgressDialogOpen(false);
    }
  };

  /**
   * Manejar selección de items
   */
  const handleItemSelection = (itemId: string, checked: boolean) => {
    if (checked) {
      setSelectedItems([...selectedItems, itemId]);
    } else {
      setSelectedItems(selectedItems.filter(id => id !== itemId));
    }
  };

  /**
   * Seleccionar todos los items
   */
  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedItems(previewData.map(item => item.name || item.email));
    } else {
      setSelectedItems([]);
    }
  };

  /**
   * Operación de usuarios
   */
  const handleUserOperation = async (operation: string) => {
    if (selectedItems.length === 0) {
      toast.error('Please select users to operate on');
      return;
    }

    setLoading(true);
    try {
      let result;
      
      switch (operation) {
        case 'enable':
          result = await bulkOperationsApi.bulkToggleUserStatus(selectedItems, true);
          break;
        case 'disable':
          result = await bulkOperationsApi.bulkToggleUserStatus(selectedItems, false);
          break;
        case 'delete':
          result = await bulkOperationsApi.bulkDeleteUsers(selectedItems);
          break;
        default:
          toast.error('Unknown operation');
          return;
      }

      if (result.success) {
        toast.success(`${operation} operation completed successfully`);
        setSelectedItems([]);
        loadUsers();
      } else {
        toast.error(`${operation} operation completed with errors`);
      }

    } catch (error) {
      toast.error(`Failed to ${operation} users`);
      console.error(`Error ${operation} users:`, error);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Operación de roles
   */
  const handleRoleOperation = async (operation: string) => {
    if (selectedItems.length === 0) {
      toast.error('Please select roles to operate on');
      return;
    }

    setLoading(true);
    try {
      let result;
      
      switch (operation) {
        case 'delete':
          result = await bulkOperationsApi.bulkDeleteRoles(selectedItems);
          break;
        default:
          toast.error('Unknown operation');
          return;
      }

      if (result.success) {
        toast.success(`${operation} operation completed successfully`);
        setSelectedItems([]);
        loadRoles();
      } else {
        toast.error(`${operation} operation completed with errors`);
      }

    } catch (error) {
      toast.error(`Failed to ${operation} roles`);
      console.error(`Error ${operation} roles:`, error);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Descargar template CSV
   */
  const handleDownloadTemplate = () => {
    let template = '';
    
    if (activeTab === 'users') {
      template = 'email,first_name,last_name,enabled,user_type,two_factor_auth,phone,mobile_no,gender,birth_date\n';
      template += 'john@frutossecos.local,John,Doe,true,System User,false,555-1234,555-5678,Male,1990-01-01\n';
      template += 'jane@frutossecos.local,Jane,Smith,true,System User,false,555-8765,555-4321,Female,1985-05-15\n';
    } else if (activeTab === 'roles') {
      template = 'name,disabled,desk_access,is_custom\n';
      template += 'Sales User,false,true,false\n';
      template += 'Sales Manager,false,true,false\n';
      template += 'Accounts User,false,true,false\n';
    }

    const blob = new Blob([template], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeTab}_template.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
    
    toast.info('Template downloaded');
  };

  /**
   * Generar CSV de datos actuales
   */
  const handleExportCurrent = async () => {
    try {
      let response;
      
      if (activeTab === 'users') {
        response = await userManagementApi.exportUsers('csv');
      } else if (activeTab === 'roles') {
        response = await roleManagementApi.exportRoles('csv');
      }

      if (response.success) {
        const blob = new Blob([response.data], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = response.filename;
        a.click();
        window.URL.revokeObjectURL(url);
        
        toast.success('Data exported successfully');
      }
    } catch (error) {
      toast.error('Failed to export data');
      console.error('Error exporting:', error);
    }
  };

  return (
    <div className="bulk-editor container mx-auto py-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Bulk Operations</h1>
        <p className="text-muted-foreground">
          Perform bulk operations on users and roles with import/export capabilities
        </p>
      </div>

      {/* Tabs principales */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="users">Users</TabsTrigger>
          <TabsTrigger value="roles">Roles</TabsTrigger>
        </TabsList>

        {/* Tab de usuarios */}
        <TabsContent value="users" className="space-y-4">
          {/* Import/Export Section */}
          <Card>
            <CardHeader>
              <CardTitle>Import/Export Users</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-4">
                <Button onClick={handleDownloadTemplate} variant="outline">
                  Download Template
                </Button>
                <Button onClick={handleExportCurrent} variant="outline">
                  Export Current
                </Button>
              </div>

              <div>
                <Label htmlFor="user-csv-data">CSV Data</Label>
                <Textarea
                  id="user-csv-data"
                  value={csvData}
                  onChange={(e) => setCsvData(e.target.value)}
                  placeholder="Paste CSV data or use template"
                  rows={8}
                  className="font-mono text-sm"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Format: email,first_name,last_name,enabled,user_type,two_factor_auth,phone,mobile_no,gender,birth_date
                </p>
              </div>

              <div className="flex gap-2">
                <Button onClick={handlePreview} disabled={loading}>
                  {loading ? <LoadingSpinner size="sm" /> : 'Preview'}
                </Button>
                <Button onClick={handleExecute} disabled={loading}>
                  {loading ? <LoadingSpinner size="sm" /> : 'Execute'}
                </Button>
              </div>

              {/* Opciones de importación */}
              <div className="space-y-2">
                <h4 className="text-sm font-medium">Import Options</h4>
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <Switch
                      id="skip-duplicates"
                      checked={userOperation.options.skipDuplicates}
                      onCheckedChange={(checked: boolean) => 
                        setUserOperation({
                          ...userOperation,
                          options: { ...userOperation.options, skipDuplicates: checked }
                        })
                      }
                    />
                    <Label htmlFor="skip-duplicates">Skip Duplicates</Label>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <Switch
                      id="update-existing"
                      checked={userOperation.options.updateExisting}
                      onCheckedChange={(checked: boolean) => 
                        setUserOperation({
                          ...userOperation,
                          options: { ...userOperation.options, updateExisting: checked }
                        })
                      }
                    />
                    <Label htmlFor="update-existing">Update Existing</Label>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <Switch
                      id="send-welcome"
                      checked={userOperation.options.sendWelcomeEmail}
                      onCheckedChange={(checked: boolean) => 
                        setUserOperation({
                          ...userOperation,
                          options: { ...userOperation.options, sendWelcomeEmail: checked }
                        })
                      }
                    />
                    <Label htmlFor="send-welcome">Send Welcome Email</Label>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Operaciones masivas */}
          <Card>
            <CardHeader>
              <CardTitle>Bulk User Operations</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <Button 
                  onClick={() => handleUserOperation('enable')}
                  disabled={selectedItems.length === 0 || loading}
                  variant="outline"
                >
                  Enable Selected
                </Button>
                <Button 
                  onClick={() => handleUserOperation('disable')}
                  disabled={selectedItems.length === 0 || loading}
                  variant="outline"
                >
                  Disable Selected
                </Button>
                <Button 
                  onClick={() => handleUserOperation('delete')}
                  disabled={selectedItems.length === 0 || loading}
                  variant="destructive"
                >
                  Delete Selected
                </Button>
              </div>

              {/* Filtros */}
              <div className="flex gap-4">
                <Select value={userFilters.enabled === true ? 'true' : userFilters.enabled === false ? 'false' : ''} onValueChange={(value: string) => 
                  setUserFilters({ ...userFilters, enabled: value === 'true' ? true : value === 'false' ? false : undefined })
                }>
                  <SelectTrigger className="w-32">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="true">Enabled</SelectItem>
                    <SelectItem value="undefined">All Types</SelectItem>
                    <SelectItem value="System User">System User</SelectItem>
                    <SelectItem value="Website User">Website User</SelectItem>
                  </SelectContent>
                </Select>

                <Button onClick={loadUsers} variant="outline">
                  Apply Filters
                </Button>
              </div>

              {/* Tabla de usuarios */}
              <div className="border rounded">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12">
                        <Checkbox
                          checked={selectedItems.length === previewData.length && previewData.length > 0}
                          onCheckedChange={handleSelectAll}
                        />
                      </TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {previewData.map((user) => (
                      <TableRow key={user.email}>
                        <TableCell>
                          <Checkbox
                            checked={selectedItems.includes(user.email)}
                            onCheckedChange={(checked: boolean) => handleItemSelection(user.email, checked)}
                          />
                        </TableCell>
                        <TableCell>{user.email}</TableCell>
                        <TableCell>{user.first_name} {user.last_name}</TableCell>
                        <TableCell>{user.user_type}</TableCell>
                        <TableCell>
                          <Badge variant={user.enabled ? 'default' : 'destructive'}>
                            {user.enabled ? 'Enabled' : 'Disabled'}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="text-sm text-muted-foreground">
                {selectedItems.length} of {previewData.length} selected
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab de roles */}
        <TabsContent value="roles" className="space-y-4">
          {/* Import/Export Section */}
          <Card>
            <CardHeader>
              <CardTitle>Import/Export Roles</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-4">
                <Button onClick={handleDownloadTemplate} variant="outline">
                  Download Template
                </Button>
                <Button onClick={handleExportCurrent} variant="outline">
                  Export Current
                </Button>
              </div>

              <div>
                <Label htmlFor="role-csv-data">CSV Data</Label>
                <Textarea
                  id="role-csv-data"
                  value={csvData}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setCsvData(e.target.value)}
                  placeholder="Paste CSV data or use template"
                  rows={8}
                  className="font-mono text-sm"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Format: name,disabled,desk_access,is_custom
                </p>
              </div>

              <div className="flex gap-2">
                <Button onClick={handlePreview} disabled={loading}>
                  {loading ? <LoadingSpinner size="sm" /> : 'Preview'}
                </Button>
                <Button onClick={handleExecute} disabled={loading}>
                  {loading ? <LoadingSpinner size="sm" /> : 'Execute'}
                </Button>
              </div>

              {/* Opciones de importación */}
              <div className="space-y-2">
                <h4 className="text-sm font-medium">Import Options</h4>
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <Switch
                      id="skip-duplicates-roles"
                      checked={roleOperation.options.skipDuplicates}
                      onCheckedChange={(checked: boolean) => 
                        setRoleOperation({
                          ...roleOperation,
                          options: { ...roleOperation.options, skipDuplicates: checked }
                        })
                      }
                    />
                    <Label htmlFor="skip-duplicates-roles">Skip Duplicates</Label>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <Switch
                      id="update-existing-roles"
                      checked={roleOperation.options.updateExisting}
                      onCheckedChange={(checked: boolean) => 
                        setRoleOperation({
                          ...roleOperation,
                          options: { ...roleOperation.options, updateExisting: checked }
                        })
                      }
                    />
                    <Label htmlFor="update-existing-roles">Update Existing</Label>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Operaciones masivas */}
          <Card>
            <CardHeader>
              <CardTitle>Bulk Role Operations</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <Button 
                  onClick={() => handleRoleOperation('delete')}
                  disabled={selectedItems.length === 0 || loading}
                  variant="destructive"
                >
                  Delete Selected
                </Button>
              </div>

              {/* Filtros */}
              <div className="flex gap-4">
                <Select value={roleFilters.disabled === true ? 'true' : roleFilters.disabled === false ? 'false' : ''} onValueChange={(value: string) => 
                  setRoleFilters({ ...roleFilters, disabled: value === 'true' ? true : value === 'false' ? false : undefined })
                }>
                  <SelectTrigger className="w-32">
                    <SelectValue placeholder="Status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="true">Disabled</SelectItem>
                    <SelectItem value="false">Enabled</SelectItem>
                    <SelectItem value="undefined">All</SelectItem>
                  </SelectContent>
                </Select>

                <Select value={roleFilters.is_custom === true ? 'true' : roleFilters.is_custom === false ? 'false' : ''} onValueChange={(value: string) => 
                  setRoleFilters({ ...roleFilters, is_custom: value === 'true' ? true : value === 'false' ? false : undefined })
                }>
                  <SelectTrigger className="w-32">
                    <SelectValue placeholder="Type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="true">Custom</SelectItem>
                    <SelectItem value="false">Standard</SelectItem>
                    <SelectItem value="undefined">All</SelectItem>
                  </SelectContent>
                </Select>

                <Button onClick={loadRoles} variant="outline">
                  Apply Filters
                </Button>
              </div>

              {/* Tabla de roles */}
              <div className="border rounded">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12">
                        <Checkbox
                          checked={selectedItems.length === previewData.length && previewData.length > 0}
                          onCheckedChange={handleSelectAll}
                        />
                      </TableHead>
                      <TableHead>Name</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {previewData.map((role) => (
                      <TableRow key={role.name}>
                        <TableCell>
                          <Checkbox
                            checked={selectedItems.includes(role.name)}
                            onCheckedChange={(checked: boolean) => handleItemSelection(role.name, checked)}
                          />
                        </TableCell>
                        <TableCell>{role.name}</TableCell>
                        <TableCell>
                          <Badge variant={role.is_custom ? 'default' : 'secondary'}>
                            {role.is_custom ? 'Custom' : 'Standard'}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant={role.disabled ? 'destructive' : 'default'}>
                            {role.disabled ? 'Disabled' : 'Enabled'}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="text-sm text-muted-foreground">
                {selectedItems.length} of {previewData.length} selected
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Dialog de previsualización */}
      <Dialog open={isPreviewDialogOpen} onOpenChange={setIsPreviewDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Preview Operation</DialogTitle>
            <DialogDescription>
              Review the data before executing the bulk operation
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="border rounded">
              <Table>
                <TableHeader>
                  <TableRow>
                    {activeTab === 'users' ? (
                      <>
                        <TableHead>Email</TableHead>
                        <TableHead>Name</TableHead>
                        <TableHead>Type</TableHead>
                      </>
                    ) : (
                      <>
                        <TableHead>Name</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Status</TableHead>
                      </>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {previewData.slice(0, 10).map((item, index) => (
                    <TableRow key={index}>
                      {activeTab === 'users' ? (
                        <>
                          <TableCell>{item.email}</TableCell>
                          <TableCell>{item.first_name} {item.last_name}</TableCell>
                          <TableCell>{item.user_type}</TableCell>
                        </>
                      ) : (
                        <>
                          <TableCell>{item.name}</TableCell>
                          <TableCell>
                            <Badge variant={item.is_custom ? 'default' : 'secondary'}>
                              {item.is_custom ? 'Custom' : 'Standard'}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant={item.disabled ? 'destructive' : 'default'}>
                              {item.disabled ? 'Disabled' : 'Enabled'}
                            </Badge>
                          </TableCell>
                        </>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {previewData.length > 10 && (
              <p className="text-sm text-muted-foreground">
                Showing 10 of {previewData.length} records
              </p>
            )}

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setIsPreviewDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={() => {
                setIsPreviewDialogOpen(false);
                handleExecute();
              }}>
                Execute Operation
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog de progreso */}
      <Dialog open={isProgressDialogOpen} onOpenChange={setIsProgressDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Executing Operation</DialogTitle>
            <DialogDescription>
              Please wait while the bulk operation is being processed
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <Progress value={operationProgress} className="w-full" />
            <div className="text-center text-sm">
              {operationProgress}% Complete
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default BulkEditor;
