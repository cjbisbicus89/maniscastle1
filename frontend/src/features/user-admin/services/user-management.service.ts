// User Management Service - ERP Frutos Secos
// API integration with ERPNext v15.33.0 via BFF

import { 
  User, 
  UserFilters, 
  UserFormData, 
  ApiResponse, 
  PaginatedResponse,
  HasRole,
  UserPermission,
  ValidationResult,
  UserManagementError
} from '../types/user.types';
import { fetchClient } from '@/lib/api/fetch-client';

class UserManagementService {
  private apiVersion = '/api/v1';

  // Error mapping from ERPNext to frontend
  private mapError(error: any): UserManagementError {
    const errorMap: Record<string, UserManagementError> = {
      'Email Already Exists': {
        code: 'EMAIL_EXISTS',
        message: 'Este email ya está registrado',
        field: 'email',
        action: 'TRY_DIFFERENT_EMAIL'
      },
      'Username Already Exists': {
        code: 'USERNAME_EXISTS',
        message: 'Este username no está disponible',
        field: 'username',
        action: 'TRY_DIFFERENT_USERNAME'
      },
      'Permission Denied': {
        code: 'PERMISSION_DENIED',
        message: 'No tienes permisos para esta acción',
        action: 'CONTACT_ADMIN'
      },
      'User not found': {
        code: 'USER_NOT_FOUND',
        message: 'Usuario no encontrado',
        action: 'CHECK_USER_ID'
      },
      'Invalid email': {
        code: 'INVALID_EMAIL',
        message: 'El email no es válido',
        field: 'email',
        action: 'FIX_EMAIL_FORMAT'
      },
      'Password reset token expired': {
        code: 'TOKEN_EXPIRED',
        message: 'El token de reseteo ha expirado',
        action: 'REQUEST_NEW_TOKEN'
      }
    };

    const errorMessage = error?.message || error?.error || 'Unknown error';
    return errorMap[errorMessage] || {
      code: 'UNKNOWN_ERROR',
      message: errorMessage,
      action: 'CONTACT_SUPPORT'
    };
  }

  // Generic API request handler
  private async apiRequest<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    try {
      const fullEndpoint = endpoint.startsWith('/') ? `${this.apiVersion}${endpoint}` : `${this.apiVersion}/${endpoint}`;
      return await fetchClient<T>(fullEndpoint, options);
    } catch (error) {
      console.error('API Request Error:', error);
      throw this.mapError(error);
    }
  }

  // Validate user data before sending to API
  private validateUserData(userData: UserFormData): ValidationResult {
    const errors: any[] = [];

    // Email validation
    if (!userData.email) {
      errors.push({
        field: 'email',
        message: 'Email es requerido',
        code: 'EMAIL_REQUIRED'
      });
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(userData.email)) {
      errors.push({
        field: 'email',
        message: 'Email no es válido',
        code: 'INVALID_EMAIL_FORMAT'
      });
    }

    // First name validation
    if (!userData.firstName || userData.firstName.trim().length < 2) {
      errors.push({
        field: 'firstName',
        message: 'Nombre debe tener al menos 2 caracteres',
        code: 'FIRST_NAME_TOO_SHORT'
      });
    }

    // Username validation (if provided)
    if (userData.username) {
      if (userData.username.length < 3) {
        errors.push({
          field: 'username',
          message: 'Username debe tener al menos 3 caracteres',
          code: 'USERNAME_TOO_SHORT'
        });
      }
      if (!/^[a-zA-Z0-9_]+$/.test(userData.username)) {
        errors.push({
          field: 'username',
          message: 'Username solo puede contener letras, números y guiones bajos',
          code: 'INVALID_USERNAME_FORMAT'
        });
      }
    }

    // Phone validation (if provided)
    if (userData.phone && !/^[+]?[\d\s\-\(\)]+$/.test(userData.phone)) {
      errors.push({
        field: 'phone',
        message: 'Teléfono no es válido',
        code: 'INVALID_PHONE_FORMAT'
      });
    }

    // Mobile validation (if provided)
    if (userData.mobileNo && !/^[+]?[\d\s\-\(\)]+$/.test(userData.mobileNo)) {
      errors.push({
        field: 'mobileNo',
        message: 'Móvil no es válido',
        code: 'INVALID_MOBILE_FORMAT'
      });
    }

    // IP restriction validation (if provided)
    if (userData.restrictIp) {
      const ips = userData.restrictIp.split(',').map(ip => ip.trim());
      for (const ip of ips) {
        if (!/^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/.test(ip)) {
          errors.push({
            field: 'restrictIp',
            message: `IP "${ip}" no es válida`,
            code: 'INVALID_IP_FORMAT'
          });
        }
      }
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  // Transform frontend data to ERPNext format
  private transformUserToERPNext(userData: UserFormData): any {
    return {
      email: userData.email,
      first_name: userData.firstName,
      last_name: userData.lastName || '',
      username: userData.username || '',
      user_type: userData.userType,
      language: userData.language || '',
      time_zone: userData.timeZone || '',
      phone: userData.phone || '',
      mobile_no: userData.mobileNo || '',
      gender: userData.gender || '',
      birth_date: userData.birthDate || '',
      bio: userData.bio || '',
      location: userData.location || '',
      simultaneous_sessions: userData.simultaneousSessions || 1,
      restrict_ip: userData.restrictIp || '',
      login_after: userData.loginAfter || '',
      login_before: userData.loginBefore || '',
      bypass_restrict_ip_check_if_2fa: userData.bypassRestrictIpCheckIf2fa || false,
      role_profile_name: userData.roleProfileName || '',
      module_profile: userData.moduleProfile || '',
      roles: userData.roles?.map(role => ({ role })) || []
    };
  }

  // Transform ERPNext data to frontend format
  private transformUserFromERPNext(erpUser: any): User {
    return {
      id: erpUser.name,
      email: erpUser.email,
      firstName: erpUser.first_name,
      lastName: erpUser.last_name || undefined,
      fullName: erpUser.full_name,
      username: erpUser.username || undefined,
      userType: erpUser.user_type,
      isActive: !!erpUser.enabled,
      roleProfileName: erpUser.role_profile_name || undefined,
      moduleProfile: erpUser.module_profile || undefined,
      userImage: erpUser.user_image || undefined,
      language: erpUser.language || undefined,
      timeZone: erpUser.time_zone || undefined,
      phone: erpUser.phone || undefined,
      mobileNo: erpUser.mobile_no || undefined,
      gender: erpUser.gender || undefined,
      birthDate: erpUser.birth_date || undefined,
      bio: erpUser.bio || undefined,
      location: erpUser.location || undefined,
      simultaneousSessions: erpUser.simultaneous_sessions || undefined,
      restrictIp: erpUser.restrict_ip || undefined,
      loginAfter: erpUser.login_after || undefined,
      loginBefore: erpUser.login_before || undefined,
      bypassRestrictIpCheckIf2fa: erpUser.bypass_restrict_ip_check_if_2fa || undefined,
      lastActive: erpUser.last_active || undefined,
      lastLogin: erpUser.last_login || undefined,
      lastIp: erpUser.last_ip || undefined,
      roles: erpUser.roles || [],
      userEmails: erpUser.user_emails || [],
      socialLogins: erpUser.social_logins || [],
      userPermissions: erpUser.user_permissions || [],
      creation: erpUser.creation,
      modified: erpUser.modified
    };
  }

  // API Methods

  async getUsers(filters?: UserFilters): Promise<ApiResponse<PaginatedResponse<User>>> {
    const params = new URLSearchParams();
    
    if (filters?.enabled !== undefined) params.append('enabled', filters.enabled.toString());
    if (filters?.userType) params.append('user_type', filters.userType);
    if (filters?.roleProfile) params.append('role_profile', filters.roleProfile);
    if (filters?.lastLoginAfter) params.append('last_login_after', filters.lastLoginAfter);
    if (filters?.lastLoginBefore) params.append('last_login_before', filters.lastLoginBefore);
    if (filters?.lastActiveAfter) params.append('last_active_after', filters.lastActiveAfter);
    if (filters?.lastActiveBefore) params.append('last_active_before', filters.lastActiveBefore);
    if (filters?.search) params.append('search', filters.search);

    const endpoint = `/users${params.toString() ? `?${params.toString()}` : ''}`;
    const response = await this.apiRequest<PaginatedResponse<any>>(endpoint);
    
    // Transform data
    if (response.success && response.data) {
      response.data = {
        ...response.data,
        data: response.data.data.map(user => this.transformUserFromERPNext(user))
      };
    }

    return response;
  }

  async getUser(id: string): Promise<ApiResponse<User>> {
    const response = await this.apiRequest<any>(`/users/${id}`);
    
    if (response.success && response.data) {
      response.data = this.transformUserFromERPNext(response.data);
    }

    return response;
  }

  async createUser(userData: UserFormData): Promise<ApiResponse<User>> {
    // Validate data
    const validation = this.validateUserData(userData);
    if (!validation.isValid) {
      throw {
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        field: validation.errors[0]?.field,
        details: validation.errors
      };
    }

    // Transform and send
    const erpnextData = this.transformUserToERPNext(userData);
    const response = await this.apiRequest<any>('/users', {
      method: 'POST',
      body: JSON.stringify(erpnextData),
    });

    if (response.success && response.data) {
      response.data = this.transformUserFromERPNext(response.data);
    }

    return response;
  }

  async updateUser(id: string, userData: UserFormData): Promise<ApiResponse<User>> {
    // Validate data
    const validation = this.validateUserData(userData);
    if (!validation.isValid) {
      throw {
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        field: validation.errors[0]?.field,
        details: validation.errors
      };
    }

    // Transform and send
    const erpnextData = this.transformUserToERPNext(userData);
    const response = await this.apiRequest<any>(`/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(erpnextData),
    });

    if (response.success && response.data) {
      response.data = this.transformUserFromERPNext(response.data);
    }

    return response;
  }

  async deleteUser(id: string): Promise<ApiResponse<void>> {
    return this.apiRequest<void>(`/users/${id}`, {
      method: 'DELETE',
    });
  }

  async enableUser(id: string): Promise<ApiResponse<User>> {
    const response = await this.apiRequest<any>(`/users/${id}/enable`, {
      method: 'POST',
    });

    if (response.success && response.data) {
      response.data = this.transformUserFromERPNext(response.data);
    }

    return response;
  }

  async disableUser(id: string): Promise<ApiResponse<User>> {
    const response = await this.apiRequest<any>(`/users/${id}/disable`, {
      method: 'POST',
    });

    if (response.success && response.data) {
      response.data = this.transformUserFromERPNext(response.data);
    }

    return response;
  }

  async resetPassword(id: string): Promise<ApiResponse<{ message: string }>> {
    return this.apiRequest<{ message: string }>(`/users/${id}/reset-password`, {
      method: 'POST',
    });
  }

  async getUserRoles(id: string): Promise<ApiResponse<HasRole[]>> {
    const response = await this.apiRequest<HasRole[]>(`/users/${id}/roles`);
    
    if (response.success && response.data) {
      // Mantener el tipo HasRole[] sin transformar
    }

    return response;
  }

  async assignRole(id: string, role: string): Promise<ApiResponse<void>> {
    return this.apiRequest<void>(`/users/${id}/roles`, {
      method: 'POST',
      body: JSON.stringify({ role }),
    });
  }

  async removeRole(id: string, role: string): Promise<ApiResponse<void>> {
    return this.apiRequest<void>(`/users/${id}/roles/${role}`, {
      method: 'DELETE',
    });
  }

  async checkEmailAvailability(email: string): Promise<ApiResponse<{ available: boolean }>> {
    return this.apiRequest<{ available: boolean }>(`/users/check-email?email=${encodeURIComponent(email)}`);
  }

  async checkUsernameAvailability(username: string): Promise<ApiResponse<{ available: boolean }>> {
    return this.apiRequest<{ available: boolean }>(`/users/check-username?username=${encodeURIComponent(username)}`);
  }

  async bulkImportUsers(users: UserFormData[]): Promise<ApiResponse<{ 
    success: number; 
    failed: number; 
    errors: any[] 
  }>> {
    const validatedUsers = users.map(userData => {
      const validation = this.validateUserData(userData);
      return {
        data: this.transformUserToERPNext(userData),
        validation,
        original: userData
      };
    });

    const invalidUsers = validatedUsers.filter(u => !u.validation.isValid);
    if (invalidUsers.length > 0) {
      throw {
        code: 'BULK_VALIDATION_ERROR',
        message: `${invalidUsers.length} usuarios tienen errores de validación`,
        details: invalidUsers.map(u => ({
          email: u.original.email,
          errors: u.validation.errors
        }))
      };
    }

    return this.apiRequest('/users/bulk-import', {
      method: 'POST',
      body: JSON.stringify({
        users: validatedUsers.map(u => u.data)
      }),
    });
  }

  async exportUsers(filters?: UserFilters): Promise<ApiResponse<{ url: string }>> {
    const params = new URLSearchParams();
    
    if (filters?.enabled !== undefined) params.append('enabled', filters.enabled.toString());
    if (filters?.userType) params.append('user_type', filters.userType);
    if (filters?.roleProfile) params.append('role_profile', filters.roleProfile);
    if (filters?.search) params.append('search', filters.search);

    return this.apiRequest<{ url: string }>(`/users/export${params.toString() ? `?${params.toString()}` : ''}`);
  }
}

export default new UserManagementService();
