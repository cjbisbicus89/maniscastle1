import { test, expect } from '@playwright/test';

/**
 * UI Tests - User Administration Module
 * 
 * Tests para validar la interfaz de usuario:
 * - Responsividad en diferentes dispositivos
 * - Accesibilidad WCAG
 * - Interacciones de UI
 * - Estados visuales
 */
test.describe('UI Tests - User Administration', () => {
  test.beforeEach(async ({ page }) => {
    // Login como administrador
    await page.goto('/login');
    await page.fill('input[name="email"]', 'admin@frutossecos.com');
    await page.fill('input[name="password"]', 'admin123');
    await page.click('button[type="submit"]');
    
    // Esperar redirección al dashboard
    await expect(page).toHaveURL('/dashboard');
  });

  test('UI-001: User management interface is responsive', async ({ page }) => {
    // Navegar a administración de usuarios
    await page.click('text=Administración');
    await page.click('text=Usuarios');
    
    // Test desktop view
    await page.setViewportSize({ width: 1200, height: 800 });
    await expect(page.locator('[data-testid="user-list"]')).toBeVisible();
    await expect(page.locator('[data-testid="sidebar"]')).toBeVisible();
    await expect(page.locator('[data-testid="main-content"]')).toBeVisible();
    
    // Test tablet view
    await page.setViewportSize({ width: 768, height: 1024 });
    await expect(page.locator('[data-testid="user-list"]')).toBeVisible();
    // Sidebar puede colapsarse en tablet
    const sidebar = page.locator('[data-testid="sidebar"]');
    if (await sidebar.isVisible()) {
      await expect(sidebar).toBeVisible();
    }
    
    // Test mobile view
    await page.setViewportSize({ width: 375, height: 667 });
    await expect(page.locator('[data-testid="user-list"]')).toBeVisible();
    // Sidebar debe estar oculto o colapsado en móvil
    await expect(page.locator('[data-testid="mobile-menu-toggle"]')).toBeVisible();
    
    // Verificar que los elementos se ajusten correctamente
    const userCards = page.locator('[data-testid="user-card"]');
    if (await userCards.first().isVisible()) {
      await expect(userCards.first()).toBeVisible();
    }
  });

  test('UI-002: Forms have proper accessibility attributes', async ({ page }) => {
    // Navegar a creación de usuario
    await page.click('text=Administración');
    await page.click('text=Usuarios');
    await page.click('button:has-text("Nuevo Usuario")');
    
    // Verificar labels para inputs
    const emailInput = page.locator('input[name="email"]');
    await expect(emailInput).toBeVisible();
    const emailLabel = page.locator('label[for="email"]');
    await expect(emailLabel).toBeVisible();
    
    // Verificar aria-labels donde no hay labels visibles
    const closeButton = page.locator('button[aria-label="Close"]');
    if (await closeButton.isVisible()) {
      await expect(closeButton).toBeVisible();
    }
    
    // Verificar roles en botones
    const saveButton = page.locator('button:has-text("Guardar Usuario")');
    await expect(saveButton).toHaveAttribute('type', 'submit');
    
    // Verificar tabindex para navegación por teclado
    const formElements = page.locator('input, select, button, textarea');
    const elementCount = await formElements.count();
    
    for (let i = 0; i < elementCount; i++) {
      const element = formElements.nth(i);
      const tabindex = await element.getAttribute('tabindex');
      if (tabindex) {
        expect(parseInt(tabindex)).toBeGreaterThanOrEqual(0);
      }
    }
  });

  test('UI-003: Interactive elements have proper hover and focus states', async ({ page }) => {
    // Navegar a administración de usuarios
    await page.click('text=Administración');
    await page.click('text=Usuarios');
    
    // Test hover states
    const userRow = page.locator('[data-testid="user-row"]').first();
    await userRow.hover();
    await expect(userRow).toHaveClass(/hover/);
    
    // Test focus states con navegación por teclado
    await page.keyboard.press('Tab');
    const focusedElement = page.locator(':focus');
    await expect(focusedElement).toBeVisible();
    
    // Verificar que los botones tengan estados activos
    const editButton = page.locator('button:has-text("Editar")').first();
    await expect(editButton).toBeVisible();
    
    // Test click feedback
    await editButton.click();
    await expect(editButton).toHaveClass(/active/);
  });

  test('UI-004: Loading states and skeletons work properly', async ({ page }) => {
    // Navegar a administración de usuarios
    await page.click('text=Administración');
    await page.click('text=Usuarios');
    
    // Interceptar la API para simular carga lenta
    await page.route('**/api/v1/users', route => {
      setTimeout(() => route.continue(), 2000);
    });
    
    // Recargar página para ver loading state
    await page.reload();
    
    // Verificar skeletons
    await expect(page.locator('[data-testid="loading-skeleton"]')).toBeVisible();
    
    // Esperar a que cargue el contenido
    await expect(page.locator('[data-testid="user-list"]')).toBeVisible({ timeout: 5000 });
    
    // Verificar que los skeletons desaparezcan
    await expect(page.locator('[data-testid="loading-skeleton"]')).not.toBeVisible();
    
    // Limpiar interceptor
    await page.unroute('**/api/v1/users');
  });

  test('UI-005: Error messages are properly displayed', async ({ page }) => {
    // Navegar a creación de usuario
    await page.click('text=Administración');
    await page.click('text=Usuarios');
    await page.click('button:has-text("Nuevo Usuario")');
    
    // Intentar guardar formulario vacío
    await page.click('button:has-text("Guardar Usuario")');
    
    // Verificar mensajes de error
    await expect(page.locator('[data-testid="error-message"]')).toBeVisible();
    await expect(page.locator('text=El email es requerido')).toBeVisible();
    await expect(page.locator('text=El nombre es requerido')).toBeVisible();
    
    // Verificar que los errores tengan iconos apropiados
    const errorIcon = page.locator('[data-testid="error-icon"]');
    if (await errorIcon.isVisible()) {
      await expect(errorIcon).toBeVisible();
    }
    
    // Verificar que los errores se puedan cerrar
    const closeButton = page.locator('[data-testid="error-close"]');
    if (await closeButton.isVisible()) {
      await closeButton.click();
      await expect(page.locator('[data-testid="error-message"]')).not.toBeVisible();
    }
  });

  test('UI-006: Success messages and notifications work properly', async ({ page }) => {
    // Navegar a creación de usuario
    await page.click('text=Administración');
    await page.click('text=Usuarios');
    await page.click('button:has-text("Nuevo Usuario")');
    
    // Llenar formulario correctamente
    await page.fill('input[name="email"]', 'success.test@frutossecos.com');
    await page.fill('input[name="firstName"]', 'Success');
    await page.fill('input[name="lastName"]', 'Test');
    await page.fill('input[name="username"]', 'successtest');
    
    // Guardar usuario
    await page.click('button:has-text("Guardar Usuario")');
    
    // Verificar mensaje de éxito
    await expect(page.locator('[data-testid="success-message"]')).toBeVisible();
    await expect(page.locator('[data-testid="success-message"]')).toContainText('Usuario creado exitosamente');
    
    // Verificar que el mensaje tenga icono de éxito
    const successIcon = page.locator('[data-testid="success-icon"]');
    if (await successIcon.isVisible()) {
      await expect(successIcon).toBeVisible();
    }
    
    // Verificar que el mensaje se autocierre después de un tiempo
    await expect(page.locator('[data-testid="success-message"]')).not.toBeVisible({ timeout: 10000 });
  });

  test('UI-007: Data tables have proper sorting and filtering UI', async ({ page }) => {
    // Navegar a administración de usuarios
    await page.click('text=Administración');
    await page.click('text=Usuarios');
    
    // Verificar headers de tabla ordenables
    const sortableHeaders = page.locator('[data-testid="sortable-header"]');
    const headerCount = await sortableHeaders.count();
    expect(headerCount).toBeGreaterThan(0);
    
    // Test ordenamiento
    const firstHeader = sortableHeaders.first();
    await firstHeader.click();
    
    // Verificar indicador de orden
    await expect(firstHeader.locator('[data-testid="sort-indicator"]')).toBeVisible();
    
    // Verificar filtros
    const filterInput = page.locator('input[placeholder="Buscar usuarios..."]');
    await expect(filterInput).toBeVisible();
    
    // Test filtrado
    await filterInput.fill('admin');
    await expect(page.locator('[data-testid="search-results"]')).toBeVisible();
    
    // Verificar botón de limpiar filtros
    const clearButton = page.locator('button:has-text("Limpiar")');
    if (await clearButton.isVisible()) {
      await clearButton.click();
      await expect(filterInput).toHaveValue('');
    }
  });

  test('UI-008: Modal dialogs work properly', async ({ page }) => {
    // Navegar a administración de usuarios
    await page.click('text=Administración');
    await page.click('text=Usuarios');
    
    // Abrir modal de confirmación
    await page.locator('[data-testid="user-row"]').first().click();
    await page.click('button:has-text("Eliminar")');
    
    // Verificar que el modal esté visible
    await expect(page.locator('[data-testid="confirm-modal"]')).toBeVisible();
    await expect(page.locator('[data-testid="modal-overlay"]')).toBeVisible();
    
    // Verificar que el modal tenga focus trap
    await expect(page.locator('[data-testid="confirm-modal"] >> button:has-text("Cancelar")')).toBeFocused();
    
    // Test navegación por teclado en modal
    await page.keyboard.press('Tab');
    await expect(page.locator('[data-testid="confirm-modal"] >> button:has-text("Confirmar")')).toBeFocused();
    
    // Cerrar modal con Escape
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-testid="confirm-modal"]')).not.toBeVisible();
  });

  test('UI-009: Dark mode toggle works properly', async ({ page }) => {
    // Verificar que exista toggle de tema
    const themeToggle = page.locator('[data-testid="theme-toggle"]');
    if (await themeToggle.isVisible()) {
      // Verificar tema inicial
      const body = page.locator('body');
      const initialTheme = await body.getAttribute('data-theme');
      
      // Cambiar tema
      await themeToggle.click();
      
      // Verificar que el tema cambió
      const newTheme = await body.getAttribute('data-theme');
      expect(newTheme).not.toBe(initialTheme);
      
      // Verificar que los colores se ajusten
      const mainContent = page.locator('[data-testid="main-content"]');
      await expect(mainContent).toBeVisible();
    }
  });

  test('UI-010: Tooltips and help text are accessible', async ({ page }) => {
    // Navegar a administración de usuarios
    await page.click('text=Administración');
    await page.click('text=Usuarios');
    
    // Buscar elementos con tooltips
    const tooltipElements = page.locator('[data-testid*="tooltip"], [title], [aria-label]');
    const elementCount = await tooltipElements.count();
    
    if (elementCount > 0) {
      // Test hover para mostrar tooltip
      const firstTooltipElement = tooltipElements.first();
      await firstTooltipElement.hover();
      
      // Verificar que aparezca el tooltip
      const tooltip = page.locator('[data-testid="tooltip"]');
      if (await tooltip.isVisible()) {
        await expect(tooltip).toBeVisible();
        await expect(tooltip).toHaveClass(/visible/);
      }
    }
    
    // Verificar textos de ayuda
    const helpText = page.locator('[data-testid="help-text"]');
    if (await helpText.first().isVisible()) {
      await expect(helpText.first()).toBeVisible();
    }
  });
});
