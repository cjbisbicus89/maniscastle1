# 🌐 GUÍA DE MIGRACIÓN i18n - FRONTEND COMPLETO

## 📋 ESTADO ACTUAL

✅ **Sistema i18n base**: Implementado (react-i18next)
✅ **Archivos de traducción**: Creados (es/en)
✅ **LoginForm**: ✅ MIGRADO (ejemplo completo)
✅ **Hook useTranslation**: Disponible

## 🎯 ESTRATEGIA DE MIGRACIÓN

### FASE 1: Componentes CRÍTICOS (Semana 1)
- [x] `auth/LoginForm.tsx` ✅
- [ ] `auth/LogoutButton.tsx`
- [ ] `profile/UserProfilePage.tsx`
- [ ] Componentes de navegación (sidebar, header)

### FASE 2: Módulo Users (Semana 2)
- [ ] `users/UserList.tsx`
- [ ] `users/UserForm.tsx`
- [ ] `users/RoleList.tsx`
- [ ] `users/PermissionMatrix.tsx`

### FASE 3: Dashboard y Navegación (Semana 3)
- [ ] Dashboard principal
- [ ] Menú de navegación
- [ ] User-nav component
- [ ] App-sidebar

### FASE 4: Módulos de Negocio (Semana 4)
- [ ] `products/`
- [ ] `lotes/`
- [ ] `humedad/`
- [ ] `kanban/`

### FASE 5: Testing y Optimización (Semana 5)
- [ ] Tests de i18n
- [ ] Revisión de consistencia
- [ ] Documentación

---

## 🔧 PATRÓN DE MIGRACIÓN

### Paso 1: Identificar textos hardcoded
```bash
# Buscar strings hardcoded en un archivo
grep -n '"[A-Z]' src/features/users/components/UserList.tsx | head -20
```

### Paso 2: Agregar claves al JSON de traducción
**Archivo**: `public/locales/es/users.json`
```json
{
  "userList": {
    "title": "Lista de Usuarios",
    "createButton": "Crear Usuario",
    "searchPlaceholder": "Buscar usuarios..."
  }
}
```

### Paso 3: Migrar el componente
```tsx
// ANTES ❌
<h1>Lista de Usuarios</h1>
<button>Crear Usuario</button>

// DESPUÉS ✅
const { t } = useTranslation('users');

<h1>{t('userList.title')}</h1>
<button>{t('userList.createButton')}</button>
```

---

## 🚀 COMANDO RÁPIDO DE MIGRACIÓN

Para migrar un componente completo:

```bash
# 1. Crear backup
cp src/features/X/Component.tsx src/features/X/Component.tsx.bak

# 2. Identificar todas las strings
npx i18next-scanner --config i18next-scanner.config.js src/features/X/Component.tsx

# 3. Reemplazar manualmente o usar script
# (ver scripts/migrate-to-i18n.js)
```

---

## 📁 ESTRUCTURA DE NAMESPACES

```
public/locales/
├── es/
│   ├── auth.json       ← Login, logout, validación
│   ├── common.json     ← Textos compartidos (ya existe ✅)
│   ├── users.json      ← Gestión de usuarios (ya existe ✅)
│   ├── navigation.json ← Menú, sidebar
│   ├── dashboard.json  ← Dashboard principal
│   ├── products.json   ← Módulo productos
│   └── errors.json     ← Mensajes de error
└── en/
    └── [mismos archivos]
```

---

## ✅ CHECKLIST DE MIGRACIÓN POR COMPONENTE

- [ ] Identificar todas las strings hardcoded
- [ ] Crear/actualizar archivo JSON del namespace
- [ ] Agregar `import { useTranslation } from 'react-i18next'`
- [ ] Agregar `const { t } = useTranslation('namespace')`
- [ ] Reemplazar strings: `"Texto"` → `{t('key')}`
- [ ] Manejar interpolaciones: `{t('key', { variable: value })}`
- [ ] Probar en español e inglés
- [ ] Verificar que no queden strings sin traducir

---

## 🎨 EJEMPLOS DE INTERPOLACIÓN

### Variables simples:
```json
// JSON
"welcome": "Bienvenido, {{name}}"

// Componente
{t('welcome', { name: 'Juan' })}  // → "Bienvenido, Juan"
```

### Pluralización:
```json
// JSON
"items": "{{count}} elementos",
"items_one": "1 elemento",
"items_other": "{{count}} elementos"

// Componente
{t('items', { count: 5 })}  // → "5 elementos"
```

### HTML básico:
```json
// JSON
"terms": "Acepto los <1>términos</1> y <2>condiciones</2>"

// Componente
import { Trans } from 'react-i18next';
<Trans i18nKey="terms" components={[<a href="/terms" />, <a href="/privacy" />]} />
```

---

## 🧪 TESTING DE i18n

```tsx
// Test que verifica traducciones
import { render } from '@testing-library/react';
import { I18nProvider } from '@/providers/i18n-provider';

it('should render in Spanish', () => {
  const { getByText } = render(
    <I18nProvider>
      <LoginForm />
    </I18nProvider>
  );
  
  expect(getByText('Iniciar Sesión')).toBeInTheDocument();
});
```

---

## 📊 MÉTRICAS DE ÉXITO

- [ ] 0 strings hardcoded en componentes
- [ ] 100% coverage de namespaces
- [ ] Cambio de idioma < 100ms
- [ ] No errores de consola
- [ ] Tests pasando en ambos idiomas

---

## 🆘 SOLUCIÓN DE PROBLEMAS

### Error: "Cannot find namespace 'auth'"
**Solución**: Verificar que `public/locales/es/auth.json` existe

### Error: "t is not a function"
**Solución**: Verificar que `useTranslation` está dentro del componente

### Texto no se traduce
**Solución**: Verificar que la clave existe en el JSON

---

**Fecha**: 2026-04-10
**Responsable**: Arquitecto Frontend Senior
**Estado**: En progreso 🔄
