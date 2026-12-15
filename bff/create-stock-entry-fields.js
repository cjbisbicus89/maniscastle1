/**
 * Script para crear Custom Fields en ERPNext para Stock Entry
 * Ejecutar: node create-stock-entry-fields.js
 */

const axios = require('axios');

const ERPNEXT_URL = 'http://localhost:8000';
const ERPNEXT_USER = 'Administrator';
const ERPNEXT_PASSWORD = 'admin';

const customFields = [
  { fieldname: 'workflow_state', fieldtype: 'Data', label: 'Estado de Flujo', reqd: 0, unique: 0, hidden: 0, read_only: 0, allow_on_submit: 1 },
  { fieldname: 'module_name', fieldtype: 'Data', label: 'Módulo', reqd: 0, unique: 0, hidden: 0, read_only: 0, allow_on_submit: 0 },
  { fieldname: 'alistador_name', fieldtype: 'Data', label: 'Alistador', reqd: 0, unique: 0, hidden: 0, read_only: 0, allow_on_submit: 1 },
  { fieldname: 'revisor_name', fieldtype: 'Data', label: 'Revisor', reqd: 0, unique: 0, hidden: 0, read_only: 0, allow_on_submit: 1 },
  { fieldname: 'canastilla_no', fieldtype: 'Data', label: 'Número de Canastilla', reqd: 0, unique: 0, hidden: 0, read_only: 0, allow_on_submit: 1 },
  { fieldname: 'canastillas_qty', fieldtype: 'Int', label: 'Cantidad de Canastillas', reqd: 0, unique: 0, hidden: 0, read_only: 0, allow_on_submit: 1 },
  { fieldname: 'bolsas_qty', fieldtype: 'Int', label: 'Cantidad de Bolsas', reqd: 0, unique: 0, hidden: 0, read_only: 0, allow_on_submit: 1 },
  { fieldname: 'cajas_qty', fieldtype: 'Int', label: 'Cantidad de Cajas', reqd: 0, unique: 0, hidden: 0, read_only: 0, allow_on_submit: 1 },
  { fieldname: 'vendedor_name', fieldtype: 'Data', label: 'Vendedor', reqd: 0, unique: 0, hidden: 0, read_only: 0, allow_on_submit: 1 },
  { fieldname: 'reception_verified', fieldtype: 'Check', label: 'Recepción Verificada', reqd: 0, unique: 0, hidden: 0, read_only: 0, allow_on_submit: 1 },
  { fieldname: 'delivery_confirmed', fieldtype: 'Check', label: 'Despacho Confirmado', reqd: 0, unique: 0, hidden: 0, read_only: 0, allow_on_submit: 1 },
  { fieldname: 'delivery_confirmed_by', fieldtype: 'Data', label: 'Confirmado Por', reqd: 0, unique: 0, hidden: 0, read_only: 0, allow_on_submit: 1 },
  { fieldname: 'delivery_confirmed_date', fieldtype: 'Date', label: 'Fecha de Confirmación', reqd: 0, unique: 0, hidden: 0, read_only: 0, allow_on_submit: 1 }
];

async function login() {
  const response = await axios.post(`${ERPNEXT_URL}/api/method/login`, { usr: ERPNEXT_USER, pwd: ERPNEXT_PASSWORD });
  return response.headers['set-cookie'];
}

async function createCustomField(cookie, field) {
  try {
    const response = await axios.post(
      `${ERPNEXT_URL}/api/resource/Custom Field`,
      { dt: 'Stock Entry', ...field },
      { headers: { Cookie: cookie, 'Content-Type': 'application/json' } }
    );
    console.log(`✅ Creado: ${field.fieldname} (${field.label})`);
    return response.data;
  } catch (error) {
    if (error.response?.data?.exc_type === 'DuplicateEntryError') {
      console.log(`⚠️  Ya existe: ${field.fieldname} (${field.label})`);
    } else {
      console.error(`❌ Error creando ${field.fieldname}:`, error.response?.data || error.message);
    }
    return null;
  }
}

(async () => {
  console.log('🚀 Creando Custom Fields en ERPNext para Stock Entry...');
  const cookie = await login();
  console.log('✅ Login exitoso');
  for (const field of customFields) {
    await createCustomField(cookie, field);
  }
  console.log('✅ Proceso completado');
})();
