import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn } from 'typeorm';

@Entity()
export class User {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ unique: true })
  telegramId: string;

  @Column({ nullable: true })
  username: string;

  @Column({ nullable: true })
  firstName: string;

  @Column({ nullable: true })
  lastName: string;

  @Column({ default: 'Beginner' })
  englishLevel: string;

  @Column('simple-json', { nullable: true })
  interests: string[];

  @Column('simple-json', { nullable: true })
  weaknesses: string[];

  @Column({ default: 0 })
  lessonsCompleted: number;

  @Column({ default: 0 })
  streak: number;

  @Column({ nullable: true })
  lastLessonDate: Date;

  @Column({ default: false })
  isAssessingLevel: boolean;

  @Column({ default: false })
  isCollectingInterests: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
