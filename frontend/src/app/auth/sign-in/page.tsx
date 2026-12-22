/**
 * 🔐 SIGN IN PAGE - Branding Mani's Castle
 */

import { LoginForm } from '@/features/auth/components/LoginForm';
import { BRANDING } from '@/config/branding.config';

export default function SignInPage() {
  return (
    <div
      className="flex min-h-dvh w-full flex-col overflow-y-auto px-3 py-4 sm:p-6"
      style={{
        background: `linear-gradient(135deg, ${BRANDING.colors.gradientStart} 0%, ${BRANDING.colors.gradientMid} 50%, ${BRANDING.colors.gradientEnd} 100%)`
      }}
    >
      <div className="mx-auto my-auto w-full max-w-md py-2">
        <LoginForm />
      </div>
    </div>
  );
}

