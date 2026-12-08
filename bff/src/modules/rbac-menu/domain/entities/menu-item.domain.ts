export class MenuItemDomain {
  constructor(
    public readonly id: string,
    public code: string,
    public parentId: string | null,
    public title: string,
    public url: string,
    public icon: string,
    public sortOrder: number,
    public isActive: boolean,
    public shortcut: string | null,
    public readonly createdAt?: Date,
    public readonly updatedAt?: Date,
  ) {
    this.code = MenuItemDomain.normalizeCode(code);
    this.title = MenuItemDomain.validateTitle(title);
    this.url = url?.trim() || '#';
    this.icon = icon?.trim() || 'page';
  }

  static normalizeCode(rawCode: string): string {
    const clean = rawCode?.trim().toLowerCase().replace(/\s+/g, '_');
    if (!clean || clean.length < 2) {
      throw new Error('El código del ítem de menú debe tener al menos 2 caracteres');
    }
    return clean;
  }

  static validateTitle(rawTitle: string): string {
    const clean = rawTitle?.trim();
    if (!clean || clean.length < 2) {
      throw new Error('El título del ítem de menú debe tener al menos 2 caracteres');
    }
    return clean;
  }

  assertValidParent(nextParentId: string | null): void {
    if (nextParentId && nextParentId === this.id) {
      throw new Error('Un ítem de menú no puede ser su propio padre');
    }
  }

  getShortcutArray(): string[] | undefined {
    if (!this.shortcut) return undefined;
    return this.shortcut.split(',').map((s) => s.trim()).filter(Boolean);
  }
}
