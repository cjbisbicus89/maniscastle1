import { 
  UserType,
  UserTypeFilters,
  ApiResponse
} from '@/types/user.types';

// Mock data para desarrollo - en producción esto se conectaría al BFF
const mockUserTypes: UserType[] = [
  {
    name: 'System User',
    is_standard: true,
    role: 'System Manager',
    creation: '2026-01-01 10:00:00',
    modified: '2026-01-01 10:00:00',
    owner: 'Administrator',
    modified_by: 'Administrator'
  },
  {
    name: 'Website User',
    is_standard: true,
    role: 'Guest',
    creation: '2026-01-01 10:00:00',
    modified: '2026-01-01 10:00:00',
    owner: 'Administrator',
    modified_by: 'Administrator'
  },
  {
    name: 'System Manager',
    is_standard: true,
    role: 'System Manager',
    creation: '2026-01-01 10:00:00',
    modified: '2026-01-01 10:00:00',
    owner: 'Administrator',
    modified_by: 'Administrator'
  },
  {
    name: 'Sales User',
    is_standard: false,
    role: 'Sales User',
    creation: '2026-01-02 10:00:00',
    modified: '2026-01-02 10:00:00',
    owner: 'admin@frutossecos.local',
    modified_by: 'admin@frutossecos.local'
  },
  {
    name: 'Sales Manager',
    is_standard: false,
    role: 'Sales Manager',
    creation: '2026-01-02 11:00:00',
    modified: '2026-01-02 11:00:00',
    owner: 'admin@frutossecos.local',
    modified_by: 'admin@frutossecos.local'
  }
];

// User Type Management API
export const userTypeManagementApi = {
  async getUserTypes(filters?: UserTypeFilters): Promise<ApiResponse<UserType[]>> {
    // Simular delay de red
    await new Promise(resolve => setTimeout(resolve, 500));
    
    let filteredTypes = [...mockUserTypes];
    
    // Aplicar filtros
    if (filters?.search) {
      const searchLower = filters.search.toLowerCase();
      filteredTypes = filteredTypes.filter(type =>
        type.name.toLowerCase().includes(searchLower) ||
        (type.role && type.role.toLowerCase().includes(searchLower))
      );
    }
    
    if (filters?.is_standard !== undefined) {
      filteredTypes = filteredTypes.filter(type => type.is_standard === filters.is_standard);
    }
    
    // Aplicar paginación
    const limit = filters?.limit || 100;
    const offset = filters?.offset || 0;
    const paginatedTypes = filteredTypes.slice(offset, offset + limit);
    
    return { 
      data: paginatedTypes, 
      total: filteredTypes.length 
    };
  },

  async getUserType(name: string): Promise<ApiResponse<UserType>> {
    await new Promise(resolve => setTimeout(resolve, 300));
    
    const userType = mockUserTypes.find(type => type.name === name);
    if (!userType) {
      throw new Error(`User type ${name} not found`);
    }
    
    return { data: userType };
  },

  async createUserType(userType: Partial<UserType>): Promise<UserType> {
    await new Promise(resolve => setTimeout(resolve, 300));
    
    const newUserType: UserType = {
      name: userType.name!,
      is_standard: userType.is_standard || false,
      role: userType.role,
      creation: new Date().toISOString(),
      modified: new Date().toISOString(),
      owner: 'system',
      modified_by: 'system'
    };
    
    mockUserTypes.push(newUserType);
    return newUserType;
  },

  async updateUserType(name: string, updates: Partial<UserType>): Promise<UserType> {
    await new Promise(resolve => setTimeout(resolve, 300));
    
    const index = mockUserTypes.findIndex(type => type.name === name);
    if (index === -1) {
      throw new Error(`User type ${name} not found`);
    }
    
    // No permitir modificar tipos estándar
    if (mockUserTypes[index].is_standard) {
      throw new Error('Cannot modify standard user types');
    }
    
    mockUserTypes[index] = {
      ...mockUserTypes[index],
      ...updates,
      modified: new Date().toISOString(),
      modified_by: 'system'
    };
    
    return mockUserTypes[index];
  },

  async deleteUserType(name: string): Promise<void> {
    await new Promise(resolve => setTimeout(resolve, 200));
    
    const index = mockUserTypes.findIndex(type => type.name === name);
    if (index === -1) {
      throw new Error(`User type ${name} not found`);
    }
    
    // No permitir eliminar tipos estándar
    if (mockUserTypes[index].is_standard) {
      throw new Error('Cannot delete standard user types');
    }
    
    mockUserTypes.splice(index, 1);
  }
};
