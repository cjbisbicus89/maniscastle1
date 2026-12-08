export class RoleChangedEvent {
  constructor(
    public readonly action: 'created' | 'updated' | 'deleted',
    public readonly roleId: string,
    public readonly roleCode: string,
  ) {}
}

export class MenuItemChangedEvent {
  constructor(
    public readonly action: 'created' | 'updated' | 'deleted',
    public readonly menuItemId: string,
    public readonly code: string,
  ) {}
}

export class RolePermissionsUpdatedEvent {
  constructor(
    public readonly roleId: string,
    public readonly updatedCount: number,
  ) {}
}

export class UserRolesAssignedEvent {
  constructor(
    public readonly erpnextUserEmail: string,
    public readonly roleIds: string[],
  ) {}
}
