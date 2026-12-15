import { test, expect } from '@playwright/test';

/**
 * E2E-003: Auditoría de actividad y accesos
 * 
 * Test scenario:
 * 1. Login como administrador
 * 2. Realizar varias acciones en el sistema
 * 3. Navegar a logs de auditoría
 * 4. Verificar registro de actividades
 * 5. Verificar registro de accesos
 * 6. Filtrar y exportar logs
 */
test.describe('Audit Logs - Activity and Access Tracking', () => {
  test.beforeEach(async ({ page }) => {
    // Login como administrador
    await page.goto('/login');
    await page.fill('input[name="email"]', 'admin@frutossecos.com');
    await page.fill('input[name="password"]', 'admin123');
    await page.click('button[type="submit"]');
    
    // Esperar redirección al dashboard
    await expect(page).toHaveURL('/dashboard');
  });

  test('E2E-003: should track user activities successfully', async ({ page }) => {
    // Realizar algunas acciones para generar logs
    await page.click('text=Administración');
    await page.click('text=Usuarios');
    
    // Crear un usuario
    await page.click('button:has-text("Nuevo Usuario")');
    await page.fill('input[name="email"]', 'audit.test@frutossecos.com');
    await page.fill('input[name="firstName"]', 'Audit');
    await page.fill('input[name="lastName"]', 'Test');
    await page.click('button:has-text("Guardar Usuario")');
    
    // Esperar mensaje de éxito
    await expect(page.locator('[data-testid="success-message"]')).toBeVisible();
    
    // Editar el usuario
    await page.click('button:has-text("Editar")');
    await page.fill('input[name="phone"]', '+1234567890');
    await page.click('button:has-text("Actualizar Usuario")');
    
    // Esperar mensaje de éxito
    await expect(page.locator('[data-testid="success-message"]')).toBeVisible();
    
    // Navegar a logs de auditoría
    await page.click('text=Administración');
    await page.click('text=Auditoría');
    await page.click('text=Logs de Actividad');
    
    // Esperar que cargue la página de logs
    await expect(page.locator('h1')).toContainText('Logs de Actividad');
    
    // Verificar que las acciones aparezcan en el log
    await expect(page.locator('text=Crear usuario')).toBeVisible();
    await expect(page.locator('text=Actualizar usuario')).toBeVisible();
    
    // Filtrar por usuario específico
    await page.fill('input[placeholder="Filtrar por usuario..."]', 'admin@frutossecos.com');
    await page.press('input[placeholder="Filtrar por usuario..."]', 'Enter');
    
    // Verificar que solo aparezcan acciones del admin
    const adminActions = await page.locator('text=admin@frutossecos.com').count();
    expect(adminActions).toBeGreaterThan(0);
    
    // Filtrar por tipo de acción
    await page.click('select[name="actionType"]');
    await page.click('option[value="create"]');
    
    // Verificar que solo aparezcan acciones de creación
    await expect(page.locator('text=Crear usuario')).toBeVisible();
    await expect(page.locator('text=Actualizar usuario')).not.toBeVisible();
    
    // Filtrar por fecha
    const today = new Date().toISOString().split('T')[0];
    await page.fill('input[name="dateFrom"]', today);
    await page.fill('input[name="dateTo"]', today);
    await page.click('button:has-text("Aplicar Filtros")');
    
    // Verificar que los logs se filtren por fecha
    await expect(page.locator('text=Crear usuario')).toBeVisible();
  });

  test('should track user access logs successfully', async ({ page }) => {
    // Realizar algunos accesos para generar logs
    await page.click('text=Administración');
    await page.click('text=Usuarios');
    
    // Navegar a diferentes páginas
    await page.click('text=Roles');
    await page.click('text=Permisos');
    await page.click('text=Reportes');
    
    // Exportar un reporte para generar log de exportación
    await page.click('button:has-text("Exportar")');
    await page.click('option[value="csv"]');
    
    // Navegar a logs de acceso
    await page.click('text=Administración');
    await page.click('text=Auditoría');
    await page.click('text=Logs de Acceso');
    
    // Esperar que cargue la página de logs de acceso
    await expect(page.locator('h1')).toContainText('Logs de Acceso');
    
    // Verificar que los accesos aparezcan en el log
    await expect(page.locator('text=Usuarios')).toBeVisible();
    await expect(page.locator('text=Roles')).toBeVisible();
    await expect(page.locator('text=Permisos')).toBeVisible();
    await expect(page.locator('text=Exportar')).toBeVisible();
    
    // Filtrar por tipo de acceso
    await page.click('select[name="accessType"]');
    await page.click('option[value="export"]');
    
    // Verificar que solo aparezcan accesos de exportación
    await expect(page.locator('text=Exportar')).toBeVisible();
    
    // Filtrar por página específica
    await page.fill('input[placeholder="Filtrar por página..."]', 'Usuarios');
    await page.press('input[placeholder="Filtrar por página..."]', 'Enter');
    
    // Verificar que solo aparezcan accesos a la página de usuarios
    await expect(page.locator('text=Usuarios')).toBeVisible();
  });

  test('should export audit logs successfully', async ({ page }) => {
    // Navegar a logs de auditoría
    await page.click('text=Administración');
    await page.click('text=Auditoría');
    await page.click('text=Logs de Actividad');
    
    // Esperar que cargue la página
    await expect(page.locator('h1')).toContainText('Logs de Actividad');
    
    // Hacer clic en exportar
    await page.click('button:has-text("Exportar")');
    
    // Seleccionar formato de exportación
    await page.click('option[value="excel"]');
    
    // Configurar filtros de exportación
    await page.fill('input[name="exportDateFrom"]', '2024-01-01');
    await page.fill('input[name="exportDateTo"]', new Date().toISOString().split('T')[0]);
    
    // Iniciar exportación
    await page.click('button:has-text("Exportar Datos")');
    
    // Verificar mensaje de éxito
    await expect(page.locator('[data-testid="success-message"]')).toBeVisible();
    await expect(page.locator('[data-testid="success-message"]')).toContainText('Exportación iniciada');
    
    // Esperar a que se complete la exportación
    await expect(page.locator('text=Descargar archivo')).toBeVisible({ timeout: 10000 });
    
    // Verificar que el archivo esté disponible para descarga
    const downloadButton = page.locator('button:has-text("Descargar archivo")');
    await expect(downloadButton).toBeVisible();
    await expect(downloadButton).toBeEnabled();
  });

  test('should show real-time activity feed', async ({ page }) => {
    // Abrir feed de actividad en tiempo real
    await page.click('text=Administración');
    await page.click('text=Auditoría');
    await page.click('text=Feed en Vivo');
    
    // Esperar que cargue el feed
    await expect(page.locator('h1')).toContainText('Feed de Actividad en Vivo');
    
    // Verificar que el feed esté activo
    await expect(page.locator('[data-testid="live-indicator"]')).toBeVisible();
    await expect(page.locator('[data-testid="live-indicator"]')).toContainText('EN VIVO');
    
    // Realizar una acción en otra pestaña para generar actividad
    const newPage = await page.context().newPage();
    await newPage.goto('/login');
    await newPage.fill('input[name="email"]', 'admin@frutossecos.com');
    await newPage.fill('input[name="password"]', 'admin123');
    await newPage.click('button[type="submit"]');
    
    // Esperar login
    await newPage.waitForURL('/dashboard');
    
    // Realizar una acción
    await newPage.click('text=Administración');
    await newPage.click('text=Usuarios');
    
    // Volver a la página original y verificar que aparezca en el feed
    await page.bringToFront();
    
    // Esperar a que aparezca la nueva actividad en el feed
    await expect(page.locator('text=Navegó a Usuarios')).toBeVisible({ timeout: 5000 });
    
    // Verificar timestamp de la actividad
    await expect(page.locator('[data-testid="activity-timestamp"]')).toBeVisible();
    
    // Cerrar la página adicional
    await newPage.close();
  });
});
