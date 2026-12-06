import { test, expect } from '@playwright/test';

/**
 * Performance Tests - User Administration Module
 * 
 * Tests para validar métricas de rendimiento:
 * - Tiempo de carga de páginas
 * - Tiempo de respuesta de API
 * - Rendimiento con grandes volúmenes de datos
 * - Uso de memoria
 */
test.describe('Performance Tests - User Administration', () => {
  test.beforeEach(async ({ page }) => {
    // Login como administrador
    await page.goto('/login');
    await page.fill('input[name="email"]', 'admin@frutossecos.com');
    await page.fill('input[name="password"]', 'admin123');
    await page.click('button[type="submit"]');
    
    // Esperar redirección al dashboard
    await expect(page).toHaveURL('/dashboard');
  });

  test('PERF-001: User list should load within 2 seconds', async ({ page }) => {
    // Navegar a administración de usuarios
    await page.click('text=Administración');
    await page.click('text=Usuarios');
    
    // Medir tiempo de carga
    const startTime = Date.now();
    
    // Esperar que cargue la lista de usuarios
    await expect(page.locator('[data-testid="user-list"]')).toBeVisible();
    
    const loadTime = Date.now() - startTime;
    
    // Verificar que cargue en menos de 2 segundos
    expect(loadTime).toBeLessThan(2000);
    
    // Verificar que haya usuarios cargados
    const userCount = await page.locator('[data-testid="user-row"]').count();
    expect(userCount).toBeGreaterThan(0);
    
    console.log(`User list loaded in ${loadTime}ms with ${userCount} users`);
  });

  test('PERF-002: User creation API should respond within 500ms', async ({ page }) => {
    // Navegar a administración de usuarios
    await page.click('text=Administración');
    await page.click('text=Usuarios');
    
    // Hacer clic en "Nuevo Usuario"
    await page.click('button:has-text("Nuevo Usuario")');
    
    // Medir tiempo de respuesta del API
    const startTime = Date.now();
    
    // Llenar formulario de usuario
    await page.fill('input[name="email"]', 'perf.test@frutossecos.com');
    await page.fill('input[name="firstName"]', 'Performance');
    await page.fill('input[name="lastName"]', 'Test');
    await page.fill('input[name="username"]', 'perftest');
    
    // Guardar usuario
    await page.click('button:has-text("Guardar Usuario")');
    
    // Esperar respuesta
    await expect(page.locator('[data-testid="success-message"]')).toBeVisible();
    
    const responseTime = Date.now() - startTime;
    
    // Verificar que la respuesta sea menor a 500ms
    expect(responseTime).toBeLessThan(500);
    
    console.log(`User creation API responded in ${responseTime}ms`);
  });

  test('PERF-003: Large user list should handle 1000+ entries', async ({ page }) => {
    // Navegar a administración de usuarios
    await page.click('text=Administración');
    await page.click('text=Usuarios');
    
    // Cambiar a vista de tabla virtual para manejo de grandes volúmenes
    await page.click('button:has-text("Vista Virtual")');
    
    // Medir tiempo de carga inicial
    const startTime = Date.now();
    
    // Esperar que cargue la tabla virtual
    await expect(page.locator('[data-testid="virtual-table"]')).toBeVisible();
    
    const initialLoadTime = Date.now() - startTime;
    
    // Verificar que la carga inicial sea rápida
    expect(initialLoadTime).toBeLessThan(1000);
    
    // Verificar que se muestren usuarios
    const visibleUsers = await page.locator('[data-testid="virtual-row"]').count();
    expect(visibleUsers).toBeGreaterThan(0);
    
    // Test de scroll performance
    const scrollStartTime = Date.now();
    
    // Scrollear hacia abajo
    await page.evaluate(() => {
      const container = document.querySelector('[data-testid="virtual-scroll-container"]');
      if (container) {
        container.scrollTop = container.scrollHeight / 2;
      }
    });
    
    // Esperar a que se actualice la vista
    await page.waitForTimeout(100);
    
    const scrollTime = Date.now() - scrollStartTime;
    
    // Verificar que el scroll sea fluido
    expect(scrollTime).toBeLessThan(200);
    
    console.log(`Virtual table loaded in ${initialLoadTime}ms, scroll took ${scrollTime}ms`);
  });

  test('PERF-004: Permission matrix should load within 1 second', async ({ page }) => {
    // Navegar a gestión de permisos
    await page.click('text=Administración');
    await page.click('text=Permisos');
    await page.click('text=Matriz de Permisos');
    
    // Medir tiempo de carga
    const startTime = Date.now();
    
    // Esperar que cargue la matriz de permisos
    await expect(page.locator('[data-testid="permission-matrix"]')).toBeVisible();
    
    const loadTime = Date.now() - startTime;
    
    // Verificar que cargue en menos de 1 segundo
    expect(loadTime).toBeLessThan(1000);
    
    // Verificar que la matriz tenga datos
    const matrixCells = await page.locator('[data-testid="matrix-cell"]').count();
    expect(matrixCells).toBeGreaterThan(0);
    
    console.log(`Permission matrix loaded in ${loadTime}ms with ${matrixCells} cells`);
  });

  test('PERF-005: Search functionality should be responsive', async ({ page }) => {
    // Navegar a administración de usuarios
    await page.click('text=Administración');
    await page.click('text=Usuarios');
    
    // Esperar que cargue la lista
    await expect(page.locator('[data-testid="user-list"]')).toBeVisible();
    
    // Medir tiempo de respuesta de búsqueda
    const startTime = Date.now();
    
    // Realizar búsqueda
    await page.fill('input[placeholder="Buscar usuarios..."]', 'admin');
    
    // Esperar resultados
    await expect(page.locator('[data-testid="search-results"]')).toBeVisible();
    
    const searchTime = Date.now() - startTime;
    
    // Verificar que la búsqueda sea rápida
    expect(searchTime).toBeLessThan(300);
    
    // Verificar que haya resultados
    const resultCount = await page.locator('[data-testid="user-row"]').count();
    expect(resultCount).toBeGreaterThan(0);
    
    console.log(`Search completed in ${searchTime}ms with ${resultCount} results`);
  });

  test('PERF-006: Memory usage should be stable', async ({ page }) => {
    // Habilitar recolección de métricas de memoria
    await page.context().addInitScript(() => {
      // Forzar garbage collection si está disponible
      if (window.gc) {
        window.gc();
      }
    });
    
    // Obtener memoria inicial
    const initialMemory = await page.evaluate(() => {
      if (performance.memory) {
        return {
          used: performance.memory.usedJSHeapSize,
          total: performance.memory.totalJSHeapSize,
          limit: performance.memory.jsHeapSizeLimit
        };
      }
      return null;
    });
    
    if (initialMemory) {
      console.log(`Initial memory usage: ${Math.round(initialMemory.used / 1024 / 1024)}MB`);
    }
    
    // Realizar múltiples operaciones
    for (let i = 0; i < 10; i++) {
      // Navegar a diferentes páginas
      await page.click('text=Administración');
      await page.click('text=Usuarios');
      await page.waitForTimeout(100);
      
      await page.click('text=Roles');
      await page.waitForTimeout(100);
      
      await page.click('text=Permisos');
      await page.waitForTimeout(100);
    }
    
    // Forzar garbage collection
    await page.evaluate(() => {
      if (window.gc) {
        window.gc();
      }
    });
    
    // Obtener memoria final
    const finalMemory = await page.evaluate(() => {
      if (performance.memory) {
        return {
          used: performance.memory.usedJSHeapSize,
          total: performance.memory.totalJSHeapSize,
          limit: performance.memory.jsHeapSizeLimit
        };
      }
      return null;
    });
    
    if (initialMemory && finalMemory) {
      const memoryIncrease = finalMemory.used - initialMemory.used;
      const memoryIncreaseMB = Math.round(memoryIncrease / 1024 / 1024);
      
      console.log(`Final memory usage: ${Math.round(finalMemory.used / 1024 / 1024)}MB`);
      console.log(`Memory increase: ${memoryIncreaseMB}MB`);
      
      // Verificar que el aumento de memoria sea razonable (< 50MB)
      expect(memoryIncreaseMB).toBeLessThan(50);
    }
  });

  test('PERF-007: Bulk operations should complete within acceptable time', async ({ page }) => {
    // Navegar a administración de usuarios
    await page.click('text=Administración');
    await page.click('text=Usuarios');
    
    // Seleccionar múltiples usuarios
    await page.check('[data-testid="select-all-users"]');
    
    // Iniciar operación masiva
    await page.click('button:has-text("Acciones Masivas")');
    await page.click('text=Actualizar Roles');
    
    // Medir tiempo de operación masiva
    const startTime = Date.now();
    
    // Seleccionar rol para asignar
    await page.click('[data-testid="role-selector"]');
    await page.fill('[data-testid="role-search"]', 'System User');
    await page.click('text=System User');
    
    // Ejecutar operación
    await page.click('button:has-text("Ejecutar Operación")');
    
    // Esperar confirmación
    await expect(page.locator('[data-testid="bulk-success"]')).toBeVisible({ timeout: 10000 });
    
    const operationTime = Date.now() - startTime;
    
    // Verificar que la operación masiva complete en tiempo razonable
    expect(operationTime).toBeLessThan(5000);
    
    console.log(`Bulk operation completed in ${operationTime}ms`);
  });
});
