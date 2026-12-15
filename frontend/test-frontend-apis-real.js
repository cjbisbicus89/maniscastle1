// Test script para probar endpoints del frontend usando sus APIs
// Este script simula el uso real de las APIs del frontend

// Simular entorno del frontend
const BFF_BASE_URL = 'http://localhost:3000';

// Importar y usar las APIs del frontend
class BffClient {
  constructor(baseURL) {
    this.baseURL = baseURL;
  }

  getAuthHeaders() {
    const token = 'simulated_token'; // Simular token
    return token ? { 'Authorization': `Bearer ${token}` } : {};
  }

  async request(endpoint, options = {}) {
    const url = `${this.baseURL}${endpoint}`;
    const headers = {
      'Content-Type': 'application/json',
      ...this.getAuthHeaders(),
      ...options.headers,
    };

    try {
      const response = await fetch(url, {
        headers,
        ...options,
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error(`BFF API Error for ${endpoint}:`, error);
      throw error;
    }
  }

  async get(endpoint) {
    return this.request(endpoint, { method: 'GET' });
  }

  async post(endpoint, data) {
    return this.request(endpoint, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }
}

// Simular APIs del frontend
const bffClient = new BffClient(BFF_BASE_URL);

// User Management API (como en user-management.api.ts)
const userManagementApi = {
  async getUsers(filters) {
    const params = new URLSearchParams();
    if (filters?.enabled !== undefined) params.append('enabled', filters.enabled.toString());
    if (filters?.limit) params.append('limit', filters.limit.toString());
    if (filters?.offset) params.append('offset', filters.offset.toString());

    const endpoint = `/api/v1/users${params.toString() ? `?${params.toString()}` : ''}`;
    return bffClient.get(endpoint);
  },

  async getUser(email) {
    return bffClient.get(`/api/v1/users/${email}`);
  },

  async getUserRoles(email) {
    return bffClient.get(`/api/v1/users/${email}/roles`);
  }
};

// Menu Management API (como en menu-management.api.ts)
const menuManagementApi = {
  async getModules() {
    return bffClient.get('/api/v1/menu/modules');
  },

  async getPages() {
    return bffClient.get('/api/v1/menu/pages');
  },

  async getReports() {
    return bffClient.get('/api/v1/menu/reports');
  },

  async getEffectiveMenuForUser(userEmail) {
    return bffClient.get(`/api/v1/menu/effective/${userEmail}`);
  }
};

// Permission Management API (como en permission-management.api.ts)
const permissionManagementApi = {
  async checkPermission(user, doctype, permission) {
    const params = new URLSearchParams({ user, doctype, permission });
    return bffClient.get(`/api/v1/permissions/check?${params.toString()}`);
  },

  async getPermissionMatrix() {
    return bffClient.get('/api/v1/permissions/matrix');
  }
};

// Audit API (como en audit.api.ts)
const auditApi = {
  async getActivityLogs(filters) {
    const searchParams = new URLSearchParams();
    if (filters?.limit) searchParams.set('limit', filters.limit.toString());
    if (filters?.offset) searchParams.set('offset', filters.offset.toString());

    const url = `${BFF_BASE_URL}/api/v1/audit/activity?${searchParams.toString()}`;
    
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer simulated_token`,
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch activity logs: ${response.statusText}`);
    }

    return response.json();
  },

  async getAccessLogs(filters) {
    const searchParams = new URLSearchParams();
    if (filters?.limit) searchParams.set('limit', filters.limit.toString());
    if (filters?.offset) searchParams.set('offset', filters.offset.toString());

    const url = `${BFF_BASE_URL}/api/v1/audit/access?${searchParams.toString()}`;
    
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer simulated_token`,
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch access logs: ${response.statusText}`);
    }

    return response.json();
  },

  async getSharedDocuments(filters) {
    const searchParams = new URLSearchParams();
    if (filters?.limit) searchParams.set('limit', filters.limit.toString());
    if (filters?.offset) searchParams.set('offset', filters.offset.toString());

    const url = `${BFF_BASE_URL}/api/v1/audit/shares?${searchParams.toString()}`;
    
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer simulated_token`,
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch shared documents: ${response.statusText}`);
    }

    return response.json();
  }
};

// Función para probar las APIs del frontend
async function testFrontendAPIs() {
  console.log('=== PRUEBAS DE ENDPOINTS DEL FRONTEND ===');
  
  // Primero obtener token real
  try {
    const loginResponse = await bffClient.post('/auth/login', {
      email: 'Administrator',
      password: 'admin'
    });
    
    if (loginResponse.success && loginResponse.data.accessToken) {
      const realToken = loginResponse.data.accessToken;
      
      // Actualizar BffClient con token real
      bffClient.getAuthHeaders = () => ({ 'Authorization': `Bearer ${realToken}` });
      
      // Actualizar auditApi con token real
      const auditApiWithToken = {
        async getActivityLogs(filters) {
          const searchParams = new URLSearchParams();
          if (filters?.limit) searchParams.set('limit', filters.limit.toString());
          if (filters?.offset) searchParams.set('offset', filters.offset.toString());

          const url = `${BFF_BASE_URL}/api/v1/audit/activity?${searchParams.toString()}`;
          
          const response = await fetch(url, {
            method: 'GET',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${realToken}`,
            },
          });

          if (!response.ok) {
            throw new Error(`Failed to fetch activity logs: ${response.statusText}`);
          }

          return response.json();
        },

        async getAccessLogs(filters) {
          const searchParams = new URLSearchParams();
          if (filters?.limit) searchParams.set('limit', filters.limit.toString());
          if (filters?.offset) searchParams.set('offset', filters.offset.toString());

          const url = `${BFF_BASE_URL}/api/v1/audit/access?${searchParams.toString()}`;
          
          const response = await fetch(url, {
            method: 'GET',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${realToken}`,
            },
          });

          if (!response.ok) {
            throw new Error(`Failed to fetch access logs: ${response.statusText}`);
          }

          return response.json();
        },

        async getSharedDocuments(filters) {
          const searchParams = new URLSearchParams();
          if (filters?.limit) searchParams.set('limit', filters.limit.toString());
          if (filters?.offset) searchParams.set('offset', filters.offset.toString());

          const url = `${BFF_BASE_URL}/api/v1/audit/shares?${searchParams.toString()}`;
          
          const response = await fetch(url, {
            method: 'GET',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${realToken}`,
            },
          });

          if (!response.ok) {
            throw new Error(`Failed to fetch shared documents: ${response.statusText}`);
          }

          return response.json();
        }
      };

      console.log('Login exitoso, token obtenido');
      
      // Probar User Management API
      console.log('\n--- User Management API ---');
      try {
        const usersResponse = await userManagementApi.getUsers({ limit: 10 });
        console.log('getUsers():', usersResponse.success ? 'OK' : 'FAIL', `- Usuarios: ${usersResponse.data?.length || 0}`);
      } catch (error) {
        console.log('getUsers(): FAIL -', error.message);
      }

      try {
        const userResponse = await userManagementApi.getUser('Administrator');
        console.log('getUser():', userResponse.success ? 'OK' : 'FAIL', `- Email: ${userResponse.data?.email || 'N/A'}`);
      } catch (error) {
        console.log('getUser(): FAIL -', error.message);
      }

      try {
        const rolesResponse = await userManagementApi.getUserRoles('Administrator');
        console.log('getUserRoles():', rolesResponse.success ? 'OK' : 'FAIL', `- Roles: ${rolesResponse.data?.length || 0}`);
      } catch (error) {
        console.log('getUserRoles(): FAIL -', error.message);
      }

      // Probar Menu Management API
      console.log('\n--- Menu Management API ---');
      try {
        const modulesResponse = await menuManagementApi.getModules();
        console.log('getModules():', modulesResponse.success ? 'OK' : 'FAIL', `- Módulos: ${modulesResponse.data?.length || 0}`);
      } catch (error) {
        console.log('getModules(): FAIL -', error.message);
      }

      try {
        const pagesResponse = await menuManagementApi.getPages();
        console.log('getPages():', pagesResponse.success ? 'OK' : 'FAIL', `- Páginas: ${pagesResponse.data?.length || 0}`);
      } catch (error) {
        console.log('getPages(): FAIL -', error.message);
      }

      try {
        const reportsResponse = await menuManagementApi.getReports();
        console.log('getReports():', reportsResponse.success ? 'OK' : 'FAIL', `- Reportes: ${reportsResponse.data?.length || 0}`);
      } catch (error) {
        console.log('getReports(): FAIL -', error.message);
      }

      // Probar Permission Management API
      console.log('\n--- Permission Management API ---');
      try {
        const checkResponse = await permissionManagementApi.checkPermission('Administrator', 'User', 'read');
        console.log('checkPermission():', checkResponse.success ? 'OK' : 'FAIL', `- Has Permission: ${checkResponse.data?.hasPermission || 'N/A'}`);
      } catch (error) {
        console.log('checkPermission(): FAIL -', error.message);
      }

      try {
        const matrixResponse = await permissionManagementApi.getPermissionMatrix();
        console.log('getPermissionMatrix():', matrixResponse.success ? 'OK' : 'FAIL', `- Matrix obtenida`);
      } catch (error) {
        console.log('getPermissionMatrix(): FAIL -', error.message);
      }

      // Probar Audit API
      console.log('\n--- Audit API ---');
      try {
        const activityResponse = await auditApiWithToken.getActivityLogs({ limit: 10 });
        console.log('getActivityLogs():', activityResponse.success ? 'OK' : 'FAIL', `- Activities: ${activityResponse.data?.length || 0}`);
      } catch (error) {
        console.log('getActivityLogs(): FAIL -', error.message);
      }

      try {
        const accessResponse = await auditApiWithToken.getAccessLogs({ limit: 10 });
        console.log('getAccessLogs():', accessResponse.success ? 'OK' : 'FAIL', `- Access logs: ${accessResponse.data?.length || 0}`);
      } catch (error) {
        console.log('getAccessLogs(): FAIL -', error.message);
      }

      try {
        const sharesResponse = await auditApiWithToken.getSharedDocuments({ limit: 10 });
        console.log('getSharedDocuments():', sharesResponse.success ? 'OK' : 'FAIL', `- Shares: ${sharesResponse.data?.length || 0}`);
      } catch (error) {
        console.log('getSharedDocuments(): FAIL -', error.message);
      }

    } else {
      console.log('Login fallido');
    }
  } catch (error) {
    console.error('Error en login:', error);
  }
  
  console.log('\n=== PRUEBAS COMPLETADAS ===');
}

// Ejecutar las pruebas
testFrontendAPIs();
