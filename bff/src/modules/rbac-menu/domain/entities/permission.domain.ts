export interface EffectivePermission {
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
}

export class PermissionDomain {
  constructor(
    public readonly roleId: string,
    public readonly menuItemId: string,
    public readonly canView: boolean,
    public readonly canCreate: boolean,
    public readonly canEdit: boolean,
    public readonly canDelete: boolean,
    public readonly id?: string,
  ) {}

  static normalize(input: {
    roleId: string;
    menuItemId: string;
    canView: boolean;
    canCreate: boolean;
    canEdit: boolean;
    canDelete: boolean;
  }): PermissionDomain {
    const effectiveView =
      input.canView || input.canCreate || input.canEdit || input.canDelete;
    return new PermissionDomain(
      input.roleId,
      input.menuItemId,
      effectiveView,
      input.canCreate,
      input.canEdit,
      input.canDelete,
    );
  }

  static empty(): EffectivePermission {
    return { canView: false, canCreate: false, canEdit: false, canDelete: false };
  }

  static full(): EffectivePermission {
    return { canView: true, canCreate: true, canEdit: true, canDelete: true };
  }

  static merge(a: EffectivePermission, b: EffectivePermission): EffectivePermission {
    return {
      canView: a.canView || b.canView,
      canCreate: a.canCreate || b.canCreate,
      canEdit: a.canEdit || b.canEdit,
      canDelete: a.canDelete || b.canDelete,
    };
  }
}

export interface DynamicMenuNode {
  id: string;
  code: string;
  parentId: string | null;
  title: string;
  url: string;
  icon: string;
  sortOrder: number;
  isActive: boolean;
  shortcut?: string[];
  permissions: EffectivePermission;
  items: DynamicMenuNode[];
}
