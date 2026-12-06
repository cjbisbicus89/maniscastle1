/**
 * 🔐 LOGIN FORM - Formulario de inicio de sesión
 * 
 * Presentation Layer - Componente UI.
 * Cumple con: 🟢 FRONTEND.md (responsive, WCAG 2.1, Shadcn/ui)
 * Auth via: 🔴 CRITICAL.md (ERPNext como fuente de verdad)
 */

'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { LoginSchema, type LoginFormData } from '../schemas/auth.schema';
import { useAuth } from '../hooks/useAuth';
import { 
  Loader2, 
  AlertCircle, 
  Shield, 
  Lock, 
  Mail, 
  Eye, 
  EyeOff, 
  CheckCircle2,
  ChevronRight,
  Nut
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { BRANDING } from '@/config/branding.config';
import { useTranslation } from 'react-i18next';

export const LoginForm = () => {
  const { t } = useTranslation('auth'); // Namespace: auth
  
  // Helper function moved inside component to access t
  const getPasswordStrength = (password: string) => {
    if (!password) return { score: 0, label: '', color: '' };
    let score = 0;
    if (password.length >= 8) score++;
    if (password.length >= 12) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;
    const levels = [
      { score: 0, label: '', color: '' },
      { score: 1, label: t('passwordStrength.weak'), color: 'bg-red-500' },
      { score: 2, label: t('passwordStrength.fair'), color: 'bg-orange-500' },
      { score: 3, label: t('passwordStrength.good'), color: 'bg-yellow-500' },
      { score: 4, label: t('passwordStrength.strong'), color: 'bg-green-500' },
      { score: 5, label: t('passwordStrength.excellent'), color: 'bg-emerald-500' },
    ];
    return levels[score];
  };
  const { login, isLoggingIn, loginError } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isValid },
    watch,
  } = useForm<LoginFormData>({
    resolver: zodResolver(LoginSchema),
    mode: 'onChange',
  });

  const watchedEmail = watch('email');
  const watchedPassword = watch('password');
  const passwordStrength = getPasswordStrength(watchedPassword || '');

  const onSubmit = (data: LoginFormData) => {
    login(data);
  };

  return (
    <div className="relative w-full max-w-md mx-auto">
      {/* Glow effect behind card */}
      <div className="absolute -inset-1 bg-gradient-to-r from-green-500/20 via-amber-500/20 to-orange-500/20 rounded-2xl blur-xl opacity-60" />
      
      <Card className="relative border-0 shadow-2xl bg-card/95 backdrop-blur-md">
        <CardHeader className="space-y-4 pb-6 text-center">
          {/* Logo */}
          <div className="flex justify-center">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-green-600 to-green-700 rounded-2xl shadow-lg">
              <Nut className="h-8 w-8 text-white" />
            </div>
          </div>

          <div className="space-y-2">
            <CardTitle className="text-2xl font-bold text-green-800 dark:text-green-400">
              {t('login.title')}
            </CardTitle>
            <CardDescription>
              {t('login.subtitle')}
            </CardDescription>
          </div>

          {/* Badges */}
          <div className="flex items-center justify-center gap-2">
            <Badge variant="secondary" className="text-xs font-normal">
              <Lock className="h-3 w-3 mr-1" />
              {t('login.securityBadge')}
            </Badge>
            <Badge variant="outline" className="text-xs font-normal">
              <CheckCircle2 className="h-3 w-3 mr-1" />
              {t('login.erpBadge')}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-5">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            {/* Email Field */}
            <div className="space-y-2">
              <Label htmlFor="email" className="text-sm font-medium">
                {t('login.emailLabel')}
              </Label>
              <div className="relative">
                <div className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  <Mail className={cn(
                    "h-4 w-4 transition-colors duration-200",
                    focusedField === 'email' ? 'text-primary' : 'text-muted-foreground'
                  )} />
                </div>
                <Input
                  id="email"
                  type="text"
                  placeholder={t('login.emailPlaceholder')}
                  {...register('email')}
                  onFocus={() => setFocusedField('email')}
                  onBlur={() => setFocusedField(null)}
                  disabled={isLoggingIn}
                  aria-invalid={!!errors.email}
                  aria-describedby={errors.email ? 'email-error' : undefined}
                  className="pl-10 h-11 transition-all duration-200 focus:ring-2 focus:ring-primary/20"
                />
                {watchedEmail && !errors.email && (
                  <div className="absolute right-3 top-1/2 -translate-y-1/2">
                    <CheckCircle2 className="h-4 w-4 text-green-500" />
                  </div>
                )}
              </div>
              {errors.email && (
                <p 
                  id="email-error" 
                  className="text-sm text-destructive flex items-center gap-1"
                  role="alert"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  {errors.email.message}
                </p>
              )}
            </div>

            {/* Password Field */}
            <div className="space-y-2">
              <Label htmlFor="password" className="text-sm font-medium">
                {t('login.passwordLabel')}
              </Label>
              <div className="relative">
                <div className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                  <Lock className={cn(
                    "h-4 w-4 transition-colors duration-200",
                    focusedField === 'password' ? 'text-primary' : 'text-muted-foreground'
                  )} />
                </div>
                <Input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder={t('login.passwordPlaceholder')}
                  {...register('password')}
                  onFocus={() => setFocusedField('password')}
                  onBlur={() => setFocusedField(null)}
                  disabled={isLoggingIn}
                  aria-invalid={!!errors.password}
                  aria-describedby={errors.password ? 'password-error' : undefined}
                  className="pl-10 pr-10 h-11 transition-all duration-200 focus:ring-2 focus:ring-primary/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                  aria-label={showPassword ? t('password.hide') : t('password.show')}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              {/* Password Strength */}
              {watchedPassword && watchedPassword.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-muted-foreground">{t('passwordStrength.label')}</span>
                    <span className={cn(
                      "text-xs font-medium",
                      passwordStrength.score >= 3 ? "text-green-600 dark:text-green-400" : "text-orange-600 dark:text-orange-400"
                    )}>
                      {passwordStrength.label}
                    </span>
                  </div>
                  <div className="h-1 bg-muted rounded-full overflow-hidden">
                    <div 
                      className={cn("h-full rounded-full transition-all duration-500", passwordStrength.color)}
                      style={{ width: `${(passwordStrength.score / 5) * 100}%` }}
                    />
                  </div>
                </div>
              )}

              {errors.password && (
                <p 
                  id="password-error" 
                  className="text-sm text-destructive flex items-center gap-1"
                  role="alert"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  {errors.password.message}
                </p>
              )}
            </div>

            {/* Login Error */}
            {loginError && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  {loginError instanceof Error 
                    ? loginError.message 
                    : t('login.errors.loginFailed')}
                </AlertDescription>
              </Alert>
            )}

            {/* Submit Button */}
            <div className="space-y-2">
              <Button
                type="submit"
                className={cn(
                  'w-full h-11 font-medium transition-all duration-200',
                  isValid && !isLoggingIn
                    ? 'shadow-lg hover:shadow-xl hover:scale-[1.01] active:scale-[0.99]'
                    : 'opacity-60 cursor-not-allowed'
                )}
                style={{
                  background: isValid && !isLoggingIn
                    ? 'linear-gradient(135deg, #4CAF50 0%, #66BB6A 100%)'
                    : 'linear-gradient(135deg, #A5D6A7 0%, #C8E6C9 100%)',
                  color: 'white',
                }}
                disabled={!isValid || isLoggingIn}
                aria-label={t('login.aria.submit')}
              >
                {isLoggingIn ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {t('login.submittingButton')}
                  </>
                ) : (
                  <>
                    {t('login.submitButton')}
                    <ChevronRight className="ml-2 h-4 w-4" />
                  </>
                )}
              </Button>
              {/* Validation hint */}
              {!isValid && (
                <p className="text-xs text-center text-muted-foreground">
                  {!watchedEmail && !watchedPassword
                    ? t('login.validationHint.complete')
                    : !watchedEmail
                      ? t('login.validationHint.email')
                      : t('login.validationHint.password')}
                </p>
              )}
            </div>
          </form>

          <Separator />

          {/* Security Info */}
       
        </CardContent>
      </Card>
    </div>
  );
};
