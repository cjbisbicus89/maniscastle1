# FRONTEND VALIDATION & TESTING - MÓDULO ADMINISTRACIÓN DE USUARIOS

**Fecha:** 2026-04-07  
**Estado:** READY FOR VALIDATION  
**Prioridad:** CRITICAL - Validar y corregir frontend existente

---

## REGLAS DE ORO ABSOLUTAS

### 1. **BFF ES INMUTABLE** 
- **PROHIBIDO MODIFICAR BFF**: El BFF está 100% validado y asegurado
- **SOLO CONSUMIR**: Frontend solo consume endpoints del BFF
- **NO CAMBIOS**: No se debe tocar ningún archivo del BFF

### 2. **FRONTEND YA EXISTE**
- **NO CREAR DESDE CERO**: El frontend ya está implementado
- **BUSCAR PRIMERO**: Siempre buscar si ya existe el componente/service
- **EVITAR DUPLICIDAD**: No crear código duplicado

### 3. **ARQUITECTURA MANDATARIA**
```
Frontend (Next.js) -> BFF (NestJS, puerto 3000) -> ERPNext (erpnext-app:8000)
```

### 4. **ENDPOINTS DEL BFF - LISTA COMPLETA (21 endpoints)**

#### **FASE 1 - AUTH (2 endpoints):**
- A1: POST /auth/login
- A2: GET /auth/me

#### **FASE 2 - USERS (4 endpoints GET):**
- U1: GET /api/v1/users
- U2: GET /api/v1/users/Administrator
- U3: GET /api/v1/users/Administrator/roles
- U4: GET /api/v1/users?enabled=1

#### **FASE 3 - ROLES (3 endpoints GET):**
- R1: GET /api/v1/roles
- R2: GET /api/v1/roles/System%20Manager
- R3: GET /api/v1/roles/System%20Manager/permissions

#### **FASE 4 - PERMISSIONS (3 endpoints GET):**
- P1: GET /api/v1/permissions/check?user=Administrator&doctype=User&permission=read
- P2: GET /api/v1/permissions/user/Administrator
- P3: GET /api/v1/permissions/matrix

#### **FASE 5 - AUDIT (3 endpoints GET):**
- AU1: GET /api/v1/audit/activity
- AU2: GET /api/v1/audit/access
- AU3: GET /api/v1/audit/shares

#### **FASE 6 - MENU (6 endpoints GET):**
- M1: GET /api/v1/menu/modules
- M2: GET /api/v1/menu/modules/Administrator/blocked
- M3: GET /api/v1/menu/pages
- M4: GET /api/v1/menu/pages/permission-manager
- M5: GET /api/v1/menu/reports
- M6: GET /api/v1/menu/effective/Administrator

**TOTAL: 21 endpoints del BFF a validar**

---

## CONTEXTO OBLIGATORIO

### Fuente de Verdad
- **PROJECT_CONTEXT.md**: Arquitectura completa del ERP Frutos Secos
- **BFF Validado**: 21 endpoints GET validados 100% funcionales
- **JWT Token**: Autenticación con Administrator/admin funciona

### Frontend Existente Detectado
- **Components**: 34 componentes en `src/features/users/components/`
- **Stores**: 6 stores Zustand en `src/features/users/store/`
- **Services**: API client en `src/services/api/user-management.api.ts`
- **Types**: Interfaces TypeScript en `src/types/user.types`

---

## MISIÓN PRINCIPAL

**VALIDAR, CORREGIR y PROBAR** el frontend existente del módulo de administración de usuarios para asegurar que consuma **TODOS** los endpoints validados del BFF correctamente.

---

## ESTADO ACTUAL DEL FRONTEND

### 1. **Components Existentes (34 archivos)**
```
src/features/users/components/
- UserList.tsx                    # Listado de usuarios
- UserForm.tsx                    # Formulario usuario
- RoleList.tsx                    # Listado de roles
- RoleForm.tsx                    # Formulario rol
- PermissionMatrix.tsx            # Matriz de permisos
- ActivityTimeline.tsx             # Timeline de actividades
- AccessLogViewer.tsx             # Viewer de access logs
- MenuManagement.tsx              # Gestión de menú
- NotificationCenter.tsx           # Centro de notificaciones
- [y 25 componentes más]
```

### 2. **Stores Existentes (6 archivos)**
```
src/features/users/store/
- user-management.store.ts         # Store principal de usuarios
- role-management.store.ts         # Store de roles
- permission-management.store.ts   # Store de permisos
- audit-management.store.ts        # Store de auditoría
- menu-management.store.ts         # Store de menú
- notification.store.ts            # Store de notificaciones
```

### 3. **API Services Existentes**
```typescript
// src/services/api/user-management.api.ts
- userManagementApi               // Conexión con BFF
- roleManagementApi               // Conexión con BFF
- permissionManagementApi         // Conexión con BFF
```

---

## VALIDACIÓN REQUERIDA

### 1. **Endpoints Mapping Validation**

#### **AUTH Endpoints**
```typescript
// VERIFICAR: Estos endpoints existen y funcionan
POST /auth/login                    // -> userManagementApi.login()
GET /auth/me                       // -> userManagementApi.getCurrentUser()
```

#### **USERS Endpoints**
```typescript
// VERIFICAR: Estos endpoints existen y funcionan
GET /api/v1/users                  // -> userManagementApi.getUsers()
GET /api/v1/users/Administrator    // -> userManagementApi.getUser()
GET /api/v1/users/Administrator/roles // -> userManagementApi.getUserRoles()
GET /api/v1/users?enabled=1        // -> userManagementApi.getUsers(filters)
```

#### **ROLES Endpoints**
```typescript
// VERIFICAR: Estos endpoints existen y funcionan
GET /api/v1/roles                  // -> roleManagementApi.getRoles()
GET /api/v1/roles/System%20Manager // -> roleManagementApi.getRole()
GET /api/v1/roles/System%20Manager/permissions // -> roleManagementApi.getRolePermissions()
```

#### **PERMISSIONS Endpoints**
```typescript
// VERIFICAR: Estos endpoints existen y funcionan
GET /api/v1/permissions/check     // -> permissionManagementApi.checkPermission()
GET /api/v1/permissions/user/Administrator // -> permissionManagementApi.getUserPermissions()
GET /api/v1/permissions/matrix    // -> permissionManagementApi.getPermissionMatrix()
```

#### **AUDIT Endpoints**
```typescript
// VERIFICAR: Estos endpoints existen y funcionan
GET /api/v1/audit/activity        // -> auditManagementApi.getActivityLogs()
GET /api/v1/audit/access          // -> auditManagementApi.getAccessLogs()
GET /api/v1/audit/shares          // -> auditManagementApi.getDocShares()
```

#### **MENU Endpoints**
```typescript
// VERIFICAR: Estos endpoints existen y funcionan
GET /api/v1/menu/modules           // -> menuManagementApi.getModules()
GET /api/v1/menu/modules/Administrator/blocked // -> menuManagementApi.getBlockedModules()
GET /api/v1/menu/pages             // -> menuManagementApi.getPages()
GET /api/v1/menu/pages/permission-manager // -> menuManagementApi.getPage()
GET /api/v1/menu/reports           // -> menuManagementApi.getReports()
GET /api/v1/menu/effective/Administrator // -> menuManagementApi.getEffectiveMenu()
```

### 2. **Component Validation**

#### **UserList.tsx**
- [ ] Verificar que consume `userManagementApi.getUsers()`
- [ ] Probar filtros: enabled, user_type, role, search
- [ ] Validar paginación funciona
- [ ] Probar virtual scrolling
- [ ] Verificar manejo de errores

#### **UserForm.tsx**
- [ ] Verificar que usa `userManagementApi.createUser()` y `updateUser()`
- [ ] Validar formulario con reglas del BFF
- [ ] Probar asignación de roles
- [ ] Verificar validación de email único

#### **RoleList.tsx**
- [ ] Verificar que consume `roleManagementApi.getRoles()`
- [ ] Probar filtros y búsqueda
- [ ] Validar CRUD de roles

#### **PermissionMatrix.tsx**
- [ ] Verificar que consume `permissionManagementApi.getPermissionMatrix()`
- [ ] Probar edición de permisos
- [ ] Validar actualización en tiempo real

#### **ActivityTimeline.tsx**
- [ ] Verificar que consume `auditManagementApi.getActivityLogs()`
- [ ] Probar filtros por usuario/fecha
- [ ] Validar formato de timeline

#### **MenuManagement.tsx**
- [ ] Verificar que consume `menuManagementApi.getModules()`, `getPages()`, `getReports()`
- [ ] Probar enable/disable módulos
- [ ] Validar vista de menú efectivo

### 3. **Store Validation**

#### **user-management.store.ts**
- [ ] Verificar que todos los métodos usan endpoints correctos
- [ ] Probar optimistic updates
- [ ] Validar manejo de errores
- [ ] Verificar cache invalidation

#### **role-management.store.ts**
- [ ] Verificar conexión con endpoints de roles
- [ ] Probar asignación/remoción de roles
- [ ] Validar actualización de estado

### 4. **REAL FUNCTIONALITY TESTING - PRIORIDAD CRÍTICA**

#### **OBLIGATORIO: Probar funcionalidad real DESDE EL FRONTEND**
- [ ] **NO crear archivos de prueba**
- [ ] **NO usar curl/Invoke-RestMethod directo al BFF**
- [ ] **ABRIR NAVEGADOR en http://localhost:3001 (frontend)**
- [ ] **ABRIR CONSOLA DESARROLLADOR (F12)**
- [ ] **EJECUTAR fetch() DESDE EL FRONTEND**
- [ ] **Verificar que las APIs del frontend llamen al BFF y funcionen**

#### **Pruebas Reales Requeridas (Basadas en implementación real detectada en FASE 1 y lista completa del BFF):**
```bash
# NOTA: Probar SOLO los endpoints que el frontend realmente usa según análisis de código
# Y validar contra los 21 endpoints completos del BFF

# FASE 1 - AUTH (2 endpoints)
# Login (siempre necesario para obtener token):
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -H "Origin: http://localhost:3001" \
  -H "Referer: http://localhost:3001/" \
  -d '{"email":"Administrator","password":"admin"}'

# Si el frontend usa GET /auth/me:
curl -H "Authorization: Bearer <TOKEN>" \
  -H "Origin: http://localhost:3001" \
  -H "Referer: http://localhost:3001/" \
  http://localhost:3000/auth/me

# FASE 2 - USERS (4 endpoints)
# Si UserList.tsx usa userManagementApi.getUsers():
curl -H "Authorization: Bearer <TOKEN>" \
  -H "Origin: http://localhost:3001" \
  -H "Referer: http://localhost:3001/" \
  http://localhost:3000/api/v1/users

# Si UserList.tsx usa getUser():
curl -H "Authorization: Bearer <TOKEN>" \
  -H "Origin: http://localhost:3001" \
  -H "Referer: http://localhost:3001/" \
  http://localhost:3000/api/v1/users/Administrator

# Si UserList.tsx usa getUserRoles():
curl -H "Authorization: Bearer <TOKEN>" \
  -H "Origin: http://localhost:3001" \
  -H "Referer: http://localhost:3001/" \
  http://localhost:3000/api/v1/users/Administrator/roles

# Si UserList.tsx usa filtros:
curl -H "Authorization: Bearer <TOKEN>" \
  -H "Origin: http://localhost:3001" \
  -H "Referer: http://localhost:3001/" \
  "http://localhost:3000/api/v1/users?enabled=1"

# FASE 3 - ROLES (3 endpoints)
# Si PermissionMatrix.tsx usa getRoles():
curl -H "Authorization: Bearer <TOKEN>" \
  -H "Origin: http://localhost:3001" \
  -H "Referer: http://localhost:3001/" \
  http://localhost:3000/api/v1/roles

# Si PermissionMatrix.tsx usa getRole():
curl -H "Authorization: Bearer <TOKEN>" \
  -H "Origin: http://localhost:3001" \
  -H "Referer: http://localhost:3001/" \
  http://localhost:3000/api/v1/roles/System%20Manager

# Si PermissionMatrix.tsx usa getRolePermissions():
curl -H "Authorization: Bearer <TOKEN>" \
  -H "Origin: http://localhost:3001" \
  -H "Referer: http://localhost:3001/" \
  http://localhost:3000/api/v1/roles/System%20Manager/permissions

# FASE 4 - PERMISSIONS (3 endpoints)
# Si PermissionMatrix.tsx usa getPermissionMatrix():
curl -H "Authorization: Bearer <TOKEN>" \
  -H "Origin: http://localhost:3001" \
  -H "Referer: http://localhost:3001/" \
  http://localhost:3000/api/v1/permissions/matrix

# Si PermissionMatrix.tsx usa checkPermission():
curl -H "Authorization: Bearer <TOKEN>" \
  -H "Origin: http://localhost:3001" \
  -H "Referer: http://localhost:3001/" \
  "http://localhost:3000/api/v1/permissions/check?user=Administrator&doctype=User&permission=read"

# Si PermissionMatrix.tsx usa getUserPermissions():
curl -H "Authorization: Bearer <TOKEN>" \
  -H "Origin: http://localhost:3001" \
  -H "Referer: http://localhost:3001/" \
  http://localhost:3000/api/v1/permissions/user/Administrator

# FASE 5 - AUDIT (3 endpoints)
# Si ActivityTimeline.tsx usa auditApi.getActivityLogs():
curl -H "Authorization: Bearer <TOKEN>" \
  -H "Origin: http://localhost:3001" \
  -H "Referer: http://localhost:3001/" \
  http://localhost:3000/api/v1/audit/activity

# NO PROBAR si ActivityTimeline.tsx usa mock data:
# Si ActivityTimeline.tsx usa mockActivities, OMITIR estas pruebas:
# curl -H "Authorization: Bearer <TOKEN>" \
#   -H "Origin: http://localhost:3001" \
#   -H "Referer: http://localhost:3001/" \
#   http://localhost:3000/api/v1/audit/access
# curl -H "Authorization: Bearer <TOKEN>" \
#   -H "Origin: http://localhost:3001" \
#   -H "Referer: http://localhost:3001/" \
#   http://localhost:3000/api/v1/audit/shares

# FASE 6 - MENU (6 endpoints)
# Si MenuManagement.tsx usa getModules():
curl -H "Authorization: Bearer <TOKEN>" \
  -H "Origin: http://localhost:3001" \
  -H "Referer: http://localhost:3001/" \
  http://localhost:3000/api/v1/menu/modules

# Si MenuManagement.tsx usa otros endpoints de menú:
curl -H "Authorization: Bearer <TOKEN>" \
  -H "Origin: http://localhost:3001" \
  -H "Referer: http://localhost:3001/" \
  http://localhost:3000/api/v1/menu/modules/Administrator/blocked

curl -H "Authorization: Bearer <TOKEN>" \
  -H "Origin: http://localhost:3001" \
  -H "Referer: http://localhost:3001/" \
  http://localhost:3000/api/v1/menu/pages

curl -H "Authorization: Bearer <TOKEN>" \
  -H "Origin: http://localhost:3001" \
  -H "Referer: http://localhost:3001/" \
  http://localhost:3000/api/v1/menu/pages/permission-manager

curl -H "Authorization: Bearer <TOKEN>" \
  -H "Origin: http://localhost:3001" \
  -H "Referer: http://localhost:3001/" \
  http://localhost:3000/api/v1/menu/reports

curl -H "Authorization: Bearer <TOKEN>" \
  -H "Origin: http://localhost:3001" \
  -H "Referer: http://localhost:3001/" \
  http://localhost:3000/api/v1/menu/effective/Administrator
```

#### **Validación de Funcionalidad Real DESDE FRONTEND:**
- [ ] **HACER PRUEBAS AUTOMÁTICAS:** Ejecutar curl desde terminal
- [ ] **SIMULAR FRONTEND:** Headers Origin/Referer como localhost:3001
- [ ] **Frontend APIs -> BFF:** Verificar que las APIs del frontend funcionen
- [ ] **BFF -> ERPNext:** Datos reales retornados
- [ ] **JWT Authentication:** Headers desde frontend funcionando
- [ ] **Error Handling:** 401/500 manejados correctamente desde frontend
- [ ] **REGLA DE ORO:** No quedarse pegado, hacer pruebas automatizadas

---

## CORRECCIONES REQUERIDAS

### 1. **API Client Corrections**

#### **JWT Token Management**
```typescript
// VERIFICAR: El token JWT se está usando correctamente
const getAuthHeaders = () => {
  const token = localStorage.getItem('accessToken');
  return token ? { 'Authorization': `Bearer ${token}` } : {};
};
```

#### **Endpoint URLs**
```typescript
// CORREGIR: URLs deben coincidir exactamente con BFF
// INCORRECTO: `/api/users` 
// CORRECTO: `/api/v1/users`
```

#### **Error Handling**
```typescript
// VERIFICAR: Manejo robusto de errores del BFF
try {
  const response = await bffClient.get(endpoint);
  if (!response.success) {
    throw new Error(response.message || 'API Error');
  }
  return response.data;
} catch (error) {
  console.error('BFF API Error:', error);
  throw error;
}
```

### 2. **Component Corrections**

#### **Data Mapping**
```typescript
// VERIFICAR: Los datos del BFF se mapean correctamente
interface BFFUserResponse {
  success: boolean;
  data: {
    email: string;
    full_name?: string;
    enabled: boolean;
    user_type?: string;
    last_login?: string;
  };
}

// MAPEAR: BFF response -> Frontend interface
const mapBFFUserToFrontend = (bffUser: BFFUserResponse['data']): User => ({
  email: bffUser.email,
  fullName: bffUser.full_name,
  enabled: bffUser.enabled,
  userType: bffUser.user_type,
  lastLogin: bffUser.last_login
});
```

#### **Loading States**
```typescript
// VERIFICAR: Loading states consistentes
const [loading, setLoading] = useState(false);
const [error, setError] = useState<string | null>(null);
```

### 3. **Store Corrections**

#### **Async Actions**
```typescript
// VERIFICAR: Actions asíncronas manejan loading/error correctamente
fetchUsers: async (filters?: UserFilters) => {
  set({ loading: true, error: null });
  try {
    const users = await userManagementApi.getUsers(filters);
    set({ users, loading: false });
  } catch (error) {
    set({ error: error.message, loading: false });
  }
}
```

---

## TESTING STRATEGY

### 1. **Unit Tests**
```typescript
// src/features/users/__tests__/components/
- UserList.test.tsx
- UserForm.test.tsx
- RoleList.test.tsx
- PermissionMatrix.test.tsx
```

### 2. **Integration Tests**
```typescript
// src/features/users/__tests__/integration/
- bff-connection.test.ts           // Conexión con BFF
- auth-flow.test.ts               // Flujo de autenticación
- user-crud.test.ts               // CRUD usuarios
- role-permissions.test.ts        // Permisos de roles
```

### 3. **E2E Tests**
```typescript
// src/features/users/__tests__/e2e/
- user-management.e2e.test.ts     // Flujo completo gestión usuarios
- role-management.e2e.test.ts     // Flujo completo gestión roles
- permission-matrix.e2e.test.ts  // Matriz de permisos
```

---

## VALIDATION CHECKLIST

### 1. **Real Functionality Testing - PRIORIDAD CRÍTICA**
- [ ] **Ejecutar pruebas desde navegador frontend** (http://localhost:3001)
- [ ] **Usar consola F12** para ejecutar fetch() commands
- [ ] **Frontend APIs -> BFF:** Conexión funcional probada desde frontend
- [ ] **JWT Authentication:** Headers funcionando desde frontend
- [ ] **Datos reales ERPNext:** Verificados desde frontend
- [ ] **Response Times:** < 100ms medidos desde frontend

### 2. **Data Flow**
- [ ] BFF response -> Frontend state
- [ ] Frontend actions -> BFF requests
- [ ] Error handling completo
- [ ] Loading states consistentes

### 3. **User Experience**
- [ ] Formularios validados
- [ ] Feedback de errores claro
- [ ] Loading indicators
- [ ] Responsive design

### 4. **Performance**
- [ ] Virtual scrolling funciona
- [ ] Paginación optimizada
- [ ] Cache implementado
- [ ] No memory leaks

---

## IMPLEMENTATION PLAN

### FASE 1: DISCOVERY (Priority: CRITICAL)
- [ ] **Analizar UserList.tsx** - Identificar si usa userManagementApi.getUsers()
- [ ] **Analizar ActivityTimeline.tsx** - Identificar si usa auditApi.getActivityLogs() o mock data
- [ ] **Analizar PermissionMatrix.tsx** - Identificar si usa permissionManagementApi.getPermissionMatrix()
- [ ] **Analizar MenuManagement.tsx** - Identificar si usa menuManagementApi.getModules()
- [ ] **Analizar otros componentes** - Identificar endpoints reales usados
- [ ] **Comparar con lista completa del BFF** - Validar 21 endpoints contra implementación frontend
- [ ] **Crear lista de endpoints reales del frontend** - Solo los que realmente usa el código
- [ ] **Identificar componentes con mock data** - Excluir de pruebas los que usan datos simulados
- [ ] **Documentar gaps** - Endpoints del BFF que el frontend no usa
- [ ] **Validar cobertura** - Qué porcentaje de endpoints del BFF usa el frontend

### FASE 2: REAL FUNCTIONALITY TESTING (Priority: CRITICAL)
- [ ] **HACER PRUEBAS AUTOMÁTICAS:** Ejecutar curl desde terminal
- [ ] **SIMULAR FRONTEND:** Headers Origin/Referer como localhost:3001
- [ ] **PROBAR SOLO ENDPOINTS DETECTADOS EN FASE 1:** Solo los que el frontend realmente usa
- [ ] **EXCLUIR COMPONENTES CON MOCK DATA:** No probar endpoints de componentes que usan datos simulados
- [ ] **Verificar Frontend APIs -> BFF:** Conexión funcional desde frontend
- [ ] **Validar datos reales ERPNext:** Retornados vía frontend
- [ ] **Medir tiempos de respuesta:** Desde terminal
- [ ] **Documentar cualquier endpoint que no funcione desde frontend**
- [ ] **REGLA DE ORO:** No quedarse pegado, hacer pruebas automatizadas

### FASE 3: COMPONENT FIXES (Priority: HIGH)
- [ ] Corregir mapeo de datos
- [ ] Implementar validaciones
- [ ] Arreglar loading states
- [ ] Optimizar performance

### FASE 4: FINAL VALIDATION (Priority: MEDIUM)
- [ ] Probar todos los componentes
- [ ] Validar UX completa
- [ ] Check performance
- [ ] Documentar fixes

---

## DELIVERABLES

### 1. **Real Connection Report**
- [ ] HTTP status codes de todos los endpoints
- [ ] Tiempos de respuesta reales medidos
- [ ] Validación de datos reales de ERPNext
- [ ] JWT authentication verification
- [ ] Endpoints caídos o con errores

### 2. **Fixed Code**
- [ ] API client corregido
- [ ] Components validados
- [ ] Stores funcionales
- [ ] Tests completos

### 3. **Documentation**
- [ ] Integration guide
- [ ] API mapping
- [ ] Troubleshooting guide
- [ ] Deployment checklist

---

## REGLAS DE SALIDA

**El frontend debe estar 100% validado con PRUEBAS REALES DE FUNCIONALIDAD DESDE TERMINAL basadas en la implementación real del código y la lista completa de 21 endpoints del BFF.**

**OBLIGATORIO: Ejecutar pruebas reales con curl desde terminal basadas en análisis de código real y lista completa del BFF:**
- **ANALIZAR CÓDIGO REAL:** UserList.tsx, ActivityTimeline.tsx, PermissionMatrix.tsx, MenuManagement.tsx
- **COMPARAR CON 21 ENDPOINTS DEL BFF:** Validar cobertura completa contra implementación frontend
- **PROBAR SOLO ENDPOINTS REALES:** Solo los que el frontend realmente usa según FASE 1
- **EXCLUIR MOCK DATA:** No probar endpoints de componentes que usan datos simulados
- **DOCUMENTAR GAPS:** Endpoints del BFF que el frontend no usa
- **VALIDAR COBERTURA:** Qué porcentaje de endpoints del BFF usa el frontend
- **SIMULAR FRONTEND:** Headers Origin/Referer como localhost:3001
- **Frontend APIs -> BFF:** Conexión funcional probada
- **BFF -> ERPNext:** Datos reales retornados vía frontend  
- **JWT Authentication:** Headers funcionando
- **Response Times:** < 100ms medidos desde terminal
- **REGLA DE ORO:** No quedarse pegado, hacer pruebas automatizadas

**PROHIBIDO: Probar endpoints genéricos. SOLO ejecutar pruebas basadas en implementación real detectada y lista completa del BFF.**

**Estado Final Esperado: Frontend validado con pruebas automáticas basadas en código real, cobertura de endpoints del BFF documentada, BFF intacto, sistema integrado y funcional según PROJECT_CONTEXT.md.**

---

*Este prompt es la guía completa para VALIDAR y CORREGIR el frontend existente del módulo de administración de usuarios del ERP Frutos Secos, consumiendo el BFF validado y manteniendo la arquitectura definida.*
