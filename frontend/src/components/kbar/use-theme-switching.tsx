import { useRegisterActions } from 'kbar';
import { useTheme } from 'next-themes';
import { useThemeConfig } from '@/components/themes/active-theme';
import { THEMES } from '@/components/themes/theme.config';

const useThemeSwitching = () => {
  const { theme, setTheme } = useTheme();
  const { activeTheme, setActiveTheme } = useThemeConfig();

  const toggleDarkLight = () => {
    setTheme(theme === 'light' ? 'dark' : 'light');
  };

  const cycleTheme = () => {
    const currentIndex = THEMES.findIndex((t) => t.value === activeTheme);
    const nextIndex = (currentIndex + 1) % THEMES.length;
    setActiveTheme(THEMES[nextIndex].value);
  };

  const themeActions = [
    {
      id: 'toggleDarkLight',
      name: 'Alternar modo Claro / Oscuro',
      shortcut: ['m', 'o'],
      keywords: 'tema oscuro claro noche dia apariencia',
      section: 'Apariencia',
      subtitle: 'Cambiar entre modo claro y modo oscuro',
      perform: toggleDarkLight
    },
    {
      id: 'cycleTheme',
      name: 'Cambiar paleta de color',
      shortcut: ['t', 't'],
      keywords: 'paleta estilo colores tema frutos secos',
      section: 'Apariencia',
      subtitle: 'Alternar entre las paletas visuales disponibles',
      perform: cycleTheme
    },
    {
      id: 'setLightTheme',
      name: 'Activar modo Claro',
      keywords: 'claro dia blanco',
      section: 'Apariencia',
      perform: () => setTheme('light')
    },
    {
      id: 'setDarkTheme',
      name: 'Activar modo Oscuro',
      keywords: 'oscuro noche negro',
      section: 'Apariencia',
      perform: () => setTheme('dark')
    }
  ];

  useRegisterActions(themeActions, [theme, activeTheme]);
};

export default useThemeSwitching;
