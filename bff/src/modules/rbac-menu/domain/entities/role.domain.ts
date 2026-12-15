export class RoleDomain {
  constructor(
    public readonly id: string,
    public code: string,
    public name: string,
    public description: string | null,
    public readonly isSystem: boolean,
    public isActive: boolean,
    public readonly createdAt?: Date,
    public readonly updatedAt?: Date,
    public visibleMenusCount = 0,
    public assignedUsersCount = 0,
  ) {
    this.code = RoleDomain.normalizeCode(code);
    this.name = RoleDomain.validateName(name);
  }

  static normalizeCode(rawCode: string): string {
    const normalized = rawCode?.trim().toUpperCase().replace(/\s+/g, '_');
    if (!normalized || normalized.length < 2) {
      throw new Error('El código del rol debe tener al menos 2 caracteres');
    }
    return normalized;
  }

  static validateName(rawName: string): string {
    const clean = rawName?.trim();
    if (!clean || clean.length < 2) {
      throw new Error('El nombre del rol debe tener al menos 2 caracteres');
    }
    return clean;
  }

  updateDetails(params: {
    code?: string;
    name?: string;
    description?: string | null;
    isActive?: boolean;
  }): void {
    if (params.code !== undefined) {
      const nextCode = RoleDomain.normalizeCode(params.code);
      if (this.isSystem && nextCode !== this.code) {
        throw new Error('No se puede cambiar el código de un rol del sistema');
      }
      this.code = nextCode;
    }
    if (params.name !== undefined) {
      this.name = RoleDomain.validateName(params.name);
    }
    if (params.description !== undefined) {
      this.description = params.description?.trim() || null;
    }
    if (params.isActive !== undefined) {
      if (this.isSystem && !params.isActive) {
        throw new Error('No se puede desactivar el rol Administrador del sistema');
      }
      this.isActive = params.isActive;
    }
  }

  assertDeletable(): void {
    if (this.isSystem) {
      throw new Error('No se puede eliminar un rol del sistema');
    }
  }
}
