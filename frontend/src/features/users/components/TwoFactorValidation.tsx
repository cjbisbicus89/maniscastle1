import React, { useState } from 'react';
import { User } from '@/types/user.types';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Alert,
  AlertDescription,
  Badge,
  Switch,
  Label,
  Input,
  Button,
  Separator,
  LoadingSpinner
} from '@/components/ui';

/**
 * TwoFactorValidation Component - VR-006 Implementation
 * 
 * Valida que si 2FA está habilitado, el usuario tenga email o teléfono configurado
 * Implementación de la regla de negocio VR-006: Validación de 2FA
 */
interface TwoFactorValidationProps {
  user: User;
  onUpdate?: (updates: Partial<User>) => void;
  className?: string;
}

interface ValidationResult {
  valid: boolean;
  errors: Array<{
    field: string;
    message: string;
    severity: 'error' | 'warning' | 'info';
    rule: string;
  }>;
  warnings: Array<{
    field: string;
    message: string;
    severity: 'error' | 'warning' | 'info';
    rule: string;
  }>;
  rules: Array<{
    rule: string;
    description: string;
    passed: boolean;
    field: string;
    message: string;
    severity: 'error' | 'warning' | 'info';
  }>;
}

export const TwoFactorValidation: React.FC<TwoFactorValidationProps> = ({ 
  user, 
  onUpdate, 
  className 
}) => {
  const [loading, setLoading] = useState(false);
  const [localUser, setLocalUser] = useState<User>(user);

  // Validación VR-006: Si 2FA está habilitado, debe tener email o phone
  const validateVR006 = (userData: User): ValidationResult => {
    const result: ValidationResult = {
      valid: true,
      errors: [],
      warnings: [],
      rules: []
    };

    if (!!userData.two_factor_auth === true) {
      const hasEmail = userData.email && userData.email.length > 0;
      const hasPhone = userData.phone && userData.phone.length > 0;
      const hasMobile = userData.mobile_no && userData.mobile_no.length > 0;

      if (!hasEmail && !hasPhone && !hasMobile) {
        result.errors.push({
          field: 'two_factor_auth',
          message: 'Two-factor authentication requires email or phone number',
          severity: 'error',
          rule: 'VR-006'
        });
        result.valid = false;
      }

      result.rules.push({
        rule: 'VR-006',
        description: 'Two-factor authentication validation',
        passed: Boolean(hasEmail || hasPhone || hasMobile),
        field: 'two_factor_auth',
        message: hasEmail || hasPhone || hasMobile ? '2FA requirements met' : '2FA requirements not met',
        severity: hasEmail || hasPhone || hasMobile ? 'info' : 'error'
      });
    } else {
      // 2FA deshabilitado - siempre válido
      result.rules.push({
        rule: 'VR-006',
        description: 'Two-factor authentication validation',
        passed: true,
        field: 'two_factor_auth',
        message: '2FA is disabled - no requirements',
        severity: 'info'
      });
    }

    return result;
  };

  const validation = validateVR006(localUser);

  const handleTwoFactorToggle = async (enabled: boolean) => {
    setLoading(true);
    try {
      const updatedUser = { ...localUser, two_factor_auth: enabled };
      setLocalUser(updatedUser);
      
      // Validar después del cambio
      const newValidation = validateVR006(updatedUser);
      
      if (newValidation.valid) {
        // Si es válido, notificar al padre
        onUpdate?.(updatedUser);
      }
    } catch (error) {
      console.error('Error updating 2FA settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleFieldChange = (field: keyof User, value: string) => {
    const updatedUser = { ...localUser, [field]: value };
    setLocalUser(updatedUser);
    
    // Validar en tiempo real
    const newValidation = validateVR006(updatedUser);
    if (newValidation.valid) {
      onUpdate?.(updatedUser);
    }
  };

  const hasContactInfo = localUser.email || localUser.phone || localUser.mobile_no;
  const canEnable2FA = hasContactInfo;

  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          Validación de Autenticación de Dos Factores (VR-006)
          <Badge variant={validation.valid ? 'default' : 'destructive'}>
            {validation.valid ? 'Válido' : 'Inválido'}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Estado actual de 2FA */}
        <div className="flex items-center justify-between p-4 border rounded-lg">
          <div className="space-y-1">
            <Label className="text-base font-medium">Autenticación de Dos Factores</Label>
            <p className="text-sm text-muted-foreground">
              {localUser.two_factor_auth 
                ? '2FA está habilitado para este usuario' 
                : '2FA está deshabilitado para este usuario'}
            </p>
          </div>
          <Switch
            checked={!!localUser.two_factor_auth}
            onCheckedChange={handleTwoFactorToggle}
            disabled={loading || (!canEnable2FA && !localUser.two_factor_auth)}
          />
        </div>

        {/* Información de contacto requerida */}
        <div className="space-y-4">
          <h4 className="text-sm font-medium">Información de Contacto (Requerida para 2FA)</h4>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={localUser.email || ''}
                onChange={(e) => handleFieldChange('email', e.target.value)}
                placeholder="usuario@ejemplo.com"
                disabled={loading}
              />
              {localUser.email && (
                <Badge variant="secondary" className="text-xs">
                  ✓ Email configurado
                </Badge>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone">Teléfono</Label>
              <Input
                id="phone"
                type="tel"
                value={localUser.phone || ''}
                onChange={(e) => handleFieldChange('phone', e.target.value)}
                placeholder="+1 234 567 8900"
                disabled={loading}
              />
              {localUser.phone && (
                <Badge variant="secondary" className="text-xs">
                  ✓ Teléfono configurado
                </Badge>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="mobile">Móvil</Label>
              <Input
                id="mobile"
                type="tel"
                value={localUser.mobile_no || ''}
                onChange={(e) => handleFieldChange('mobile_no', e.target.value)}
                placeholder="+1 234 567 8900"
                disabled={loading}
              />
              {localUser.mobile_no && (
                <Badge variant="secondary" className="text-xs">
                  ✓ Móvil configurado
                </Badge>
              )}
            </div>
          </div>
        </div>

        <Separator />

        {/* Resultados de validación */}
        <div className="space-y-4">
          <h4 className="text-sm font-medium">Resultado de Validación VR-006</h4>
          
          {validation.errors.length > 0 && (
            <Alert variant="destructive">
              <AlertDescription>
                <div className="space-y-2">
                  {validation.errors.map((error, index) => (
                    <div key={index}>
                      <strong>{error.rule}:</strong> {error.message}
                    </div>
                  ))}
                </div>
              </AlertDescription>
            </Alert>
          )}

          {validation.valid && localUser.two_factor_auth && (
            <Alert>
              <AlertDescription>
                <strong>VR-006:</strong> Requisitos de 2FA cumplidos. El usuario tiene información de contacto configurada.
              </AlertDescription>
            </Alert>
          )}

          {validation.valid && !localUser.two_factor_auth && (
            <Alert>
              <AlertDescription>
                <strong>VR-006:</strong> 2FA deshabilitado - no se requiere información de contacto.
              </AlertDescription>
            </Alert>
          )}
        </div>

        {/* Reglas aplicadas */}
        <div className="space-y-4">
          <h4 className="text-sm font-medium">Reglas de Negocio Aplicadas</h4>
          <div className="space-y-2">
            {validation.rules.map((rule, index) => (
              <div 
                key={index} 
                className={`p-3 border rounded-lg ${
                  rule.passed ? 'border-green-200 bg-green-50' : 'border-red-200 bg-red-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <div className="font-medium text-sm">{rule.rule}</div>
                    <div className="text-xs text-muted-foreground">{rule.description}</div>
                    <div className="text-xs">{rule.message}</div>
                  </div>
                  <Badge variant={rule.passed ? 'default' : 'destructive'}>
                    {rule.passed ? '✓' : '✗'}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Advertencias y recomendaciones */}
        {!canEnable2FA && !localUser.two_factor_auth && (
          <Alert variant="destructive">
            <AlertDescription>
              <strong>Advertencia VR-006:</strong> No se puede habilitar 2FA hasta que el usuario tenga 
              al menos un método de contacto configurado (email, teléfono o móvil).
            </AlertDescription>
          </Alert>
        )}

        {localUser.two_factor_auth && (
          <Alert>
            <AlertDescription>
              <strong>Recomendación de Seguridad:</strong> Cuando 2FA está habilitado, 
              el usuario deberá verificar su identidad usando un segundo factor durante el inicio de sesión.
            </AlertDescription>
          </Alert>
        )}

        {loading && (
          <div className="flex items-center justify-center py-4">
            <LoadingSpinner className="mr-2" />
            Actualizando configuración...
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default TwoFactorValidation;
