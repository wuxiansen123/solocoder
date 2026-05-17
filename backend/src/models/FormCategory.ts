import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';

@Entity('form_categories')
export class FormCategory {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ length: 100 })
  name!: string;

  @Column({ default: 0 })
  order!: number;

  @Column({ name: 'parent_id', nullable: true })
  parentId?: string;

  @ManyToOne(() => FormCategory, { nullable: true })
  @JoinColumn({ name: 'parent_id' })
  parent?: FormCategory;

  @CreateDateColumn({ name: 'created_at' })
  createdAt!: Date;
}
