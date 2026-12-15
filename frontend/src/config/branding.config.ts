/**
 * 🏪 BRANDING CONFIG - Recursos centralizados de la marca
 * 
 * Archivo único de verdad para nombre, slogan, metadata y colores corporativos.
 * NINGÚN componente debe tener estos valores hardcodeados.
 * 
 * Cumple con: Open/Closed Principle - extensible sin modificar componentes.
 */

export const BRANDING = {
  /** Nombre comercial de la empresa */
  name: "Mani's Castle",

  /** Slogan corporativo */
  slogan: 'Crocantes a tu paladar',

  /** Descripción para metadata SEO */
  description: "Mani's Castle - Sistema de Gestión Integral",

  /** Texto del footer de seguridad en login */
  securityFooter: 'ERPNext Authentication',

  /** Textos del formulario de login */
  login: {
    title: "Mani's Castle",
    subtitle: 'Crocantes a tu paladar',
    submitButton: 'Iniciar Sesión',
    submittingButton: 'Iniciando sesión...',
    emailPlaceholder: 'Administrator o tu@email.com',
    passwordPlaceholder: '••••••••',
    emailLabel: 'Usuario / Email',
    passwordLabel: 'Contraseña',
  },

  /** Metadata para pestaña del navegador */
  metadata: {
    title: "Mani's Castle",
    titleTemplate: "%s | Mani's Castle",
    loginTitle: "Iniciar Sesión | Mani's Castle",
  },

  /** Colores corporativos (referencia, los reales están en frutos-secos.css) */
  colors: {
    primary: '#4CAF50',
    primaryLight: '#66BB6A',
    secondary: '#8D6E63',
    accent: '#FF9800',
    background: '#FAFAFA',
    gradientStart: '#E8F5E9',
    gradientMid: '#FFF3E0',
    gradientEnd: '#FFE0B2',
  },
} as const;

/** Tipo inferido del branding para uso en componentes */
export type BrandingConfig = typeof BRANDING;
