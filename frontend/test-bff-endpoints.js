// Test script para probar endpoints del BFF desde el frontend
// Ejecutar en la consola del navegador del frontend (localhost:3001)

(async function testBFFEndpoints() {
  console.log('=== INICIANDO PRUEBAS DE ENDPOINTS BFF DESDE FRONTEND ===');
  
  const BFF_BASE_URL = 'http://localhost:3000';
  
  // Test 1: Verificar si BFF está corriendo
  console.log('\n1. Verificando conexión con BFF...');
  try {
    const healthResponse = await fetch(`${BFF_BASE_URL}/health`);
    const healthStatus = healthResponse.status;
    console.log(`Health endpoint status: ${healthStatus}`);
    if (healthStatus === 200) {
      console.log('BFF está corriendo correctamente');
    } else {
      console.log('BFF no responde correctamente');
      return;
    }
  } catch (error) {
    console.error('Error conectando con BFF:', error);
    return;
  }
  
  // Test 2: Probar login y obtener token JWT
  console.log('\n2. Probando login para obtener token JWT...');
  let accessToken = null;
  try {
    const loginResponse = await fetch(`${BFF_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: 'Administrator',
        password: 'admin'
      })
    });
    
    if (loginResponse.ok) {
      const loginData = await loginResponse.json();
      accessToken = loginData.data.accessToken;
      console.log('Login exitoso, token JWT obtenido');
      console.log('Token (primeros 20 chars):', accessToken.substring(0, 20) + '...');
    } else {
      console.log('Login fallido:', loginResponse.status);
      return;
    }
  } catch (error) {
    console.error('Error en login:', error);
    return;
  }
  
  // Headers con autenticación
  const authHeaders = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${accessToken}`
  };
  
  // Test 3: Probar endpoints de USERS
  console.log('\n3. Probando endpoints de USERS...');
  try {
    // GET /api/v1/users
    const usersResponse = await fetch(`${BFF_BASE_URL}/api/v1/users`, {
      headers: authHeaders
    });
    console.log(`GET /api/v1/users status: ${usersResponse.status}`);
    if (usersResponse.ok) {
      const users = await usersResponse.json();
      console.log(`Usuarios encontrados: ${users.data?.length || 0}`);
    }
    
    // GET /api/v1/users/Administrator
    const userResponse = await fetch(`${BFF_BASE_URL}/api/v1/users/Administrator`, {
      headers: authHeaders
    });
    console.log(`GET /api/v1/users/Administrator status: ${userResponse.status}`);
    if (userResponse.ok) {
      const user = await userResponse.json();
      console.log('Usuario Administrator:', user.data?.email);
    }
  } catch (error) {
    console.error('Error en endpoints de users:', error);
  }
  
  // Test 4: Probar endpoints de ROLES
  console.log('\n4. Probando endpoints de ROLES...');
  try {
    // GET /api/v1/roles
    const rolesResponse = await fetch(`${BFF_BASE_URL}/api/v1/roles`, {
      headers: authHeaders
    });
    console.log(`GET /api/v1/roles status: ${rolesResponse.status}`);
    if (rolesResponse.ok) {
      const roles = await rolesResponse.json();
      console.log(`Roles encontrados: ${roles.data?.length || 0}`);
    }
    
    // GET /api/v1/roles/System Manager
    const roleResponse = await fetch(`${BFF_BASE_URL}/api/v1/roles/System%20Manager`, {
      headers: authHeaders
    });
    console.log(`GET /api/v1/roles/System Manager status: ${roleResponse.status}`);
  } catch (error) {
    console.error('Error en endpoints de roles:', error);
  }
  
  // Test 5: Probar endpoints de PERMISSIONS
  console.log('\n5. Probando endpoints de PERMISSIONS...');
  try {
    // GET /api/v1/permissions/matrix
    const matrixResponse = await fetch(`${BFF_BASE_URL}/api/v1/permissions/matrix`, {
      headers: authHeaders
    });
    console.log(`GET /api/v1/permissions/matrix status: ${matrixResponse.status}`);
    
    // GET /api/v1/permissions/check
    const checkResponse = await fetch(`${BFF_BASE_URL}/api/v1/permissions/check?user=Administrator&doctype=User&permission=read`, {
      headers: authHeaders
    });
    console.log(`GET /api/v1/permissions/check status: ${checkResponse.status}`);
    if (checkResponse.ok) {
      const check = await checkResponse.json();
      console.log('Permission check result:', check.data);
    }
  } catch (error) {
    console.error('Error en endpoints de permissions:', error);
  }
  
  // Test 6: Probar endpoints de MENU
  console.log('\n6. Probando endpoints de MENU...');
  try {
    // GET /api/v1/menu/modules
    const modulesResponse = await fetch(`${BFF_BASE_URL}/api/v1/menu/modules`, {
      headers: authHeaders
    });
    console.log(`GET /api/v1/menu/modules status: ${modulesResponse.status}`);
    if (modulesResponse.ok) {
      const modules = await modulesResponse.json();
      console.log(`Módulos encontrados: ${modules.data?.length || 0}`);
    }
    
    // GET /api/v1/menu/effective/Administrator
    const effectiveResponse = await fetch(`${BFF_BASE_URL}/api/v1/menu/effective/Administrator`, {
      headers: authHeaders
    });
    console.log(`GET /api/v1/menu/effective/Administrator status: ${effectiveResponse.status}`);
  } catch (error) {
    console.error('Error en endpoints de menu:', error);
  }
  
  // Test 7: Probar endpoints de AUDIT
  console.log('\n7. Probando endpoints de AUDIT...');
  try {
    // GET /api/v1/audit/activity
    const activityResponse = await fetch(`${BFF_BASE_URL}/api/v1/audit/activity`, {
      headers: authHeaders
    });
    console.log(`GET /api/v1/audit/activity status: ${activityResponse.status}`);
    
    // GET /api/v1/audit/access
    const accessResponse = await fetch(`${BFF_BASE_URL}/api/v1/audit/access`, {
      headers: authHeaders
    });
    console.log(`GET /api/v1/audit/access status: ${accessResponse.status}`);
  } catch (error) {
    console.error('Error en endpoints de audit:', error);
  }
  
  console.log('\n=== PRUEBAS COMPLETADAS ===');
  console.log('Revisa los resultados en la consola del navegador');
})();
