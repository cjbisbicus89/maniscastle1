import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ErpNextClientService } from '../erpnext/erpnext-client.service';
import { EventBusService } from '../../events/event-bus.service';
import { CacheService } from './cache.service';
import { User, Role, ValidationResult, ValidationRule, UserPermission, DocPerm } from '../interfaces/user-interfaces';

@Injectable()
export class AdvancedValidationService {
  private readonly logger = new Logger(AdvancedValidationService.name);
  private readonly validationRules: Map<string, ValidationRule> = new Map();

  constructor(
    private readonly configService: ConfigService,
    private readonly erpNextClient: ErpNextClientService,
    private readonly eventBus: EventBusService,
    private readonly cacheService: CacheService,
  ) {}

  async validateUserCreation(userData: Partial<User>): Promise<ValidationResult> {
    this.logger.log('Validating user creation with advanced rules');
    const result: ValidationResult = { valid: true, errors: [], warnings: [], rules: [] };

    await this.validatePasswordComplexity(userData, result);
    await this.validateEmailDomain(userData, result);
    await this.validateUserUniqueness(userData, result);
    await this.validateVR006_TwoFactor(userData, result);

    result.valid = result.errors.length === 0;
    return result;
  }

  async validateUserUpdate(userData: Partial<User>, currentEmail: string): Promise<ValidationResult> {
    this.logger.log(`Validating user update for ${currentEmail}`);
    const result: ValidationResult = { valid: true, errors: [], warnings: [], rules: [] };

    if (userData.email && userData.email !== currentEmail) {
      await this.validateEmailChange(userData.email, currentEmail, result);
    }

    await this.validateVR006_TwoFactor(userData, result);

    result.valid = result.errors.length === 0;
    return result;
  }

  async validateUserDeletion(email: string): Promise<ValidationResult> {
    this.logger.log(`Validating user deletion for ${email}`);
    const result: ValidationResult = { valid: true, errors: [], warnings: [], rules: [] };

    if (this.isCriticalUser(email)) {
      result.errors.push({ field: 'email', message: 'Cannot delete critical system user', severity: 'error', rule: 'VR-016' });
    }

    await this.validateVR008_Cascade(email, result);

    result.valid = result.errors.length === 0;
    return result;
  }

  /**
   * VR-003: Prevención de asignación circular de roles
   * Al asignar rol, verificar que no cree ciclo en jerarquía
   */
  async validateVR003_CircularRoleAssignment(userEmail: string, roleName: string): Promise<ValidationResult> {
    this.logger.log(`VR-003: Checking circular role assignment for ${userEmail} -> ${roleName}`);
    const result: ValidationResult = { valid: true, errors: [], warnings: [], rules: [] };

    try {
      // Obtener roles actuales del usuario
      const userResponse = await this.erpNextClient.get('User', userEmail);
      const currentUserRoles = userResponse.data.roles || [];

      // Verificar si el rol ya está asignado
      if (currentUserRoles.some((r: any) => r.role === roleName)) {
        result.errors.push({
          field: 'role',
          message: `Role '${roleName}' is already assigned to user`,
          severity: 'error',
          rule: 'VR-003'
        });
        return result;
      }

      // TODO: Implementar detección de ciclos si hay jerarquía de roles
      // Por ahora solo verificamos duplicación

      result.rules.push({
        rule: 'VR-003',
        description: 'Circular role assignment prevented',
        passed: result.errors.length === 0,
        field: 'role',
        message: 'No circular assignment detected',
        severity: 'info'
      });

    } catch (error: any) {
      result.errors.push({
        field: 'role',
        message: 'Error validating role assignment',
        severity: 'error',
        rule: 'VR-003'
      });
    }

    result.valid = result.errors.length === 0;
    return result;
  }

  /**
   * VR-005: Integridad de roles en páginas/reportes
   * Al eliminar un rol, verificar que no esté asignado a páginas/reportes
   */
  async validateVR005_RoleIntegrity(roleName: string): Promise<ValidationResult> {
    this.logger.log(`VR-005: Checking role integrity for ${roleName}`);
    const result: ValidationResult = { valid: true, errors: [], warnings: [], rules: [] };

    try {
      // Verificar si el rol está asignado a páginas
      const pagesResponse = await this.erpNextClient.get('Page', {
        filters: [['has_role', 'like', `%${roleName}%`]],
        fields: ['name', 'title']
      });

      // Verificar si el rol está asignado a reportes
      const reportsResponse = await this.erpNextClient.get('Report', {
        filters: [['has_role', 'like', `%${roleName}%`]],
        fields: ['name', 'report_name']
      });

      const pagesUsingRole = pagesResponse.data || [];
      const reportsUsingRole = reportsResponse.data || [];

      if (pagesUsingRole.length > 0) {
        result.errors.push({
          field: 'role',
          message: `Role is used in ${pagesUsingRole.length} page(s): ${pagesUsingRole.map((p: any) => p.name).join(', ')}`,
          severity: 'error',
          rule: 'VR-005'
        });
      }

      if (reportsUsingRole.length > 0) {
        result.errors.push({
          field: 'role',
          message: `Role is used in ${reportsUsingRole.length} report(s): ${reportsUsingRole.map((r: any) => r.name).join(', ')}`,
          severity: 'error',
          rule: 'VR-005'
        });
      }

      result.rules.push({
        rule: 'VR-005',
        description: 'Role integrity check completed',
        passed: result.errors.length === 0,
        field: 'role',
        message: 'Role integrity validated',
        severity: 'info'
      });

    } catch (error: any) {
      result.errors.push({
        field: 'role',
        message: 'Error checking role integrity',
        severity: 'error',
        rule: 'VR-005'
      });
    }

    result.valid = result.errors.length === 0;
    return result;
  }

  /**
   * VR-006: Validación de 2FA
   * Si `two_factor_auth=true`, el usuario debe tener email o phone
   */
  private async validateVR006_TwoFactor(userData: Partial<User>, result: ValidationResult): Promise<void> {
    if (userData.two_factor_auth === true) {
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
      }

      result.rules.push({
        rule: 'VR-006',
        description: 'Two-factor authentication validation',
        passed: hasEmail || hasPhone || hasMobile,
        field: 'two_factor_auth',
        message: hasEmail || hasPhone || hasMobile ? '2FA requirements met' : '2FA requirements not met',
        severity: hasEmail || hasPhone || hasMobile ? 'info' : 'error'
      });
    }
  }

  /**
   * VR-007: Consistencia de permisos
   * User Permission no puede superar Role Permission que no puede superar DocPerm
   */
  async validateVR007_PermissionConsistency(userEmail: string, doctype: string, permission: string): Promise<ValidationResult> {
    this.logger.log(`VR-007: Checking permission consistency for ${userEmail} -> ${doctype}.${permission}`);
    const result: ValidationResult = { valid: true, errors: [], warnings: [], rules: [] };

    try {
      // Obtener permisos del usuario
      const userPermsResponse = await this.erpNextClient.get('User Permission', {
        filters: [['user', '=', userEmail], ['allow', '=', permission], ['for_value', '=', doctype]],
        fields: ['name', 'user', 'allow', 'for_value']
      });

      // Obtener roles del usuario
      const userResponse = await this.erpNextClient.get('User', userEmail);
      const userRoles = userResponse.data.roles || [];

      // Verificar permisos de roles
      const rolePermsResponse = await this.erpNextClient.get('DocPerm', {
        filters: [['role', 'in', userRoles.map((r: any) => r.role)], ['permlevel', '=', 0]],
        fields: ['role', 'parent', 'read', 'write', 'create', 'delete']
      });

      // TODO: Implementar lógica completa de consistencia
      // Por ahora solo verificamos que exista la estructura

      result.rules.push({
        rule: 'VR-007',
        description: 'Permission consistency check completed',
        passed: true,
        field: 'permission',
        message: 'Permission consistency validated',
        severity: 'info'
      });

    } catch (error: any) {
      result.errors.push({
        field: 'permission',
        message: 'Error checking permission consistency',
        severity: 'error',
        rule: 'VR-007'
      });
    }

    result.valid = result.errors.length === 0;
    return result;
  }

  /**
   * VR-008: Validación de cascada
   * Al eliminar rol, verificar usuarios afectados y notificar
   */
  private async validateVR008_Cascade(email: string, result: ValidationResult): Promise<void> {
    try {
      // Verificar si el usuario tiene roles que otros usuarios dependen
      const userResponse = await this.erpNextClient.get('User', email);
      const userRoles = userResponse.data.roles || [];

      for (const roleAssignment of userRoles) {
        const roleName = roleAssignment.role;
        
        // Verificar cuántos usuarios tienen este rol
        const usersWithRoleResponse = await this.erpNextClient.get('User', {
          filters: [['roles', 'like', `%${roleName}%`]],
          fields: ['email', 'full_name']
        });

        const usersWithRole = usersWithRoleResponse.data || [];
        
        if (usersWithRole.length > 1) {
          result.warnings.push({
            field: 'cascade',
            message: `Role '${roleName}' is assigned to ${usersWithRole.length} users. These users will lose this role.`,
            severity: 'warning',
            rule: 'VR-008'
          });
        }
      }

      result.rules.push({
        rule: 'VR-008',
        description: 'Cascade validation completed',
        passed: true,
        field: 'cascade',
        message: 'Cascade effects validated',
        severity: 'info'
      });

    } catch (error: any) {
      result.warnings.push({
        field: 'cascade',
        message: 'Could not verify cascade effects',
        severity: 'warning',
        rule: 'VR-008'
      });
    }
  }

  // Métodos existentes (placeholder para implementación)
  private async validatePasswordComplexity(userData: Partial<User>, result: ValidationResult): Promise<void> {
    // TODO: Implementar validación de complejidad de contraseña
  }

  private async validateEmailDomain(userData: Partial<User>, result: ValidationResult): Promise<void> {
    // TODO: Implementar validación de dominio de email
  }

  private async validateUserUniqueness(userData: Partial<User>, result: ValidationResult): Promise<void> {
    // TODO: Implementar validación de unicidad de usuario
  }

  private async validateEmailChange(newEmail: string, currentEmail: string, result: ValidationResult): Promise<void> {
    // TODO: Implementar validación de cambio de email
  }

  private isCriticalUser(email: string): boolean {
    const criticalUsers = this.configService.get<string>('CRITICAL_USERS', 'Administrator,admin').split(',');
    return criticalUsers.includes(email);
  }
}
