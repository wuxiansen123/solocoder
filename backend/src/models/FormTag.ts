import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn } from 'typeorm';

@Entity('form_tags')
export class FormTag {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ unique: true, length: 50 })
  name!: string;

  @Column({ length: 20, default: '#1890ff' })
  color!: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
