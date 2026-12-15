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
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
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
  Nut,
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
      { score: 4, label: t('passwordStrength.strong'), color: 'bg-green-500' },
      { score: 5, label: t('passwordStrength.excellent'), color: 'bg-emerald-500' },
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

  const watchedEmail = watch('email');
  const watchedPassword = watch('password');
  const passwordStrength = getPasswordStrength(watchedPassword || '');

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
      setRecoveryError('Ingresa tu correo electrónico o nombre de usuario.');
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
      setRecoveryError(
        err?.message || 'No se pudo enviar el código de recuperación. Verifica el correo.'
      );
    } finally {
      setRecoveryLoading(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryError(null);

    if (!/^\d{6}$/.test(recoveryCode.trim())) {
      setRecoveryError('El código de verificación debe tener exactamente 6 dígitos.');
      return;
    }
    if (newPassword.length < 6) {
      setRecoveryError('La nueva contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setRecoveryError('Las contraseñas no coinciden. Verifica ambos campos.');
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
      setRecoveryError(err?.message || 'No se pudo restablecer la contraseña.');
    } finally {
      setRecoveryLoading(false);
    }
  };

  return (
    <div className="relative w-full max-w-md mx-auto">
      {/* Glow effect behind card */}
      <div className="absolute -inset-1 bg-gradient-to-r from-green-500/20 via-amber-500/20 to-orange-500/20 rounded-2xl blur-xl opacity-60" />

      <Card className="relative border-0 shadow-2xl bg-card/95 backdrop-blur-md">
        <CardHeader className="space-y-4 pb-6 text-center">
          <div className="flex justify-center">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-green-600 to-green-700 rounded-2xl shadow-lg">
              {viewMode === 'login' ? (
                <Nut className="h-8 w-8 text-white" />
              ) : (
                <KeyRound className="h-8 w-8 text-white" />
              )}
            </div>
          </div>

          <div className="space-y-2">
            <CardTitle className="text-2xl font-bold text-green-800 dark:text-green-400">
              {viewMode === 'login'
                ? t('login.title')
                : 'Recuperar Contraseña'}
            </CardTitle>
            <CardDescription>
              {viewMode === 'login'
                ? t('login.subtitle')
                : viewMode === 'forgot-step1'
                  ? 'Ingresa tu correo electrónico para enviarte un código de verificación.'
                  : 'Ingresa el código recibido en tu correo y define tu nueva contraseña.'}
            </CardDescription>
          </div>

          {viewMode === 'login' && (
            <div className="flex items-center justify-center gap-2">
              <Badge
                variant="outline"
                className="border-emerald-300 bg-emerald-50 text-xs font-medium text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
              >
                <Lock className="h-3 w-3 mr-1" />
                {t('login.securityBadge')}
              </Badge>
              <Badge variant="outline" className="text-xs font-normal">
                <CheckCircle2 className="h-3 w-3 mr-1 text-emerald-600" />
                {t('login.erpBadge')}
              </Badge>
            </div>
          )}
        </CardHeader>

        <CardContent className="space-y-5">
          {/* ================================================================= */}
          {/* VISTA 1: LOGIN NORMAL                                             */}
          {/* ================================================================= */}
          {viewMode === 'login' && (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
              {resetSuccessMessage && (
                <Alert className="border-emerald-300 bg-emerald-50 text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <AlertDescription>{resetSuccessMessage}</AlertDescription>
                </Alert>
              )}

              {/* Email Field */}
              <div className="space-y-2">
                <Label htmlFor="email" className="text-sm font-medium">
                  {t('login.emailLabel')}
                </Label>
                <div className="relative">
                  <div className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                    <Mail
                      className={cn(
                        'h-4 w-4 transition-colors duration-200',
                        focusedField === 'email' ? 'text-primary' : 'text-muted-foreground'
                      )}
                    />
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
                <div className="flex items-center justify-between">
                  <Label htmlFor="password" className="text-sm font-medium">
                    {t('login.passwordLabel')}
                  </Label>
                  <button
                    type="button"
                    onClick={openForgotPassword}
                    className="text-xs font-medium text-green-700 hover:text-green-800 hover:underline dark:text-green-400"
                  >
                    ¿Olvidaste tu contraseña?
                  </button>
                </div>
                <div className="relative">
                  <div className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none">
                    <Lock
                      className={cn(
                        'h-4 w-4 transition-colors duration-200',
                        focusedField === 'password' ? 'text-primary' : 'text-muted-foreground'
                      )}
                    />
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
                      <span className="text-xs text-muted-foreground">
                        {t('passwordStrength.label')}
                      </span>
                      <span
                        className={cn(
                          'text-xs font-medium',
                          passwordStrength.score >= 3
                            ? 'text-green-600 dark:text-green-400'
                            : 'text-orange-600 dark:text-orange-400'
                        )}
                      >
                        {passwordStrength.label}
                      </span>
                    </div>
                    <div className="h-1 bg-muted rounded-full overflow-hidden">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all duration-500',
                          passwordStrength.color
                        )}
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

              {/* Alerta diferenciada: Servidor iniciando/sin red vs. Cuenta bloqueada vs. Credenciales inválidas */}
              {loginErrorMessage && (
                <div
                  role="alert"
                  className={cn(
                    'w-full rounded-xl border p-3.5 text-sm shadow-2xs',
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
                          ? 'Acceso bloqueado temporalmente'
                          : isServerConnectionError
                            ? 'Servidor iniciando o sin conexión'
                            : 'Contraseña o usuario incorrectos'}
                      </p>
                      <p className="text-xs opacity-90">
                        {isServerConnectionError
                          ? 'El servicio central se está iniciando o no responde aún. Espera unos segundos y vuelve a pulsar Iniciar Sesión.'
                          : loginErrorMessage}
                      </p>

                      {typeof remainingAttempts === 'number' &&
                        !isAccountLocked &&
                        !isServerConnectionError && (
                          <div className="space-y-1 pt-1">
                            <div className="flex justify-between text-xs font-medium">
                              <span>
                                Intentos fallidos: {failedAttempts} / {maxAttempts}
                              </span>
                              <span>Restantes: {remainingAttempts}</span>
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
                          Recuperar contraseña por correo
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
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
                    background:
                      isValid && !isLoggingIn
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
          )}

          {/* ================================================================= */}
          {/* VISTA 2: RECUPERACIÓN PASO 1 (SOLICITAR CÓDIGO AL CORREO)         */}
          {/* ================================================================= */}
          {viewMode === 'forgot-step1' && (
            <form onSubmit={handleRequestCode} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="recovery-email">Correo electrónico o usuario del ERP</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="recovery-email"
                    type="text"
                    placeholder="tu-correo@empresa.com o Administrator"
                    value={recoveryEmail}
                    onChange={(e) => setRecoveryEmail(e.target.value)}
                    disabled={recoveryLoading}
                    className="pl-10 h-11"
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
                className="w-full h-11 text-white"
                style={{ background: 'linear-gradient(135deg, #4CAF50 0%, #66BB6A 100%)' }}
                disabled={recoveryLoading}
              >
                {recoveryLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Enviando código...
                  </>
                ) : (
                  <>
                    <Mail className="mr-2 h-4 w-4" />
                    Enviar código de recuperación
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
                Volver a iniciar sesión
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
                  <AlertDescription className="text-xs space-y-1">
                    <p>{recoveryInfo}</p>
                    {devResetCode && (
                      <p className="font-mono font-bold text-emerald-800">
                        Código modo local: {devResetCode}
                      </p>
                    )}
                  </AlertDescription>
                </Alert>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="recovery-code">Código de 6 dígitos enviado al correo</Label>
                <Input
                  id="recovery-code"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="123456"
                  value={recoveryCode}
                  onChange={(e) => setRecoveryCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="h-11 text-center font-mono text-lg tracking-[0.4em]"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="new-password">Nueva contraseña</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="new-password"
                    type={showNewPassword ? 'text' : 'password'}
                    placeholder="Mínimo 6 caracteres"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="pl-10 pr-10 h-11"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    tabIndex={-1}
                  >
                    {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="confirm-new-password">Confirmar nueva contraseña</Label>
                <Input
                  id="confirm-new-password"
                  type={showNewPassword ? 'text' : 'password'}
                  placeholder="Repite la nueva contraseña"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  className="h-11"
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
                className="w-full h-11 text-white"
                style={{ background: 'linear-gradient(135deg, #4CAF50 0%, #66BB6A 100%)' }}
                disabled={recoveryLoading}
              >
                {recoveryLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Actualizando contraseña...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="mr-2 h-4 w-4" />
                    Guardar nueva contraseña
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
                  Reenviar código
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setViewMode('login')}
                >
                  <ArrowLeft className="mr-1 h-4 w-4" />
                  Volver al Login
                </Button>
              </div>
            </form>
          )}

          <Separator />
          <p className="text-[11px] text-center text-muted-foreground">
            Protección activa: máximo 5 intentos fallidos antes de bloqueo temporal de 15 minutos.
          </p>
        </CardContent>
      </Card>
    </div>
  );
};
