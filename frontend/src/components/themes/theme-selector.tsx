'use client';

import { useThemeConfig } from '@/components/themes/active-theme';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';
import { Icons } from '../icons';
import { THEMES } from './theme.config';

export function ThemeSelector() {
  const { activeTheme, setActiveTheme } = useThemeConfig();

  return (
    <div className='flex items-center gap-2'>
      <Label htmlFor='theme-selector' className='sr-only'>
        Estilo visual
      </Label>
      <Select value={activeTheme} onValueChange={setActiveTheme}>
        <SelectTrigger
          id='theme-selector'
          title='Cambiar estilo visual del sistema'
          className='h-9 justify-start gap-1.5 *:data-[slot=select-value]:w-32 text-xs'
        >
          <span className='text-muted-foreground hidden sm:block'>
            <Icons.palette className='h-4 w-4' />
          </span>
          <span className='text-muted-foreground block sm:hidden'>Estilo</span>
          <SelectValue placeholder='Seleccionar estilo' />
        </SelectTrigger>
        <SelectContent align='end'>
          {THEMES.length > 0 && (
            <SelectGroup>
              <SelectLabel className='text-xs font-semibold'>
                Estilos Visuales
              </SelectLabel>
              {THEMES.map((theme) => (
                <SelectItem key={theme.value} value={theme.value} className='text-xs'>
                  {theme.name}
                </SelectItem>
              ))}
            </SelectGroup>
          )}
        </SelectContent>
      </Select>
    </div>
  );
}
