'use client';

import {
  ReactNode,
  createContext,
  useContext,
  useEffect,
  useState
} from 'react';

import { DEFAULT_THEME } from './theme.config';

const COOKIE_NAME = 'active_theme';

function setThemeCookie(theme: string) {
  if (typeof window === 'undefined') return;

  // 🔥 LIMPIAR COOKIES ANTES DE ESTABLECER
  document.cookie = `${COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax;`;
  document.cookie = `${COOKIE_NAME}=${theme}; path=/; max-age=31536000; SameSite=Lax; ${window.location.protocol === 'https:' ? 'Secure;' : ''}`;
}

type ThemeContextType = {
  activeTheme: string;
  setActiveTheme: (theme: string) => void;
};

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ActiveThemeProvider({
  children,
  initialTheme
}: {
  children: ReactNode;
  initialTheme?: string;
}) {
  // 🔥 FORZAR FRUTOS-SECOS SIEMPRE
  const themeToUse = 'frutos-secos';
  const [activeTheme, setActiveTheme] = useState<string>(themeToUse);

  useEffect(() => {
    // 🔥 FORZAR DATA-THEME FRUTOS-SECOS SIEMPRE
    const currentTheme = document.documentElement.getAttribute('data-theme');
    
    // Limpiar y establecer frutos-secos
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.setAttribute('data-theme', 'frutos-secos');
    
    // Limpiar cookies y establecer nueva
    setThemeCookie('frutos-secos');

    // Remove any theme classes from body (cleanup)
    Array.from(document.body.classList)
      .filter((className) => className.startsWith('theme-'))
      .forEach((className) => {
        document.body.classList.remove(className);
      });

    // Set data-theme on html element
    if (activeTheme) {
      document.documentElement.setAttribute('data-theme', activeTheme);
    }
  }, [activeTheme]);

  return (
    <ThemeContext.Provider value={{ activeTheme, setActiveTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useThemeConfig() {
  const context = useContext(ThemeContext);
  if (context === undefined) {
    throw new Error(
      'useThemeConfig must be used within an ActiveThemeProvider'
    );
  }
  return context;
}
