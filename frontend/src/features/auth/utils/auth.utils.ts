/**
 * 🔐 AUTH UTILS - Utilidades de autenticación
 * 
 * Funciones helper para manejo de sesión ERPNext (cookies + localStorage).
 */

const ACCESS_TOKEN_KEY = 'auth_access_token';
const USER_KEY = 'auth_user';
const ERPNEXT_SESSION_KEY = 'erpnext_session';

// 🔹 TOKEN STORAGE (Para compatibilidad con el frontend)
export const tokenStorage = {
  getAccessToken: (): string | null => {
    if (typeof window === 'undefined') return null;
    return localStorage.getItem(ACCESS_TOKEN_KEY);
  },

  setAccessToken: (token: string): void => {
    if (typeof window === 'undefined') return;
    localStorage.setItem(ACCESS_TOKEN_KEY, token);
  },

  // ERPNext usa cookies, no refresh tokens
  getRefreshToken: (): string | null => {
    return null;
  },

  setRefreshToken: (): void => {
    // No-op para ERPNext
  },

  clearTokens: (): void => {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(ACCESS_TOKEN_KEY);
  },
};

// 🔹 USER STORAGE
export const userStorage = {
  getUser: () => {
    if (typeof window === 'undefined') return null;
    const userStr = localStorage.getItem(USER_KEY);
    return userStr ? JSON.parse(userStr) : null;
  },

  setUser: (user: unknown): void => {
    if (typeof window === 'undefined') return;
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  },

  clearUser: (): void => {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(USER_KEY);
  },
};

// 🔹 TOKEN VALIDATION (Adaptado para ERPNext)
export const isTokenExpired = (token: string): boolean => {
  // ERPNext usa cookies con sesión, no expiran como JWT
  // Simplemente verificamos si existe el token indicador
  return !token || token === 'expired';
};

// 🔹 VERIFICAR SESIÓN ERPNext
export const isERPNextSessionValid = (): boolean => {
  if (typeof window === 'undefined') return false;
  const session = localStorage.getItem(ERPNEXT_SESSION_KEY);
  return session === 'active';
};

// 🔹 SETEAR SESIÓN ERPNext
export const setERPNextSession = (active: boolean): void => {
  if (typeof window === 'undefined') return;
  localStorage.setItem(ERPNEXT_SESSION_KEY, active ? 'active' : 'inactive');
};

// 🔹 CLEAR ALL AUTH DATA
export const clearAuthData = (): void => {
  tokenStorage.clearTokens();
  userStorage.clearUser();
  if (typeof window !== 'undefined') {
    localStorage.removeItem(ERPNEXT_SESSION_KEY);
  }
};
