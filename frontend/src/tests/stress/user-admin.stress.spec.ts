import { test, expect } from '@playwright/test';

/**
 * Stress Tests - User Administration Module
 * 
 * Tests para validar comportamiento bajo carga:
 * - Múltiples usuarios concurrentes
 * - Operaciones simultáneas
 * - Límites del sistema
 * - Recuperación de errores
 */
test.describe('Stress Tests - User Administration', () => {
  const CONCURRENT_USERS = 10;
  const OPERATIONS_PER_USER = 5;

  test('STRESS-001: Multiple concurrent user operations', async ({ page, context }) => {
    // Login como administrador principal
    await page.goto('/login');
    await page.fill('input[name="email"]', 'admin@frutossecos.com');
    await page.fill('input[name="password"]', 'admin123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL('/dashboard');

    // Crear múltiples páginas concurrentes
    const pages = [];
    for (let i = 0; i < CONCURRENT_USERS; i++) {
      const newPage = await context.newPage();
      await newPage.goto('/login');
      await newPage.fill('input[name="email"]', `stress.user${i}@frutossecos.com`);
      await newPage.fill('input[name="password"]', 'stress123');
      await newPage.click('button[type="submit"]');
      await newPage.waitForURL('/dashboard');
      pages.push(newPage);
    }

    // Realizar operaciones concurrentes
    const startTime = Date.now();
    const operations = [];

    for (let i = 0; i < pages.length; i++) {
      const page = pages[i];
      const userOperations = [];

      for (let j = 0; j < OPERATIONS_PER_USER; j++) {
        userOperations.push(
          page.click('text=Administración'),
          page.click('text=Usuarios'),
          page.waitForTimeout(100),
          page.click('text=Roles'),
          page.waitForTimeout(100),
          page.click('text=Permisos'),
          page.waitForTimeout(100)
        );
      }

      operations.push(Promise.all(userOperations));
    }

    // Esperar que todas las operaciones completen
    await Promise.all(operations);
    const totalTime = Date.now() - startTime;

    // Verificar que el sistema maneje la carga
    expect(totalTime).toBeLessThan(30000); // 30 segundos máximo

    // Cerrar páginas adicionales
    for (const page of pages) {
      await page.close();
    }

    console.log(`Concurrent operations completed in ${totalTime}ms`);
  });

  test('STRESS-002: Bulk user creation stress test', async ({ page }) => {
    // Login como administrador
    await page.goto('/login');
    await page.fill('input[name="email"]', 'admin@frutossecos.com');
    await page.fill('input[name="password"]', 'admin123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL('/dashboard');

    // Navegar a administración de usuarios
    await page.click('text=Administración');
    await page.click('text=Usuarios');

    // Iniciar creación masiva
    await page.click('button:has-text("Importar/Exportar")');
    await page.click('text=Importar Usuarios');

    // Preparar datos de prueba (50 usuarios)
    const userData = [];
    for (let i = 0; i < 50; i++) {
      userData.push({
        email: `bulk.user${i}@frutossecos.com`,
        firstName: `Bulk${i}`,
        lastName: `User${i}`,
        username: `bulkuser${i}`,
        userType: 'System User'
      });
    }

    // Subir archivo CSV con datos
    const csvContent = userData.map(user => 
      `${user.email},${user.firstName},${user.lastName},${user.username},${user.userType}`
    ).join('\n');

    // Simular carga de archivo
    await page.setInputFiles('input[type="file"]', {
      name: 'bulk_users.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(csvContent)
    });

    // Medir tiempo de procesamiento
    const startTime = Date.now();

    // Iniciar importación
    await page.click('button:has-text("Importar Usuarios")');

    // Esperar confirmación
    await expect(page.locator('[data-testid="import-success"]')).toBeVisible({ timeout: 60000 });

    const processingTime = Date.now() - startTime;

    // Verificar que el procesamiento sea razonable
    expect(processingTime).toBeLessThan(60000); // 60 segundos máximo

    // Verificar número de usuarios importados
    const successMessage = await page.locator('[data-testid="import-success"]').textContent();
    expect(successMessage).toContain('50 usuarios importados');

    console.log(`Bulk import of 50 users completed in ${processingTime}ms`);
  });

  test('STRESS-003: Permission matrix load test', async ({ page }) => {
    // Login como administrador
    await page.goto('/login');
    await page.fill('input[name="email"]', 'admin@frutossecos.com');
    await page.fill('input[name="password"]', 'admin123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL('/dashboard');

    // Navegar a matriz de permisos
    await page.click('text=Administración');
    await page.click('text=Permisos');
    await page.click('text=Matriz de Permisos');

    // Medir tiempo de carga inicial
    const startTime = Date.now();
    await expect(page.locator('[data-testid="permission-matrix"]')).toBeVisible();
    const initialLoadTime = Date.now() - startTime;

    // Realizar múltiples operaciones en la matriz
    const operations = [];
    for (let i = 0; i < 100; i++) {
      operations.push(
        page.locator('[data-testid="matrix-cell"]').nth(i % 20).click(),
        page.waitForTimeout(10)
      );
    }

    // Ejecutar operaciones
    const operationStartTime = Date.now();
    await Promise.all(operations);
    const operationTime = Date.now() - operationStartTime;

    // Guardar cambios
    await page.click('button:has-text("Guardar Cambios")');
    await expect(page.locator('[data-testid="success-message"]')).toBeVisible();

    const totalTime = Date.now() - startTime;

    // Verificar rendimiento
    expect(initialLoadTime).toBeLessThan(2000);
    expect(operationTime).toBeLessThan(5000);
    expect(totalTime).toBeLessThan(10000);

    console.log(`Permission matrix: load=${initialLoadTime}ms, operations=${operationTime}ms, total=${totalTime}ms`);
  });

  test('STRESS-004: Search performance under load', async ({ page }) => {
    // Login como administrador
    await page.goto('/login');
    await page.fill('input[name="email"]', 'admin@frutossecos.com');
    await page.fill('input[name="password"]', 'admin123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL('/dashboard');

    // Navegar a administración de usuarios
    await page.click('text=Administración');
    await page.click('text=Usuarios');

    // Realizar búsquedas concurrentes
    const searches = ['admin', 'user', 'test', 'bulk', 'system', 'manager', 'employee', 'guest', 'role', 'permission'];
    const searchPromises = [];

    for (const searchTerm of searches) {
      searchPromises.push(
        page.fill('input[placeholder="Buscar usuarios..."]', searchTerm),
        page.press('input[placeholder="Buscar usuarios..."]', 'Enter'),
        page.waitForTimeout(100),
        expect(page.locator('[data-testid="search-results"]')).toBeVisible({ timeout: 5000 })
      );
    }

    // Medir tiempo total de búsquedas
    const startTime = Date.now();
    await Promise.all(searchPromises);
    const totalTime = Date.now() - startTime;

    // Verificar que las búsquedas sean rápidas
    expect(totalTime).toBeLessThan(10000); // 10 segundos máximo

    console.log(`Concurrent searches completed in ${totalTime}ms`);
  });

  test('STRESS-005: Session management under load', async ({ page, context }) => {
    // Crear múltiples sesiones concurrentes
    const sessions = [];
    const sessionPromises = [];

    for (let i = 0; i < 20; i++) {
      const newPage = await context.newPage();
      
      const sessionPromise = (async () => {
        // Login concurrente
        await newPage.goto('/login');
        await newPage.fill('input[name="email"]', `session.user${i}@frutossecos.com`);
        await newPage.fill('input[name="password"]', 'session123');
        await newPage.click('button[type="submit"]');
        
        // Verificar login exitoso
        await newPage.waitForURL('/dashboard');
        
        // Realizar operaciones
        await newPage.click('text=Administración');
        await newPage.click('text=Usuarios');
        await newPage.waitForTimeout(100);
        
        // Verificar que la sesión esté activa
        const userName = await newPage.locator('[data-testid="current-user"]').textContent();
        expect(userName).toContain(`session.user${i}`);
        
        return { page: newPage, userId: i };
      })();

      sessionPromises.push(sessionPromise);
    }

    // Esperar que todas las sesiones se establezcan
    const startTime = Date.now();
    const establishedSessions = await Promise.all(sessionPromises);
    const sessionTime = Date.now() - startTime;

    // Verificar que todas las sesiones se establecieron
    expect(establishedSessions.length).toBe(20);
    expect(sessionTime).toBeLessThan(30000); // 30 segundos máximo

    // Realizar operaciones concurrentes en todas las sesiones
    const operationPromises = establishedSessions.map(({ page, userId }) => 
      page.click('text=Roles'),
      page.waitForTimeout(50),
      page.click('text=Permisos'),
      page.waitForTimeout(50)
    );

    const operationStartTime = Date.now();
    await Promise.all(operationPromises);
    const operationTime = Date.now() - operationStartTime;

    // Cerrar todas las sesiones
    for (const { page } of establishedSessions) {
      await page.close();
    }

    console.log(`Session management: ${sessionTime}ms for 20 sessions, operations: ${operationTime}ms`);
  });

  test('STRESS-006: Memory leak detection', async ({ page }) => {
    // Login como administrador
    await page.goto('/login');
    await page.fill('input[name="email"]', 'admin@frutossecos.com');
    await page.fill('input[name="password"]', 'admin123');
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL('/dashboard');

    // Realizar operaciones repetitivas para detectar memory leaks
    const iterations = 50;
    const memorySnapshots = [];

    for (let i = 0; i < iterations; i++) {
      // Navegar a diferentes páginas
      await page.click('text=Administración');
      await page.click('text=Usuarios');
      await page.waitForTimeout(100);

      await page.click('text=Roles');
      await page.waitForTimeout(100);

      await page.click('text=Permisos');
      await page.waitForTimeout(100);

      // Capturar snapshot de memoria (si está disponible)
      const memorySnapshot = await page.evaluate(() => {
        if (performance.memory) {
          return {
            used: performance.memory.usedJSHeapSize,
            total: performance.memory.totalJSHeapSize
          };
        }
        return null;
      });

      if (memorySnapshot) {
        memorySnapshots.push(memorySnapshot);
      }

      // Forzar garbage collection periódicamente
      if (i % 10 === 0) {
        await page.evaluate(() => {
          if (window.gc) {
            window.gc();
          }
        });
      }
    }

    // Analizar tendencias de memoria
    if (memorySnapshots.length > 0) {
      const initialMemory = memorySnapshots[0].used;
      const finalMemory = memorySnapshots[memorySnapshots.length - 1].used;
      const memoryIncrease = finalMemory - initialMemory;
      const memoryIncreaseMB = Math.round(memoryIncrease / 1024 / 1024);

      console.log(`Memory analysis: initial=${Math.round(initialMemory / 1024 / 1024)}MB, final=${Math.round(finalMemory / 1024 / 1024)}MB, increase=${memoryIncreaseMB}MB`);

      // Verificar que no haya memory leaks significativos
      expect(memoryIncreaseMB).toBeLessThan(100); // Aumento máximo de 100MB
    }
  });
});
