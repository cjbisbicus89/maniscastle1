import { FullConfig } from '@playwright/test';

/**
 * Global teardown para E2E tests
 * Limpia el entorno de testing después de ejecutar los tests
 */
async function globalTeardown(config: FullConfig) {
  console.log('🧹 Starting E2E test global teardown...');
  
  // Opcional: Limpiar datos de prueba
  // await cleanupTestData();
  
  // Opcional: Detener servicios de mock
  // await stopMockServices();
  
  console.log('✅ E2E test global teardown completed');
}

export default globalTeardown;
