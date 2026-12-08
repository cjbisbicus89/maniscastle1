import {
  Inject,
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  IRoleRepository,
  IUserRoleRepository,
  IErpUserDirectory,
  ROLE_REPOSITORY,
  USER_ROLE_REPOSITORY,
  ERP_USER_DIRECTORY,
} from '../../domain/repositories/rbac.repositories.interface';
import { UserRolesAssignedEvent } from '../../domain/events/rbac.events';

@Injectable()
export class ManageUserRolesUseCase {
  constructor(
    @Inject(ROLE_REPOSITORY) private readonly roleRepo: IRoleRepository,
    @Inject(USER_ROLE_REPOSITORY) private readonly userRoleRepo: IUserRoleRepository,
    @Inject(ERP_USER_DIRECTORY) private readonly erpDirectory: IErpUserDirectory,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async listUsersWithRoles() {
    const [erpUsers, assignments, roles] = await Promise.all([
      this.erpDirectory.listUsers(),
      this.userRoleRepo.findAll(),
      this.roleRepo.findActive(),
    ]);

    const userMap = new Map<
      string,
      {
        email: string;
        fullName: string;
        enabled: boolean;
        roles: Array<{ id: string; code: string; name: string; isPrimary: boolean }>;
      }
    >();

    for (const u of erpUsers) {
      userMap.set(u.email, { ...u, roles: [] });
    }

    if (!userMap.has('Administrator')) {
      userMap.set('Administrator', {
        email: 'Administrator',
        fullName: 'Administrator',
        enabled: true,
        roles: [],
      });
    }

    for (const a of assignments) {
      if (!userMap.has(a.erpnextUserEmail)) {
        userMap.set(a.erpnextUserEmail, {
          email: a.erpnextUserEmail,
          fullName: a.erpnextUserEmail,
          enabled: true,
          roles: [],
        });
      }
      if (a.role) {
        userMap.get(a.erpnextUserEmail)!.roles.push({
          id: a.role.id,
          code: a.role.code,
          name: a.role.name,
          isPrimary: a.isPrimary,
        });
      }
    }

    return { users: Array.from(userMap.values()), roles };
  }

  async assignRolesToUser(
    email: string,
    roleIds: string[],
    primaryRoleId?: string,
  ) {
    const cleanEmail = email.trim();
    if (!cleanEmail) throw new BadRequestException('Email/usuario requerido');
    if (!roleIds.length) {
      throw new BadRequestException('El usuario debe tener al menos un rol asignado');
    }

    const validRoles = await this.roleRepo.findByIds(roleIds);
    if (validRoles.length !== roleIds.length) {
      throw new NotFoundException('Uno o más roles seleccionados no existen');
    }

    const effectivePrimary =
      primaryRoleId && roleIds.includes(primaryRoleId) ? primaryRoleId : roleIds[0];

    await this.userRoleRepo.replaceUserRoles(cleanEmail, roleIds, effectivePrimary);
    this.eventEmitter.emit(
      'rbac.user_roles.assigned',
      new UserRolesAssignedEvent(cleanEmail, roleIds),
    );

    return {
      email: cleanEmail,
      roles: validRoles.map((r) => ({
        id: r.id,
        code: r.code,
        name: r.name,
        isPrimary: r.id === effectivePrimary,
      })),
    };
  }
}
