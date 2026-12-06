import { test, expect } from '@playwright/test';

/**
 * E2E-002: Gestión de permisos de menú
 * 
 * Test scenario:
 * 1. Login como administrador
 * 2. Navegar a gestión de menú
 * 3. Configurar módulos para un usuario
 * 4. Controlar acceso a páginas
 * 5. Controlar acceso a reportes
 * 6. Verificar menú efectivo
 */
test.describe('Menu Management - Permission Control', () => {
  test.beforeEach(async ({ page }) => {
    // Login como administrador
    await page.goto('/login');
    await page.fill('input[name="email"]', 'admin@frutossecos.com');
    await page.fill('input[name="password"]', 'admin123');
    await page.click('button[type="submit"]');
    
    // Esperar redirección al dashboard
    await expect(page).toHaveURL('/dashboard');
  });

  test('E2E-002: should manage menu permissions successfully', async ({ page }) => {
    // Navegar a gestión de menú
    await page.click('text=Administración');
    await page.click('text=Gestión de Menú');
    
    // Esperar que cargue la página de gestión de menú
    await expect(page.locator('h1')).toContainText('Gestión de Menú');
    
    // Seleccionar usuario para configurar
    await page.click('[data-testid="user-selector"]');
    await page.fill('[data-testid="user-search"]', 'test.user@frutossecos.com');
    await page.click('text=test.user@frutossecos.com');
    
    // Cambiar a la pestaña de configuración de módulos
    await page.click('button:has-text("Configuración de Módulos")');
    
    // Deshabilitar algunos módulos para el usuario
    await page.locator('[data-testid="module-Stock"] .toggle-switch').click();
    await page.locator('[data-testid="module-Manufacturing"] .toggle-switch').click();
    
    // Guardar configuración de módulos
    await page.click('button:has-text("Guardar Cambios")');
    
    // Verificar mensaje de éxito
    await expect(page.locator('[data-testid="success-message"]')).toBeVisible();
    await expect(page.locator('[data-testid="success-message"]')).toContainText('Configuración guardada exitosamente');
    
    // Cambiar a la pestaña de control de acceso a páginas
    await page.click('button:has-text("Control de Acceso a Páginas")');
    
    // Esperar que cargue la tabla de páginas
    await expect(page.locator('[data-testid="pages-table"]')).toBeVisible();
    
    // Configurar acceso a una página específica
    await page.locator('[data-testid="page-permission-manager"] .toggle-switch').first().click();
    
    // Guardar configuración de páginas
    await page.click('button:has-text("Guardar Cambios")');
    
    // Verificar mensaje de éxito
    await expect(page.locator('[data-testid="success-message"]')).toBeVisible();
    
    // Cambiar a la pestaña de control de acceso a reportes
    await page.click('button:has-text("Control de Acceso a Reportes")');
    
    // Esperar que cargue la tabla de reportes
    await expect(page.locator('[data-testid="reports-table"]')).toBeVisible();
    
    // Configurar acceso a un reporte específico
    await page.locator('[data-testid="report-permission-sales"] .toggle-switch').click();
    
    // Guardar configuración de reportes
    await page.click('button:has-text("Guardar Cambios")');
    
    // Verificar mensaje de éxito
    await expect(page.locator('[data-testid="success-message"]')).toBeVisible();
    
    // Cambiar a la pestaña de vista de menú efectivo
    await page.click('button:has-text("Vista de Menú Efectivo")');
    
    // Esperar que cargue el árbol de navegación
    await expect(page.locator('[data-testid="effective-menu-tree"]')).toBeVisible();
    
    // Verificar que los módulos deshabilitados no aparezcan
    await expect(page.locator('text=Stock')).not.toBeVisible();
    await expect(page.locator('text=Manufacturing')).not.toBeVisible();
    
    // Verificar que los módulos habilitados sí aparezcan
    await expect(page.locator('text=Ventas')).toBeVisible();
    await expect(page.locator('text=Compras')).toBeVisible();
  });

  test('should validate module access restrictions', async ({ page }) => {
    // Navegar a gestión de menú
    await page.click('text=Administración');
    await page.click('text=Gestión de Menú');
    
    // Seleccionar usuario para configurar
    await page.click('[data-testid="user-selector"]');
    await page.fill('[data-testid="user-search"]', 'test.user@frutossecos.com');
    await page.click('text=test.user@frutossecos.com');
    
    // Intentar bloquear todos los módulos
    await page.click('button:has-text("Configuración de Módulos")');
    
    // Deshabilitar todos los módulos visibles
    const moduleToggles = await page.locator('[data-testid^="module-"] .toggle-switch').count();
    for (let i = 0; i < moduleToggles; i++) {
      await page.locator('[data-testid^="module-"] .toggle-switch').nth(i).click();
    }
    
    // Intentar guardar
    await page.click('button:has-text("Guardar Cambios")');
    
    // Verificar mensaje de validación
    await expect(page.locator('[data-testid="error-message"]')).toBeVisible();
    await expect(page.locator('[data-testid="error-message"]')).toContainText('Debe mantener al menos un módulo habilitado');
  });

  test('should show real-time menu preview', async ({ page }) => {
    // Navegar a gestión de menú
    await page.click('text=Administración');
    await page.click('text=Gestión de Menú');
    
    // Seleccionar usuario
    await page.click('[data-testid="user-selector"]');
    await page.fill('[data-testid="user-search"]', 'test.user@frutossecos.com');
    await page.click('text=test.user@frutossecos.com');
    
    // Cambiar a vista de menú efectivo
    await page.click('button:has-text("Vista de Menú Efectivo")');
    
    // Verificar que el árbol de menú cargue
    await expect(page.locator('[data-testid="effective-menu-tree"]')).toBeVisible();
    
    // Verificar estructura del menú
    await expect(page.locator('[data-testid="menu-ventas"]')).toBeVisible();
    await expect(page.locator('[data-testid="menu-compras"]')).toBeVisible();
    
    // Expandir una categoría del menú
    await page.locator('[data-testid="menu-ventas"] .expand-icon').click();
    
    // Verificar submenús
    await expect(page.locator('[data-testid="submenu-sales-order"]')).toBeVisible();
    await expect(page.locator('[data-testid="submenu-sales-invoice"]')).toBeVisible();
    
    // Verificar badges de permisos
    await expect(page.locator('[data-testid="permission-badge-read"]')).toBeVisible();
    await expect(page.locator('[data-testid="permission-badge-write"]')).toBeVisible();
  });
});
