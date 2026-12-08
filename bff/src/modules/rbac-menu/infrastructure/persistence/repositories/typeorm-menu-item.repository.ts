import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { IMenuItemRepository } from '../../../domain/repositories/rbac.repositories.interface';
import { MenuItemDomain } from '../../../domain/entities/menu-item.domain';
import { RbacMenuItemEntity } from '../entities/rbac-menu-item.entity';

const MENU_SELECT_FIELDS: (keyof RbacMenuItemEntity)[] = [
  'id',
  'code',
  'parentId',
  'title',
  'url',
  'icon',
  'sortOrder',
  'isActive',
  'shortcut',
  'createdAt',
  'updatedAt',
];

@Injectable()
export class TypeOrmMenuItemRepository implements IMenuItemRepository {
  constructor(
    @InjectRepository(RbacMenuItemEntity)
    private readonly menuRepo: Repository<RbacMenuItemEntity>,
  ) {}

  async findAll(): Promise<MenuItemDomain[]> {
    const rows = await this.menuRepo.find({
      select: MENU_SELECT_FIELDS,
      order: { sortOrder: 'ASC', title: 'ASC' },
      take: 500,
    });
    return rows.map((e) => this.toDomain(e));
  }

  async findActive(): Promise<MenuItemDomain[]> {
    const rows = await this.menuRepo.find({
      select: MENU_SELECT_FIELDS,
      where: { isActive: true },
      order: { sortOrder: 'ASC', title: 'ASC' },
      take: 500,
    });
    return rows.map((e) => this.toDomain(e));
  }

  async findById(id: string): Promise<MenuItemDomain | null> {
    const entity = await this.menuRepo.findOne({
      select: MENU_SELECT_FIELDS,
      where: { id },
    });
    return entity ? this.toDomain(entity) : null;
  }

  async findByCode(code: string): Promise<MenuItemDomain | null> {
    const entity = await this.menuRepo.findOne({
      select: MENU_SELECT_FIELDS,
      where: { code },
    });
    return entity ? this.toDomain(entity) : null;
  }

  async findByCodes(codes: string[]): Promise<MenuItemDomain[]> {
    if (!codes.length) return [];
    const rows = await this.menuRepo.find({
      select: MENU_SELECT_FIELDS,
      where: { code: In(codes) },
      take: 500,
    });
    return rows.map((e) => this.toDomain(e));
  }

  async save(item: {
    id?: string;
    code: string;
    parentId: string | null;
    title: string;
    url: string;
    icon: string;
    sortOrder: number;
    isActive: boolean;
    shortcut: string | null;
  }): Promise<MenuItemDomain> {
    const entity = this.menuRepo.create(item);
    const saved = await this.menuRepo.save(entity);
    return this.toDomain(saved);
  }

  async softDelete(id: string): Promise<void> {
    await this.menuRepo.softDelete(id);
  }

  private toDomain(entity: RbacMenuItemEntity): MenuItemDomain {
    return new MenuItemDomain(
      entity.id,
      entity.code,
      entity.parentId,
      entity.title,
      entity.url,
      entity.icon,
      entity.sortOrder,
      entity.isActive,
      entity.shortcut,
      entity.createdAt,
      entity.updatedAt,
    );
  }
}
