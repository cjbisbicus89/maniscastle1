import React, { useState } from 'react';
import { useTranslationEnhanced } from '@/hooks/use-translation';
import { Button } from './button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from './dropdown-menu';
import { Globe, Check } from 'lucide-react';

interface LanguageSelectorProps {
  className?: string;
  variant?: 'default' | 'outline' | 'ghost' | 'secondary';
  size?: 'default' | 'sm' | 'lg' | 'icon';
  showFlag?: boolean;
  showName?: boolean;
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  className = '',
  variant = 'ghost',
  size = 'default',
  showFlag = true,
  showName = true,
}) => {
  const { currentLanguage, changeLanguage, getLanguageDisplayName, supportedLanguages } = useTranslationEnhanced();
  const [isOpen, setIsOpen] = useState(false);

  // Language flags (using emoji as simple flags)
  const languageFlags: Record<string, string> = {
    en: '🇺🇸',
    es: '🇪🇸',
    fr: '🇫🇷',
    de: '🇩🇪',
    it: '🇮🇹',
    pt: '🇵🇹',
    ru: '🇷🇺',
    zh: '🇨🇳',
    ja: '🇯🇵',
    ko: '🇰🇷',
    ar: '🇸🇦',
    he: '🇮🇱',
    fa: '🇮🇷',
  };

  const handleLanguageChange = async (lng: string) => {
    const success = await changeLanguage(lng);
    if (success) {
      setIsOpen(false);
      // Save preference to localStorage
      localStorage.setItem('i18nextLng', lng);
    }
  };

  const currentFlag = languageFlags[currentLanguage] || '🌐';
  const currentName = getLanguageDisplayName(currentLanguage);

  return (
    <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          variant={variant}
          size={size}
          className={`flex items-center gap-2 ${className}`}
        >
          <Globe className="h-4 w-4" />
          {showFlag && <span className="text-base">{currentFlag}</span>}
          {showName && <span className="hidden sm:inline">{currentName}</span>}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {supportedLanguages.map((lng) => {
          const flag = languageFlags[lng] || '🌐';
          const name = getLanguageDisplayName(lng);
          const isActive = lng === currentLanguage;

          return (
            <DropdownMenuItem
              key={lng}
              onClick={() => handleLanguageChange(lng)}
              className="flex items-center justify-between cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <span className="text-base">{flag}</span>
                <span>{name}</span>
              </div>
              {isActive && <Check className="h-4 w-4 text-green-600" />}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

// Compact version for mobile or tight spaces
export const LanguageSelectorCompact: React.FC<Omit<LanguageSelectorProps, 'showName' | 'size'>> = (props) => {
  return (
    <LanguageSelector
      {...props}
      size="icon"
      showName={false}
      className={props.className}
    />
  );
};

// Version with only flag and name (no globe icon)
export const LanguageSelectorMinimal: React.FC<Omit<LanguageSelectorProps, 'showFlag'>> = (props) => {
  return (
    <LanguageSelector
      {...props}
      showFlag={true}
      showName={true}
      className={props.className}
    />
  );
};

// Language switcher for settings page
export const LanguageSettings: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { currentLanguage, changeLanguage, getLanguageDisplayName, supportedLanguages } = useTranslationEnhanced();
  const [isChanging, setIsChanging] = useState(false);

  const handleLanguageChange = async (lng: string) => {
    setIsChanging(true);
    const success = await changeLanguage(lng);
    if (success) {
      localStorage.setItem('i18nextLng', lng);
    }
    setIsChanging(false);
  };

  return (
    <div className={`space-y-4 ${className}`}>
      <div className="space-y-2">
        <h3 className="text-lg font-semibold">Language Settings</h3>
        <p className="text-sm text-muted-foreground">
          Choose your preferred language for the interface.
        </p>
      </div>
      
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
        {supportedLanguages.map((lng) => {
          const name = getLanguageDisplayName(lng);
          const isActive = lng === currentLanguage;

          return (
            <Button
              key={lng}
              variant={isActive ? 'default' : 'outline'}
              onClick={() => handleLanguageChange(lng)}
              disabled={isChanging}
              className="justify-start h-auto p-3"
            >
              <div className="flex items-center gap-2 w-full">
                <span className="text-lg">
                  {lng === 'en' ? '🇺🇸' : lng === 'es' ? '🇪🇸' : '🌐'}
                </span>
                <div className="text-left">
                  <div className="font-medium">{name}</div>
                  <div className="text-xs text-muted-foreground">{lng.toUpperCase()}</div>
                </div>
              </div>
            </Button>
          );
        })}
      </div>
      
      {isChanging && (
        <div className="text-sm text-muted-foreground">
          Changing language...
        </div>
      )}
    </div>
  );
};

export default LanguageSelector;
