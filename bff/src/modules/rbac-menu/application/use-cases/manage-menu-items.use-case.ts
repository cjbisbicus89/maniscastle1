import {
  Inject,
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  IMenuItemRepository,
  IRoleRepository,
  IRolePermissionRepository,
  MENU_ITEM_REPOSITORY,
  ROLE_REPOSITORY,
  ROLE_PERMISSION_REPOSITORY,
} from '../../domain/repositories/rbac.repositories.interface';
import { MenuItemDomain } from '../../domain/entities/menu-item.domain';
import { DynamicMenuNode, PermissionDomain } from '../../domain/entities/permission.domain';
import { MenuItemChangedEvent } from '../../domain/events/rbac.events';

@Injectable()
export class ManageMenuItemsUseCase {
  constructor(
    @Inject(MENU_ITEM_REPOSITORY) private readonly menuRepo: IMenuItemRepository,
    @Inject(ROLE_REPOSITORY) private readonly roleRepo: IRoleRepository,
    @Inject(ROLE_PERMISSION_REPOSITORY) private readonly permRepo: IRolePermissionRepository,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async listMenuItems(): Promise<{ flat: MenuItemDomain[]; tree: DynamicMenuNode[] }> {
    const flat = await this.menuRepo.findAll();
    const tree = this.buildFullTree(flat);
    return { flat, tree };
  }

  async createMenuItem(input: {
    code: string;
    parentId?: string | null;
    title: string;
    url: string;
    icon?: string;
    sortOrder?: number;
    isActive?: boolean;
    shortcut?: string | null;
  }): Promise<MenuItemDomain> {
    const code = MenuItemDomain.normalizeCode(input.code);
    const existing = await this.menuRepo.findByCode(code);
    if (existing) {
      throw new ConflictException(`Ya existe un ítem de menú con el código "${code}"`);
    }

    if (input.parentId) {
      const parent = await this.menuRepo.findById(input.parentId);
      if (!parent) throw new NotFoundException('Ítem padre no encontrado');
    }

    const created = await this.menuRepo.save({
      code,
      parentId: input.parentId || null,
      title: MenuItemDomain.validateTitle(input.title),
      url: input.url?.trim() || '#',
      icon: input.icon?.trim() || 'page',
      sortOrder: input.sortOrder ?? 100,
      isActive: input.isActive ?? true,
      shortcut: input.shortcut?.trim() || null,
    });

    const adminRole = await this.roleRepo.findByCode('ADMIN');
    if (adminRole) {
      await this.permRepo.grantFullAccess(adminRole.id, created.id);
    }

    this.eventEmitter.emit('rbac.menu.changed', new MenuItemChangedEvent('created', created.id, created.code));
    return created;
  }

  async updateMenuItem(
    id: string,
    input: Partial<{
      code: string;
      parentId: string | null;
      title: string;
      url: string;
      icon: string;
      sortOrder: number;
      isActive: boolean;
      shortcut: string | null;
    }>,
  ): Promise<MenuItemDomain> {
    const item = await this.menuRepo.findById(id);
    if (!item) throw new NotFoundException('Ítem de menú no encontrado');

    if (input.code !== undefined) {
      const code = MenuItemDomain.normalizeCode(input.code);
      const dup = await this.menuRepo.findByCode(code);
      if (dup && dup.id !== id) {
        throw new ConflictException(`Ya existe un ítem con el código "${code}"`);
      }
      item.code = code;
    }

    if (input.parentId !== undefined) {
      try {
        item.assertValidParent(input.parentId);
      } catch (err) {
        throw new BadRequestException((err as Error).message);
      }
      item.parentId = input.parentId || null;
    }

    if (input.title !== undefined) item.title = MenuItemDomain.validateTitle(input.title);
    if (input.url !== undefined) item.url = input.url?.trim() || '#';
    if (input.icon !== undefined) item.icon = input.icon?.trim() || 'page';
    if (input.sortOrder !== undefined) item.sortOrder = input.sortOrder;
    if (input.isActive !== undefined) item.isActive = input.isActive;
    if (input.shortcut !== undefined) item.shortcut = input.shortcut?.trim() || null;

    const saved = await this.menuRepo.save(item);
    this.eventEmitter.emit('rbac.menu.changed', new MenuItemChangedEvent('updated', saved.id, saved.code));
    return saved;
  }

  async deleteMenuItem(id: string): Promise<{ deleted: true; id: string }> {
    const item = await this.menuRepo.findById(id);
    if (!item) throw new NotFoundException('Ítem de menú no encontrado');
    await this.menuRepo.softDelete(id);
    this.eventEmitter.emit('rbac.menu.changed', new MenuItemChangedEvent('deleted', id, item.code));
    return { deleted: true, id };
  }

  private buildFullTree(items: MenuItemDomain[]): DynamicMenuNode[] {
    const byParent = new Map<string | null, MenuItemDomain[]>();
    for (const item of items) {
      const list = byParent.get(item.parentId || null) || [];
      list.push(item);
      byParent.set(item.parentId || null, list);
    }

    const walk = (parentId: string | null): DynamicMenuNode[] =>
      (byParent.get(parentId) || []).map((item) => ({
        id: item.id,
        code: item.code,
        parentId: item.parentId,
        title: item.title,
        url: item.url,
        icon: item.icon,
        sortOrder: item.sortOrder,
        isActive: item.isActive,
        shortcut: item.getShortcutArray(),
        permissions: PermissionDomain.full(),
        items: walk(item.id),
      }));

    return walk(null);
  }
}
