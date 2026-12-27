import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('dispatch_assignments')
export class DispatchAssignmentEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ unique: true, length: 80 })
  stock_entry_id: string;

  @Column({ length: 32, default: 'RUTA-1' })
  route_code: string;

  @Column({ length: 120, default: '' })
  route_name: string;

  @Column({ length: 32, default: '' })
  vehicle_plate: string;

  @Column({ length: 80, default: '' })
  vehicle_type: string;

  @Column({ length: 120, default: '' })
  driver_name: string;

  @Column({ length: 40, default: '' })
  driver_phone: string;

  @Column({ length: 40, default: '' })
  driver_id_number: string;

  @Column({ length: 16, default: '' })
  departure_time: string;

  @Column({ length: 16, default: '' })
  dispatch_date: string;

  @Column({ length: 140, default: '' })
  destination_module: string;

  @Column({ type: 'text', default: '' })
  notes: string;

  @Column({ length: 120, default: '' })
  assigned_by: string;

  @CreateDateColumn()
  created_at: Date;

  @UpdateDateColumn()
  updated_at: Date;
}
