import { test, expect } from '@playwright/test';

/**
 * E2E-001: Flujo completo creación de usuario
 * 
 * Test scenario:
 * 1. Login como administrador
 * 2. Navegar a administración de usuarios
 * 3. Crear nuevo usuario
 * 4. Verificar usuario creado aparece en listado
 * 5. Validar todos los campos del usuario
 */
test.describe('User Management - Create User', () => {
  test.beforeEach(async ({ page }) => {
    // Login como administrador
    await page.goto('/login');
    await page.fill('input[name="email"]', 'admin@frutossecos.com');
    await page.fill('input[name="password"]', 'admin123');
    await page.click('button[type="submit"]');
    
    // Esperar redirección al dashboard
    await expect(page).toHaveURL('/dashboard');
  });

  test('E2E-001: should create user successfully', async ({ page }) => {
    // Navegar a administración de usuarios
    await page.click('text=Administración');
    await page.click('text=Usuarios');
    
    // Esperar que cargue la página de usuarios
    await expect(page.locator('h1')).toContainText('Gestión de Usuarios');
    
    // Hacer clic en "Nuevo Usuario"
    await page.click('button:has-text("Nuevo Usuario")');
    
    // Llenar formulario de usuario
    const userData = {
      email: 'test.user@frutossecos.com',
      firstName: 'Test',
      lastName: 'User',
      username: 'testuser',
      phone: '+1234567890',
      mobile: '+0987654321'
    };
    
    await page.fill('input[name="email"]', userData.email);
    await page.fill('input[name="firstName"]', userData.firstName);
    await page.fill('input[name="lastName"]', userData.lastName);
    await page.fill('input[name="username"]', userData.username);
    await page.fill('input[name="phone"]', userData.phone);
    await page.fill('input[name="mobile"]', userData.mobile);
    
    // Seleccionar tipo de usuario
    await page.click('select[name="userType"]');
    await page.click('option[value="System User"]');
    
    // Asignar rol básico
    await page.click('[data-testid="role-selector"]');
    await page.fill('[data-testid="role-search"]', 'System Manager');
    await page.click('text=System Manager');
    
    // Guardar usuario
    await page.click('button:has-text("Guardar Usuario")');
    
    // Verificar mensaje de éxito
    await expect(page.locator('[data-testid="success-message"]')).toBeVisible();
    await expect(page.locator('[data-testid="success-message"]')).toContainText('Usuario creado exitosamente');
    
    // Volver al listado
    await page.click('button:has-text("Volver al Listado")');
    
    // Buscar usuario creado
    await page.fill('input[placeholder="Buscar usuarios..."]', userData.email);
    await page.press('input[placeholder="Buscar usuarios..."]', 'Enter');
    
    // Verificar que el usuario aparezca en el listado
    await expect(page.locator(`text=${userData.email}`)).toBeVisible();
    await expect(page.locator(`text=${userData.firstName} ${userData.lastName}`)).toBeVisible();
    await expect(page.locator(`text=${userData.username}`)).toBeVisible();
    
    // Hacer clic en el usuario para ver detalles
    await page.click(`text=${userData.email}`);
    
    // Verificar todos los campos en el detalle
    await expect(page.locator('input[name="email"]')).toHaveValue(userData.email);
    await expect(page.locator('input[name="firstName"]')).toHaveValue(userData.firstName);
    await expect(page.locator('input[name="lastName"]')).toHaveValue(userData.lastName);
    await expect(page.locator('input[name="username"]')).toHaveValue(userData.username);
    await expect(page.locator('input[name="phone"]')).toHaveValue(userData.phone);
    await expect(page.locator('input[name="mobile"]')).toHaveValue(userData.mobile);
    await expect(page.locator('select[name="userType"]')).toHaveValue('System User');
  });

  test('should validate required fields', async ({ page }) => {
    // Navegar a administración de usuarios
    await page.click('text=Administración');
    await page.click('text=Usuarios');
    
    // Hacer clic en "Nuevo Usuario"
    await page.click('button:has-text("Nuevo Usuario")');
    
    // Intentar guardar sin llenar campos requeridos
    await page.click('button:has-text("Guardar Usuario")');
    
    // Verificar mensajes de validación
    await expect(page.locator('text=El email es requerido')).toBeVisible();
    await expect(page.locator('text=El nombre es requerido')).toBeVisible();
    
    // Llenar solo email y nombre, dejar otros campos requeridos
    await page.fill('input[name="email"]', 'incomplete@frutossecos.com');
    await page.fill('input[name="firstName"]', 'Incomplete');
    
    // Intentar guardar de nuevo
    await page.click('button:has-text("Guardar Usuario")');
    
    // Verificar que todavía hay errores de validación
    await expect(page.locator('text=El apellido es requerido')).toBeVisible();
  });

  test('should validate email uniqueness', async ({ page }) => {
    // Navegar a administración de usuarios
    await page.click('text=Administración');
    await page.click('text=Usuarios');
    
    // Hacer clic en "Nuevo Usuario"
    await page.click('button:has-text("Nuevo Usuario")');
    
    // Intentar crear usuario con email duplicado
    await page.fill('input[name="email"]', 'admin@frutossecos.com'); // Email que ya existe
    await page.fill('input[name="firstName"]', 'Duplicate');
    await page.fill('input[name="lastName"]', 'User');
    
    // Guardar usuario
    await page.click('button:has-text("Guardar Usuario")');
    
    // Verificar mensaje de error de email duplicado
    await expect(page.locator('[data-testid="error-message"]')).toBeVisible();
    await expect(page.locator('[data-testid="error-message"]')).toContainText('El email ya está en uso');
  });
});
