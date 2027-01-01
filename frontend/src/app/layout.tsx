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
import '@fontsource-variable/inter';
import '../styles/globals.css';
import '../styles/logo-styles.css';

const META_THEME_COLORS = {
  light: '#047857',
  dark: '#09090b'
};

export const metadata: Metadata = {
  title: {
    default: BRANDING.metadata.title,
    template: BRANDING.metadata.titleTemplate,
  },
  description: BRANDING.description,
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: "Mani's Castle"
  },
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' }
    ],
    apple: [
      { url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }
    ]
  },
  formatDetection: {
    telephone: false
  }
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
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
      <body
        className={cn(
          'bg-background w-full max-w-full overflow-x-clip font-sans antialiased',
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

