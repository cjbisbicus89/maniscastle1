module.exports = {
  locales: ['es', 'en'],
  defaultLocale: 'es',
  defaultNS: 'common',
  pages: {
    '*': ['common', 'errors', 'navigation', 'users'],
    '/dashboard': ['dashboard', 'users', 'userList'],
    '/dashboard/user-admin': ['users', 'userList', 'common'],
    '/login': ['auth'],
    '/admin/users': ['users', 'userList', 'common'],
    '/admin/roles': ['roles', 'common'],
    '/admin/permissions': ['permissions', 'common'],
    '/admin/audit': ['audit', 'common']
  },
  loadLocaleFrom: (lng, ns) => `/locales/${lng}/${ns}.json`,
  interpolation: {
    prefix: '{{',
    suffix: '}}'
  },
  react: {
    useSuspense: false
  },
  debug: process.env.NODE_ENV === 'development'
};
