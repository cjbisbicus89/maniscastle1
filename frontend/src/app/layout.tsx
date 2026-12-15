import Providers from '@/components/layout/providers';
import { Toaster } from '@/components/ui/sonner';
import { fontVariables } from '@/components/themes/font.config';
import { DEFAULT_THEME, THEMES } from '@/components/themes/theme.config';
import ThemeProvider from '@/components/themes/theme-provider';
import { I18nProvider } from '@/components/ui/i18n-provider';
import { cn } from '@/lib/utils';
import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import NextTopLoader from 'nextjs-toploader';
import { NuqsAdapter } from 'nuqs/adapters/next/app';
import { BRANDING } from '@/config/branding.config';
import '../styles/globals.css';
import '../styles/logo-styles.css';

const META_THEME_COLORS = {
  light: '#ffffff',
  dark: '#09090b'
};

export const metadata: Metadata = {
  title: {
    default: BRANDING.metadata.title,
    template: BRANDING.metadata.titleTemplate,
  },
  description: BRANDING.description,
};

export const viewport: Viewport = {
  themeColor: META_THEME_COLORS.light
};

export default async function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  // 🔥 FORZAR TEMA FRUTOS-SECOS SIEMPRE
  const themeToApply = 'frutos-secos';

  return (
    <html lang='es' suppressHydrationWarning data-theme={themeToApply}>
      <head>
        <meta name="theme-color" content={META_THEME_COLORS.light} />
      </head>
      <body
        className={cn(
          'bg-background overflow-x-hidden overscroll-none font-sans antialiased',
          fontVariables
        )}
      >
        <NextTopLoader color='var(--primary)' showSpinner={false} />
        <NuqsAdapter>
          <ThemeProvider
            attribute='class'
            defaultTheme='frutos-secos'
            enableSystem={false}
            disableTransitionOnChange
            enableColorScheme={false}
          >
            <Providers activeThemeValue={themeToApply}>
              <I18nProvider>
                <Toaster />
                {children}
              </I18nProvider>
            </Providers>
          </ThemeProvider>
        </NuqsAdapter>
      </body>
    </html>
  );
}

