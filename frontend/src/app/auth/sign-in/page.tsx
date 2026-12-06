/**
 * 🔐 SIGN IN PAGE - Branding Mani's Castle
 */

import { LoginForm } from '@/features/auth/components/LoginForm';
import { LogoShadow } from '@/components/branding/logo-shadow';
import { BRANDING } from '@/config/branding.config';

export default function SignInPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{
      background: `linear-gradient(135deg, ${BRANDING.colors.gradientStart} 0%, ${BRANDING.colors.gradientMid} 50%, ${BRANDING.colors.gradientEnd} 100%)`
    }}>
      <div className="w-full max-w-md">
        {/* Logo con sombreado mejorado */}
        <div className="flex justify-center mb-8">
          <LogoShadow size="lg" />
        </div>
        
        {/* Formulario de login */}
        <LoginForm />
      </div>
    </div>
  );
}

