/**
 * 🔐 SESSION MANAGER - Gestión de Sesiones Expiradas
 * 
 * Servicio centralizado para manejar la expiración de sesiones.
 * Detecta 401 Unauthorized, limpia el estado y redirige al login.
 */

import { clearAuthData } from '@/features/auth/utils/auth.utils';

/**
 * Configuración del Session Manager
 */
interface SessionManagerConfig {
  /**
   * URL de redirección cuando la sesión expira
   */
  loginUrl: string;
  
  /**
   * Mensaje a mostrar cuando la sesión expira
   */
  sessionExpiredMessage: string;
  
  /**
   * Callback opcional para mostrar notificación
   */
  onSessionExpired?: (message: string) => void;
  
  /**
   * Flag para evitar múltiples redirecciones simultáneas
   */
  isRedirecting?: boolean;
}

class SessionManager {
  private config: SessionManagerConfig;

  constructor(config: Partial<SessionManagerConfig> = {}) {
    this.config = {
      loginUrl: '/auth/sign-in',
      sessionExpiredMessage: 'Tu sesión ha expirado. Por favor, inicia sesión nuevamente.',
      isRedirecting: false,
      ...config,
    };
  }

  /**
   * Manejar sesión expirada
   * 
   * Este método se llama cuando se detecta un 401 Unauthorized.
   * Realiza:
   * 1. Limpia todos los datos de autenticación
   * 2. Muestra notificación (si está configurado)
   * 3. Redirige al login
   */
  handleSessionExpired = async (error?: any): Promise<void> => {
    // Evitar múltiples redirecciones simultáneas (debounce)
    if (this.config.isRedirecting) {
      console.log('🔄 Ya se está redirigiendo, ignorando llamada duplicada');
      return;
    }

    this.config.isRedirecting = true;

    try {
      console.warn('🔐 Sesión expirada detectada - Limpiando y redirigiendo...');

      // 1. Limpiar datos de autenticación
      this.clearSession();

      // 2. No mostrar notificación; cierre silencioso
      // (el mensaje de sesión expirada fue deshabilitado para redirigir sin pintar)

      // 3. Redirigir al login
      if (typeof window !== 'undefined') {
        console.log('🚀 Redirigiendo silenciosamente a:', this.config.loginUrl);
        // Usar window.location.replace para evitar que el usuario regrese con "atrás"
        window.location.replace(this.config.loginUrl);
      }
    } catch (error) {
      console.error('Error al manejar sesión expirada:', error);
      // Fallback de emergencia
      if (typeof window !== 'undefined') {
        window.location.replace(this.config.loginUrl);
      }
    } finally {
      // Resetear el flag después de un tiempo
      setTimeout(() => {
        this.config.isRedirecting = false;
      }, 5000);
    }
  };

  /**
   * Limpiar la sesión del cliente
   */
  private clearSession(): void {
    try {
      // Limpiar localStorage
      clearAuthData();

      // Limpiar cualquier caché adicional
      if (typeof window !== 'undefined') {
        // Limpiar sessionStorage relacionado con auth
        sessionStorage.removeItem('session_expired');
        sessionStorage.removeItem('session_expired_message');
        
        // Limpiar cualquier cache de React Query (si está disponible)
        if ('window' in window && 'localStorage' in window) {
          localStorage.removeItem('react-query-broadcast-client');
        }
      }

      console.log('🔐 Sesión limpiada exitosamente');
    } catch (error) {
      console.error('Error al limpiar sesión:', error);
    }
  }

  /**
   * Verificar si hay un mensaje de sesión expirada pendiente
   */
  getSessionExpiredMessage(): string | null {
    if (typeof window === 'undefined') return null;
    
    const hasExpired = sessionStorage.getItem('session_expired');
    const message = sessionStorage.getItem('session_expired_message');
    
    if (hasExpired === 'true' && message) {
      // Limpiar después de leer
      sessionStorage.removeItem('session_expired');
      sessionStorage.removeItem('session_expired_message');
      return message;
    }
    
    return null;
  }

  /**
   * Configurar callback para notificación
   */
  setOnSessionExpired(callback: (message: string) => void): void {
    this.config.onSessionExpired = callback;
  }

  /**
   * Actualizar configuración
   */
  updateConfig(config: Partial<SessionManagerConfig>): void {
    this.config = { ...this.config, ...config };
  }
}

// 🔹 Instancia singleton del Session Manager
export const sessionManager = new SessionManager();

// 🔹 Hook para usar el Session Manager en componentes
export const useSessionManager = () => {
  return {
    handleSessionExpired: sessionManager.handleSessionExpired,
    getSessionExpiredMessage: sessionManager.getSessionExpiredMessage.bind(sessionManager),
    setOnSessionExpired: sessionManager.setOnSessionExpired.bind(sessionManager),
  };
};

export default SessionManager;
