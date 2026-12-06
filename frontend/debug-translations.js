/**
 * Script de depuración para verificar traducciones
 * Ejecutar en la consola del navegador en la página de listados
 */

// Verificar qué valores de status vienen del backend
console.log('=== DEBUG TRADUCCIONES ===');

// Para órdenes de compra
const orders = document.querySelectorAll('table tbody tr');
console.log(`\nÓrdenes encontradas: ${orders.length}`);
orders.forEach((row, i) => {
  const cells = row.querySelectorAll('td');
  if (cells.length > 4) {
    const statusCell = cells[4]; // Columna de estado
    console.log(`Orden ${i + 1} - Estado mostrado: "${statusCell.textContent.trim()}"`);
  }
});

// Verificar traducciones cargadas
if (window.i18next) {
  console.log('\n=== TRADUCCIONES CARGADAS ===');
  console.log('Idioma actual:', window.i18next.language);
  console.log('Namespaces:', window.i18next.options.ns);
  
  // Verificar traducciones de estados
  const testStatuses = ['To Bill', 'To_Bill', 'Draft', 'Submitted', 'In Progress', 'In_Progress'];
  console.log('\n=== PRUEBA DE TRADUCCIONES ===');
  testStatuses.forEach(status => {
    const translated = window.i18next.t(`common:statuses.${status}`);
    console.log(`"${status}" → "${translated}"`);
  });
}
