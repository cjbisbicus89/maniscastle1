/**
 * 📦 PRODUCT CACHE ENTITY - Cache temporal de productos de ERPNext
 *
 * IMPORTANTE: ERPNext es la FUENTE DE VERDAD para productos.
 * Esta tabla es SOLO cache temporal (TTL < 15 min).
 * Ver: .cursor/rules/🔴_CRITICAL.md
 *
 * Los datos se sincronizan desde ERPNext API via erpnext.client.ts.
 */

import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, Index } from 'typeorm';

export enum ProductCategory {
  Dlc = 'Dlc',      // Dulces y caramelos
  FtS = 'FtS',      // Frutos secos
  Gll = 'Gll',      // Galletas
  Mn = 'Mn',        // Maní y derivados
  Snk = 'Snk',      // Snacks
  Trn = 'Trn',      // Turrones
  Crl = 'Crl',      // Cereales
}

@Entity('product_cache')
@Index(['expiresAt'])
@Index(['erpnextItemCode'])
export class Product {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'erpnext_item_code', unique: true })
  erpnextItemCode: string;

  @Column()
  name: string;

  @Column({
    type: 'enum',
    enum: ProductCategory,
  })
  category: ProductCategory;

  @Column({ name: 'base_cost', type: 'decimal', precision: 10, scale: 2 })
  baseCost: number;

  @Column({ type: 'decimal', precision: 5, scale: 4 })
  margin: number;

  @Column({ name: 'current_stock', type: 'decimal', precision: 10, scale: 2, default: 0 })
  currentStock: number;

  @Column({ name: 'min_stock', type: 'decimal', precision: 10, scale: 2, default: 10 })
  minStock: number;

  @Column({ name: 'expires_at' })
  expiresAt: Date;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  calculateSalePrice(): number {
    return Number(this.baseCost) * (1 + Number(this.margin));
  }

  isLowStock(): boolean {
    return Number(this.currentStock) <= Number(this.minStock);
  }

  getStockStatus(): 'normal' | 'low' | 'critical' {
    const current = Number(this.currentStock);
    const min = Number(this.minStock);

    if (current <= min * 0.1) return 'critical';
    if (current <= min) return 'low';
    return 'normal';
  }
}
