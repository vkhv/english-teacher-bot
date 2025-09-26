import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { User } from '../../user/entities/user.entity';

@Entity()
export class Conversation {
  @PrimaryGeneratedColumn()
  id: number;

  @Column('text')
  userMessage: string;

  @Column('text')
  botResponse: string;

  @Column({ nullable: true })
  context: string;

  @Column({ default: 'regular' })
  type: string; // 'level_assessment', 'interest_collection', 'lesson', 'regular'

  @Column({ nullable: true })
  metadata: string; // JSON string for additional data

  @ManyToOne(() => User)
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column()
  userId: number;

  @CreateDateColumn()
  createdAt: Date;
}
