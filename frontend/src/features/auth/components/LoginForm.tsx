/**
 * 🔐 LOGIN FORM - Formulario de inicio de sesión + Recuperación de Contraseña
 *
 * Presentation Layer - Componente UI.
 * Cumple con: 🟢 FRONTEND.md (responsive, WCAG 2.1, Shadcn/ui)
 * Auth via: 🔴 CRITICAL.md (ERPNext como fuente de verdad, vía NestJS BFF)
 */

'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { LanguageSwitcher } from '@/components/layout/language-switcher';
import { LoginSchema, type LoginFormData } from '../schemas/auth.schema';
import { useAuth } from '../hooks/useAuth';
import { authService } from '../services/authService';
import type { ApiError } from '@/lib/api/client';
import {
  Loader2,
  AlertCircle,
  Lock,
  Mail,
  Eye,
  EyeOff,
  CheckCircle2,
  ChevronRight,
  ArrowLeft,
  KeyRound,
  ShieldAlert,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useTranslation } from 'react-i18next';

type AuthViewMode = 'login' | 'forgot-step1' | 'forgot-step2';

export const LoginForm = () => {
  const { t } = useTranslation('auth');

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
      { score: 4, label: t('passwordStrength.strong'), color: 'bg-emerald-500' },
      { score: 5, label: t('passwordStrength.excellent'), color: 'bg-emerald-600' },
    ];
    return levels[score];
  };

  const { login, isLoggingIn, loginError } = useAuth();
  const [viewMode, setViewMode] = useState<AuthViewMode>('login');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);

  // Estado de recuperación de contraseña por correo
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [recoveryLoading, setRecoveryLoading] = useState(false);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [recoveryInfo, setRecoveryInfo] = useState<string | null>(null);
  const [devResetCode, setDevResetCode] = useState<string | null>(null);
  const [resetSuccessMessage, setResetSuccessMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isValid },
    watch,
  } = useForm<LoginFormData>({
    resolver: zodResolver(LoginSchema),
    mode: 'onChange',
  });

  const emailRegister = register('email');
  const passwordRegister = register('password');
  const watchedEmail = watch('email');
  const newPasswordStrength = getPasswordStrength(newPassword);

  const parsedLoginError = loginError as (ApiError & Error) | null;
  const loginErrorMessage = parsedLoginError?.message || null;
  const isAccountLocked = Boolean(
    parsedLoginError?.locked || parsedLoginError?.statusCode === 423
  );
  const isServerConnectionError = Boolean(
    parsedLoginError &&
      (parsedLoginError.statusCode === 0 ||
        parsedLoginError.statusCode === 502 ||
        parsedLoginError.statusCode === 503 ||
        parsedLoginError.statusCode === 504 ||
        /conexi[oó]n|network|servidor|failed to fetch/i.test(
          String(parsedLoginError.message || '')
        ))
  );
  const maxAttempts = parsedLoginError?.maxAttempts ?? 5;
  const failedAttempts = parsedLoginError?.failedAttempts ?? 0;
  const remainingAttempts = parsedLoginError?.remainingAttempts;

  const onSubmit = (data: LoginFormData) => {
    setResetSuccessMessage(null);
    login(data);
  };

  const openForgotPassword = () => {
    setRecoveryEmail(watchedEmail || '');
    setRecoveryCode('');
    setNewPassword('');
    setConfirmNewPassword('');
    setRecoveryError(null);
    setRecoveryInfo(null);
    setDevResetCode(null);
    setViewMode('forgot-step1');
  };

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoveryEmail.trim()) {
      setRecoveryError(t('recovery.errors.emailRequired'));
      return;
    }
    setRecoveryLoading(true);
    setRecoveryError(null);
    setRecoveryInfo(null);
    setDevResetCode(null);
    try {
      const res = await authService.forgotPassword(recoveryEmail.trim());
      setRecoveryInfo(res.message);
      if (res.devCode) setDevResetCode(res.devCode);
      setViewMode('forgot-step2');
    } catch (err: any) {
      setRecoveryError(err?.message || t('recovery.errors.sendFailed'));
    } finally {
      setRecoveryLoading(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryError(null);

    if (!/^\d{6}$/.test(recoveryCode.trim())) {
      setRecoveryError(t('recovery.errors.invalidCode'));
      return;
    }
    if (newPassword.length < 6) {
      setRecoveryError(t('recovery.errors.minPassword'));
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setRecoveryError(t('recovery.errors.passwordMismatch'));
      return;
    }

    setRecoveryLoading(true);
    try {
      const res = await authService.resetPassword({
        email: recoveryEmail.trim(),
        code: recoveryCode.trim(),
        newPassword,
      });
      setResetSuccessMessage(res.message);
      setViewMode('login');
    } catch (err: any) {
      setRecoveryError(err?.message || t('recovery.errors.resetFailed'));
    } finally {
      setRecoveryLoading(false);
    }
  };

  return (
    <div className="relative mx-auto w-full max-w-md">
      {/* Glow effect behind card */}
      <div className="pointer-events-none absolute -inset-1 rounded-2xl bg-gradient-to-r from-emerald-500/15 via-amber-500/15 to-emerald-600/15 opacity-60 blur-xl" />

      <Card className="relative border border-emerald-950/10 bg-white/95 shadow-2xl backdrop-blur-md dark:bg-card/95">
        <div className="absolute top-3 right-3 z-10">
          <LanguageSwitcher />
        </div>

        <CardHeader className="space-y-2.5 pt-5 pb-4 text-center sm:space-y-3 sm:pt-6 sm:pb-5">
          <div className="flex justify-center">
            {viewMode === 'login' ? (
              <div className="inline-flex items-center justify-center rounded-xl border border-emerald-950/10 bg-white px-3.5 py-2 shadow-xs">
                <img
                  src="/logo-real.png"
                  alt="Mani's Castle"
                  className="h-11 w-auto object-contain sm:h-12"
                />
              </div>
            ) : (
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-700 shadow-md">
                <KeyRound className="h-6 w-6 text-white" />
              </div>
            )}
          </div>

          <div className="space-y-1">
            <CardTitle className="text-xl font-bold text-emerald-800 sm:text-2xl dark:text-emerald-400">
              {viewMode === 'login' ? t('login.title') : t('recovery.title')}
            </CardTitle>
            <CardDescription className="text-xs sm:text-sm">
              {viewMode === 'login'
                ? t('login.subtitle')
                : viewMode === 'forgot-step1'
                  ? t('recovery.step1Subtitle')
                  : t('recovery.step2Subtitle')}
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 pb-5 sm:pb-6">
          {/* ================================================================= */}
          {/* VISTA 1: LOGIN NORMAL                                             */}
          {/* ================================================================= */}
          {viewMode === 'login' && (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              {resetSuccessMessage && (
                <Alert className="border-emerald-300 bg-emerald-50 text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <AlertDescription>{resetSuccessMessage}</AlertDescription>
                </Alert>
              )}

              {/* Email Field */}
              <div className="space-y-1.5">
                <Label htmlFor="email" className="text-sm font-medium">
                  {t('login.emailLabel')}
                </Label>
                <div className="relative">
                  <div className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2">
                    <Mail
                      className={cn(
                        'h-4 w-4 transition-colors duration-200',
                        focusedField === 'email' ? 'text-emerald-700' : 'text-muted-foreground'
                      )}
                    />
                  </div>
                  <Input
                    id="email"
                    type="text"
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    enterKeyHint="next"
                    placeholder={t('login.emailPlaceholder')}
                    {...emailRegister}
                    onFocus={() => setFocusedField('email')}
                    onBlur={(e) => {
                      emailRegister.onBlur(e);
                      setFocusedField(null);
                    }}
                    disabled={isLoggingIn}
                    aria-invalid={!!errors.email}
                    aria-describedby={errors.email ? 'email-error' : undefined}
                    className="h-11 bg-white pr-9 pl-10 transition-all duration-200 focus:ring-2 focus:ring-emerald-600/20"
                  />
                  {watchedEmail && !errors.email && (
                    <div className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    </div>
                  )}
                </div>
                {errors.email && (
                  <p
                    id="email-error"
                    className="flex items-center gap-1 text-xs text-destructive"
                    role="alert"
                  >
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {errors.email.message}
                  </p>
                )}
              </div>

              {/* Password Field */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="password" className="text-sm font-medium">
                    {t('login.passwordLabel')}
                  </Label>
                  <button
                    type="button"
                    onClick={openForgotPassword}
                    className="text-xs font-medium text-emerald-700 hover:text-emerald-800 hover:underline dark:text-emerald-400"
                  >
                    {t('login.forgotPassword')}
                  </button>
                </div>
                <div className="relative">
                  <div className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2">
                    <Lock
                      className={cn(
                        'h-4 w-4 transition-colors duration-200',
                        focusedField === 'password' ? 'text-emerald-700' : 'text-muted-foreground'
                      )}
                    />
                  </div>
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    enterKeyHint="done"
                    placeholder={t('login.passwordPlaceholder')}
                    {...passwordRegister}
                    onFocus={() => setFocusedField('password')}
                    onBlur={(e) => {
                      passwordRegister.onBlur(e);
                      setFocusedField(null);
                    }}
                    disabled={isLoggingIn}
                    aria-invalid={!!errors.password}
                    aria-describedby={errors.password ? 'password-error' : undefined}
                    className="h-11 bg-white pr-10 pl-10 transition-all duration-200 focus:ring-2 focus:ring-emerald-600/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground transition-colors hover:text-foreground"
                    aria-label={showPassword ? t('password.hide') : t('password.show')}
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>

                {errors.password && (
                  <p
                    id="password-error"
                    className="flex items-center gap-1 text-xs text-destructive"
                    role="alert"
                  >
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {errors.password.message}
                  </p>
                )}
              </div>

              {/* Alerta diferenciada: Servidor iniciando/sin red vs. Cuenta bloqueada vs. Credenciales inválidas */}
              {loginErrorMessage && (
                <div
                  role="alert"
                  className={cn(
                    'w-full rounded-xl border p-3 text-sm shadow-2xs',
                    isAccountLocked
                      ? 'border-red-500 bg-red-50 text-red-900 dark:bg-red-950/50 dark:text-red-200'
                      : isServerConnectionError
                        ? 'border-sky-300 bg-sky-50 text-sky-950 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-200'
                        : 'border-amber-400 bg-amber-50 text-amber-950 dark:bg-amber-950/40 dark:text-amber-200'
                  )}
                >
                  <div className="flex w-full items-start gap-2.5">
                    {isAccountLocked ? (
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                    ) : isServerConnectionError ? (
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
                    ) : (
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    )}
                    <div className="min-w-0 flex-1 space-y-1.5 leading-snug">
                      <p className="font-semibold">
                        {isAccountLocked
                          ? t('login.alerts.lockedTitle')
                          : isServerConnectionError
                            ? t('login.alerts.serverTitle')
                            : t('login.alerts.invalidTitle')}
                      </p>
                      <p className="text-xs opacity-90">
                        {isServerConnectionError
                          ? t('login.alerts.serverDescription')
                          : loginErrorMessage}
                      </p>

                      {typeof remainingAttempts === 'number' &&
                        !isAccountLocked &&
                        !isServerConnectionError && (
                          <div className="space-y-1 pt-1">
                            <div className="flex justify-between text-xs font-medium">
                              <span>
                                {t('login.alerts.failedAttempts')}: {failedAttempts} / {maxAttempts}
                              </span>
                              <span>
                                {t('login.alerts.remaining')}: {remainingAttempts}
                              </span>
                            </div>
                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-amber-200">
                              <div
                                className="h-full bg-red-500 transition-all"
                                style={{
                                  width: `${Math.min(100, (failedAttempts / maxAttempts) * 100)}%`,
                                }}
                              />
                            </div>
                          </div>
                        )}

                      {isAccountLocked && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={openForgotPassword}
                          className="mt-1 h-8 border-red-300 bg-white text-red-800 hover:bg-red-100"
                        >
                          <Mail className="mr-1.5 h-3.5 w-3.5" />
                          {t('login.alerts.recoverByEmail')}
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Submit Button */}
              <Button
                type="submit"
                className={cn(
                  'h-11 w-full bg-emerald-700 font-semibold text-white shadow-sm transition-all duration-200 hover:bg-emerald-800',
                  isValid && !isLoggingIn
                    ? 'active:scale-[0.99]'
                    : 'cursor-not-allowed opacity-55'
                )}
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
            </form>
          )}

          {/* ================================================================= */}
          {/* VISTA 2: RECUPERACIÓN PASO 1 (SOLICITAR CÓDIGO AL CORREO)         */}
          {/* ================================================================= */}
          {viewMode === 'forgot-step1' && (
            <form onSubmit={handleRequestCode} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="recovery-email">{t('recovery.emailLabel')}</Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="recovery-email"
                    type="text"
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    placeholder={t('recovery.emailPlaceholder')}
                    value={recoveryEmail}
                    onChange={(e) => setRecoveryEmail(e.target.value)}
                    disabled={recoveryLoading}
                    className="h-11 bg-white pl-10"
                    required
                  />
                </div>
              </div>

              {recoveryError && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{recoveryError}</AlertDescription>
                </Alert>
              )}

              <Button
                type="submit"
                className="h-11 w-full bg-emerald-700 font-semibold text-white hover:bg-emerald-800"
                disabled={recoveryLoading}
              >
                {recoveryLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {t('recovery.sendingCode')}
                  </>
                ) : (
                  <>
                    <Mail className="mr-2 h-4 w-4" />
                    {t('recovery.sendCode')}
                  </>
                )}
              </Button>

              <Button
                type="button"
                variant="ghost"
                className="w-full"
                onClick={() => setViewMode('login')}
              >
                <ArrowLeft className="mr-2 h-4 w-4" />
                {t('recovery.backToLogin')}
              </Button>
            </form>
          )}

          {/* ================================================================= */}
          {/* VISTA 3: RECUPERACIÓN PASO 2 (CÓDIGO + NUEVA CONTRASEÑA)          */}
          {/* ================================================================= */}
          {viewMode === 'forgot-step2' && (
            <form onSubmit={handleConfirmReset} className="space-y-4">
              {recoveryInfo && (
                <Alert className="border-emerald-300 bg-emerald-50 text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <AlertDescription className="space-y-1 text-xs">
                    <p>{recoveryInfo}</p>
                    {devResetCode && (
                      <p className="font-mono font-bold text-emerald-800">
                        {t('recovery.localCode')}: {devResetCode}
                      </p>
                    )}
                  </AlertDescription>
                </Alert>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="recovery-code">{t('recovery.codeLabel')}</Label>
                <Input
                  id="recovery-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="123456"
                  value={recoveryCode}
                  onChange={(e) => setRecoveryCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="h-11 bg-white text-center font-mono text-lg tracking-[0.4em]"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="new-password">{t('recovery.newPasswordLabel')}</Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="new-password"
                    type={showNewPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder={t('recovery.newPasswordPlaceholder')}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="h-11 bg-white pr-10 pl-10"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    aria-label={showNewPassword ? t('password.hide') : t('password.show')}
                    tabIndex={-1}
                  >
                    {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>

                {newPassword.length > 0 && (
                  <div className="space-y-1 pt-0.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">{t('passwordStrength.label')}</span>
                      <span
                        className={cn(
                          'font-medium',
                          newPasswordStrength.score >= 3
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-orange-600 dark:text-orange-400'
                        )}
                      >
                        {newPasswordStrength.label}
                      </span>
                    </div>
                    <div className="h-1 overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all duration-300',
                          newPasswordStrength.color
                        )}
                        style={{ width: `${(newPasswordStrength.score / 5) * 100}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="confirm-new-password">{t('recovery.confirmPasswordLabel')}</Label>
                <Input
                  id="confirm-new-password"
                  type={showNewPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder={t('recovery.confirmPasswordPlaceholder')}
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  className="h-11 bg-white"
                  required
                />
              </div>

              {recoveryError && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{recoveryError}</AlertDescription>
                </Alert>
              )}

              <Button
                type="submit"
                className="h-11 w-full bg-emerald-700 font-semibold text-white hover:bg-emerald-800"
                disabled={recoveryLoading}
              >
                {recoveryLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {t('recovery.updatingPassword')}
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="mr-2 h-4 w-4" />
                    {t('recovery.savePassword')}
                  </>
                )}
              </Button>

              <div className="flex items-center justify-between gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setViewMode('forgot-step1')}
                >
                  {t('recovery.resendCode')}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setViewMode('login')}
                >
                  <ArrowLeft className="mr-1 h-4 w-4" />
                  {t('recovery.backToLogin')}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
