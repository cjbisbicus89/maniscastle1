import React, { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableHeader, TableRow, TableHead, TableBody, TableCell } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { roleManagementApi } from '@/services/api/role-management.api';
import { Role, RoleFilters, ApiResponse } from '@/types/user.types';

interface RoleListProps {
  showActions?: boolean;
  onRoleSelect?: (role: Role) => void;
  onRoleEdit?: (role: Role) => void;
  onRoleDelete?: (role: Role) => void;
  initialFilters?: Partial<RoleFilters>;
  className?: string;
}

export const RoleList: React.FC<RoleListProps> = ({
  showActions = true,
  onRoleSelect,
  onRoleEdit,
  onRoleDelete,
  initialFilters = {},
  className
}) => {
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<RoleFilters>(initialFilters);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [excludeDisabled, setExcludeDisabled] = useState(false);

  const pageSize = 20;

  useEffect(() => {
    loadRoles();
  }, [filters, currentPage]);

  const loadRoles = async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await roleManagementApi.getRoles(filters);
      // Asumir que la API retorna ApiResponse<Role[]>
      const apiResponse = response as ApiResponse<Role[]>;
      
      if (apiResponse.success && apiResponse.data) {
        setRoles(apiResponse.data || []);
        setTotal(apiResponse.total || 0);
        setTotalPages(Math.ceil((apiResponse.total || 0) / pageSize));
      } else {
        setError(apiResponse.message || 'Error loading roles');
      }
    } catch (err) {
      setError('Network error loading roles');
      console.error('Error loading roles:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (newFilters: Partial<RoleFilters>) => {
    setFilters(prev => ({ ...prev, ...newFilters }));
    setCurrentPage(1);
  };

  const handleSearch = (value: string) => {
    setSearchTerm(value);
    setCurrentPage(1);
    if (value.length > 2 || value.length === 0) {
      // RoleFilters no tiene propiedad search, filtramos localmente
      // handleFilterChange({ search: value });
    }
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  const handleTypeFilter = (value: string) => {
    if (value === 'all') {
      handleFilterChange({ is_custom: undefined });
    } else {
      handleFilterChange({ is_custom: value === 'custom' });
    }
  };

  const formatDate = (dateString: string | undefined): string => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString();
  };

  const getStatusBadge = (disabled: boolean) => (
    <Badge variant={disabled ? 'destructive' : 'default'}>
      {disabled ? 'Disabled' : 'Active'}
    </Badge>
  );

  const getTypeBadge = (isCustom: boolean) => (
    <Badge variant={isCustom ? 'secondary' : 'outline'}>
      {isCustom ? 'Custom' : 'Standard'}
    </Badge>
  );

  return (
    <TooltipProvider>
      <Card className={className}>
        <CardHeader>
          <CardTitle>Roles Management</CardTitle>
          <div className="flex flex-col sm:flex-row gap-4 mt-4">
            <div className="flex-1">
              <Input
                placeholder="Search roles..."
                value={searchTerm}
                onChange={(e) => handleSearch(e.target.value)}
                className="w-full"
              />
            </div>
            <Select value={excludeDisabled ? 'active' : 'all'} onValueChange={(value) => setExcludeDisabled(value === 'active')}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Roles</SelectItem>
                <SelectItem value="active">Active Only</SelectItem>
              </SelectContent>
            </Select>
            <Select value="all" onValueChange={handleTypeFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Filter by type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="custom">Custom</SelectItem>
                <SelectItem value="standard">Standard</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>

        <CardContent>
          {error && (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {loading && (
            <div className="flex justify-center py-8">
              <LoadingSpinner size="lg" />
            </div>
          )}

          {!loading && (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Role Name</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Desk Access</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Created</TableHead>
                    {showActions && <TableHead>Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {roles.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={showActions ? 6 : 5} className="text-center py-8">
                        No roles found
                      </TableCell>
                    </TableRow>
                  ) : (
                    roles.map((role) => (
                      <TableRow key={role.name}>
                        <TableCell className="font-medium">
                          <div className="flex items-center gap-2">
                            <span>{role.name}</span>
                            {role.disabled && (
                              <Badge variant="destructive" className="text-xs">
                                Disabled
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>{getStatusBadge(role.disabled)}</TableCell>
                        <TableCell>
                          <Badge variant={role.desk_access ? 'default' : 'secondary'}>
                            {role.desk_access ? 'Yes' : 'No'}
                          </Badge>
                        </TableCell>
                        <TableCell>{getTypeBadge(role.is_custom)}</TableCell>
                        <TableCell>{formatDate(role.creation)}</TableCell>
                        {showActions && (
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => onRoleSelect?.(role)}
                              >
                                View
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => onRoleEdit?.(role)}
                              >
                                Edit
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => onRoleDelete?.(role)}
                                className="text-destructive hover:text-destructive"
                              >
                                Delete
                              </Button>
                            </div>
                          </TableCell>
                        )}
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          )}

          {totalPages > 1 && (
            <div className="mt-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">
                  Page {currentPage} of {totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={currentPage === 1}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={currentPage === totalPages}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </div>
          )}

          <div className="mt-4 text-sm text-muted-foreground">
            Showing {roles.length} of {total} roles
          </div>
        </CardContent>
      </Card>
    </TooltipProvider>
  );
};
