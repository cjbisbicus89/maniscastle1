import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

// Import translation files directly
import commonEs from '../../locales/es/common.json';
import navigationEs from '../../locales/es/navigation.json';
import authEs from '../../locales/es/auth.json';
import purchasesEs from '../../locales/es/purchases.json';
import usersEs from '../../locales/es/users.json';
import userListEs from '../../locales/es/userList.json';
import dashboardEs from '../../locales/es/dashboard.json';
import rolesEs from '../../locales/es/roles.json';
import permissionsEs from '../../locales/es/permissions.json';
import auditEs from '../../locales/es/audit.json';
import salesEs from '../../locales/es/sales.json';
import productionEs from '../../locales/es/production.json';
import inventoryEs from '../../locales/es/inventory.json';

import commonEn from '../../locales/en/common.json';
import navigationEn from '../../locales/en/navigation.json';
import authEn from '../../locales/en/auth.json';
import purchasesEn from '../../locales/en/purchases.json';
import usersEn from '../../locales/en/users.json';
import userListEn from '../../locales/en/userList.json';
import dashboardEn from '../../locales/en/dashboard.json';
import rolesEn from '../../locales/en/roles.json';
import permissionsEn from '../../locales/en/permissions.json';
import auditEn from '../../locales/en/audit.json';
import salesEn from '../../locales/en/sales.json';
import productionEn from '../../locales/en/production.json';
import inventoryEn from '../../locales/en/inventory.json';

// Initialize i18n with professional configuration
i18n
  .use(initReactI18next)
  .init({
    // Default language
    lng: 'es',
    fallbackLng: 'es',
    debug: false,
    interpolation: {
      escapeValue: false,
    },
    defaultNS: 'common',
    ns: ['common', 'users', 'userList', 'navigation', 'auth', 'purchases', 'sales', 'production', 'inventory', 'dashboard', 'roles', 'permissions', 'audit'],
    react: {
      useSuspense: false,
    },
    keySeparator: '.',
    nsSeparator: ':',
    ignoreJSONStructure: false,
    resources: {
      es: {
        common: commonEs,
        navigation: navigationEs,
        auth: authEs,
        purchases: purchasesEs,
        users: usersEs,
        userList: userListEs,
        dashboard: dashboardEs,
        roles: rolesEs,
        permissions: permissionsEs,
        audit: auditEs,
        sales: salesEs,
        production: productionEs,
        inventory: inventoryEs,
      },
      en: {
        common: commonEn,
        navigation: navigationEn,
        auth: authEn,
        purchases: purchasesEn,
        users: usersEn,
        userList: userListEn,
        dashboard: dashboardEn,
        roles: rolesEn,
        permissions: permissionsEn,
        audit: auditEn,
        sales: salesEn,
        production: productionEn,
        inventory: inventoryEn,
      },
    },
  });

export default i18n;
