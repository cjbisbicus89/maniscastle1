import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('delivery_routes')
export class DeliveryRouteEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true, length: 32 })
  code: string;

  @Column({ length: 120 })
  name: string;

  @Column({ type: 'text', default: '' })
  zone_description: string;

  @Column({ length: 32, default: '' })
  default_vehicle_plate: string;

  @Column({ length: 80, default: '' })
  default_vehicle_type: string;

  @Column({ length: 120, default: '' })
  default_driver_name: string;

  @Column({ length: 40, default: '' })
  default_driver_phone: string;

  @Column({ length: 40, default: '' })
  default_driver_id: string;

  @Column({ length: 16, default: '07:30' })
  default_departure_time: string;

  @Column({ default: true })
  is_active: boolean;

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;
}
