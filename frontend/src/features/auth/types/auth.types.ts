/**
 * 🔐 AUTH TYPES - Interfaces TypeScript
 * 
 * Domain Layer - Tipos puros sin dependencias externas.
 * Cumple con Clean Architecture.
 */

// 🔹 USER (datos de ERPNext - fuente de verdad única)
export interface User {
  email: string;
  fullName: string;
  image?: string;
  erpnextSid: string;
  lastLogin?: string;
}

// 🔹 AUTH TOKENS
export interface AuthTokens {
  accessToken: string;
  expiresIn: number;
}

// 🔹 AUTH STATE
export interface AuthState {
  user: User | null;
  tokens: AuthTokens | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
}

// 🔹 LOGIN CREDENTIALS
export interface LoginCredentials {
  email: string;
  password: string;
}

// 🔹 ERPNEXT LOGIN RESPONSE (raw from ERPNext API)
export interface ERPNextLoginResponse {
  sid: string;
  full_name: string;
  user_image: string;
}

// 🔹 LOGIN RESPONSE (from BFF)
export interface LoginResponse {
  success: true;
  data: {
    accessToken: string;
    expiresIn: number;
    user: User;
  };
}

// 🔹 ME RESPONSE
export interface MeResponse {
  success: true;
  data: User;
}

// 🔹 REFRESH RESPONSE
export interface RefreshResponse {
  success: true;
  data: {
    accessToken: string;
    expiresIn: number;
  };
}

// 🔹 LOGOUT RESPONSE
export interface LogoutResponse {
  success: true;
  message: string;
}

// 🔹 AUTH ERROR RESPONSE
export interface AuthErrorResponse {
  success: false;
  error: {
    code: 'INVALID_CREDENTIALS' | 'USER_NOT_FOUND' | 'TOKEN_EXPIRED' | 'UNAUTHORIZED';
    message: string;
  };
}

// 🔹 AUTH ERROR
export class AuthError extends Error {
  constructor(
    public code: AuthErrorResponse['error']['code'],
    message: string
  ) {
    super(message);
    this.name = 'AuthError';
  }
}
