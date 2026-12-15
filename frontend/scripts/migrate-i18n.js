#!/usr/bin/env node
/**
 * 🌐 SCRIPT DE MIGRACIÓN i18n - ERP FRUTOS SECOS
 * 
 * Este script ayuda a migrar componentes de strings hardcoded a i18n.
 * 
 * Uso:
 *   node scripts/migrate-i18n.js src/features/users/components/UserList.tsx
 *   node scripts/migrate-i18n.js src/features/auth/components/LogoutButton.tsx
 */

const fs = require('fs');
const path = require('path');

// Patrones para encontrar strings hardcoded
const PATTERNS = {
  // Strings entre comillas dobles que empiezan con mayúscula
  titleCaseStrings: /"[A-Z][a-zA-Z\s]{2,50}[a-z]"/g,
  // Placeholders
  placeholders: /placeholder="[^"]+"/g,
  // Labels
  labels: /label="[^"]+"/g,
  // Botones
  buttonTexts: /<Button[^>]*>([^<]+)<\/Button>/g,
  // Títulos de cards
  cardTitles: /<CardTitle[^>]*>([^<]+)<\/CardTitle>/g,
};

function analyzeFile(filePath) {
  console.log(`\n🔍 Analizando: ${filePath}`);
  
  const content = fs.readFileSync(filePath, 'utf-8');
  const found = {
    strings: [],
    placeholders: [],
    labels: [],
    buttons: [],
    titles: [],
  };

  // Buscar strings con mayúscula
  let match;
  while ((match = PATTERNS.titleCaseStrings.exec(content)) !== null) {
    if (!match[0].includes('className') && 
        !match[0].includes('href') && 
        !match[0].includes('src') &&
        !match[0].includes('api') &&
        !match[0].includes('http')) {
      found.strings.push(match[0].replace(/"/g, ''));
    }
  }

  // Buscar placeholders
  while ((match = PATTERNS.placeholders.exec(content)) !== null) {
    const text = match[0].replace('placeholder="', '').replace('"', '');
    if (/[A-Z]/.test(text) || /[a-z]{3,}/.test(text)) {
      found.placeholders.push(text);
    }
  }

  // Buscar labels
  while ((match = PATTERNS.labels.exec(content)) !== null) {
    const text = match[0].replace('label="', '').replace('"', '');
    if (/[A-Z]/.test(text) || /[a-z]{3,}/.test(text)) {
      found.labels.push(text);
    }
  }

  // Buscar botones
  while ((match = PATTERNS.buttonTexts.exec(content)) !== null) {
    const text = match[1].trim();
    if (text && !text.startsWith('{') && !text.includes('<')) {
      found.buttons.push(text);
    }
  }

  // Buscar títulos
  while ((match = PATTERNS.cardTitles.exec(content)) !== null) {
    const text = match[1].trim();
    if (text && !text.startsWith('{')) {
      found.titles.push(text);
    }
  }

  // Mostrar resultados
  console.log('\n📋 STRINGS ENCONTRADOS:');
  
  if (found.strings.length > 0) {
    console.log('\n📝 Strings con mayúscula:');
    found.strings.forEach(s => console.log(`  - "${s}"`));
  }

  if (found.placeholders.length > 0) {
    console.log('\n⌨️  Placeholders:');
    found.placeholders.forEach(s => console.log(`  - "${s}"`));
  }

  if (found.labels.length > 0) {
    console.log('\n🏷️  Labels:');
    found.labels.forEach(s => console.log(`  - "${s}"`));
  }

  if (found.buttons.length > 0) {
    console.log('\n🔘 Botones:');
    found.buttons.forEach(s => console.log(`  - "${s}"`));
  }

  if (found.titles.length > 0) {
    console.log('\n📌 Títulos:');
    found.titles.forEach(s => console.log(`  - "${s}"`));
  }

  // Generar JSON de traducción sugerido
  generateTranslationJSON(filePath, found);

  return found;
}

function generateTranslationJSON(filePath, found) {
  const fileName = path.basename(filePath, '.tsx');
  const namespace = fileName.toLowerCase().replace(/form|list|page|component/g, '');
  
  const translations = {};
  
  // Convertir strings a claves de traducción
  [...found.strings, ...found.placeholders, ...found.labels, ...found.buttons, ...found.titles]
    .filter((v, i, a) => a.indexOf(v) === i) // únicos
    .forEach(text => {
      const key = text.toLowerCase()
        .replace(/[^a-z0-9\s]/g, '')
        .replace(/\s+/g, '_')
        .substring(0, 30);
      
      if (key && text.length > 2) {
        translations[key] = text;
      }
    });

  if (Object.keys(translations).length > 0) {
    console.log('\n📄 JSON DE TRADUCCIÓN SUGERIDO:');
    console.log(`\n// public/locales/es/${namespace}.json`);
    console.log(JSON.stringify({ [namespace]: translations }, null, 2));
  }
}

function main() {
  const filePath = process.argv[2];
  
  if (!filePath) {
    console.log(`
🌐 MIGRADOR i18n - ERP FRUTOS SECOS

Uso:
  node scripts/migrate-i18n.js <ruta-del-componente>

Ejemplos:
  node scripts/migrate-i18n.js src/features/users/components/UserList.tsx
  node scripts/migrate-i18n.js src/features/auth/components/LogoutButton.tsx

El script analizará el archivo y generará:
  1. Lista de strings hardcoded encontrados
  2. JSON de traducción sugerido
  3. Instrucciones para migrar
    `);
    process.exit(1);
  }

  const fullPath = path.resolve(filePath);
  
  if (!fs.existsSync(fullPath)) {
    console.error(`❌ Archivo no encontrado: ${fullPath}`);
    process.exit(1);
  }

  analyzeFile(fullPath);

  console.log(`
✅ ANÁLISIS COMPLETADO

Próximos pasos:
1. Crear/actualizar: public/locales/es/${path.basename(filePath, '.tsx').toLowerCase()}.json
2. Agregar import: import { useTranslation } from 'react-i18next'
3. Agregar hook: const { t } = useTranslation('namespace')
4. Reemplazar strings: "Texto" → {t('key')}
5. Probar en español e inglés
`);
}

main();
