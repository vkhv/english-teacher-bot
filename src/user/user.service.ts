import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './entities/user.entity';

@Injectable()
export class UserService {
  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
  ) {}

  async findOrCreate(telegramId: string, userData: any): Promise<User> {
    console.log(`Looking for user with telegramId: ${telegramId}`);
    
    let user = await this.userRepository.findOne({ where: { telegramId } });
    
    if (!user) {
      console.log(`Creating new user: ${telegramId}`);
      user = this.userRepository.create({
        telegramId,
        username: userData.username,
        firstName: userData.first_name,
        lastName: userData.last_name,
      });
      await this.userRepository.save(user);
      console.log(`New user created with ID: ${user.id}`);
    } else {
      console.log(`Existing user found with ID: ${user.id}`);
    }
    
    return user;
  }

  async updateLevel(userId: number, level: string, weaknesses: string[]): Promise<void> {
    console.log(`Updating level for user ${userId}: ${level}, weaknesses: ${weaknesses.join(', ')}`);
    await this.userRepository.update(userId, {
      englishLevel: level,
      weaknesses,
      isAssessingLevel: false,
    });
    console.log(`Level updated for user ${userId}`);
  }

  async updateInterests(userId: number, interests: string[]): Promise<void> {
    console.log(`Updating interests for user ${userId}: ${interests.join(', ')}`);
    await this.userRepository.update(userId, {
      interests,
      isCollectingInterests: false,
    });
    console.log(`Interests updated for user ${userId}`);
  }

  async setAssessingLevel(userId: number, isAssessing: boolean): Promise<void> {
    console.log(`Setting assessing level for user ${userId}: ${isAssessing}`);
    await this.userRepository.update(userId, {
      isAssessingLevel: isAssessing,
    });
  }

  async setCollectingInterests(userId: number, isCollecting: boolean): Promise<void> {
    console.log(`Setting collecting interests for user ${userId}: ${isCollecting}`);
    await this.userRepository.update(userId, {
      isCollectingInterests: isCollecting,
    });
  }

  async incrementLessons(userId: number): Promise<void> {
    console.log(`Incrementing lessons for user ${userId}`);
    const user = await this.userRepository.findOne({ where: { id: userId } });
    if (user) {
      const today = new Date();
      const lastLesson = user.lastLessonDate;
      
      let newStreak = user.streak;
      if (!lastLesson || this.isNewDay(lastLesson, today)) {
        newStreak = lastLesson && this.isConsecutiveDay(lastLesson, today) ? user.streak + 1 : 1;
      }

      console.log(`User ${userId} lessons: ${user.lessonsCompleted} -> ${user.lessonsCompleted + 1}, streak: ${user.streak} -> ${newStreak}`);

      await this.userRepository.update(userId, {
        lessonsCompleted: user.lessonsCompleted + 1,
        streak: newStreak,
        lastLessonDate: today,
      });
      console.log(`Lessons incremented for user ${userId}`);
    }
  }

  async getUserStats(userId: number): Promise<User> {
    return this.userRepository.findOne({ where: { id: userId } });
  }

  private isNewDay(lastDate: Date, currentDate: Date): boolean {
    return lastDate.toDateString() !== currentDate.toDateString();
  }

  private isConsecutiveDay(lastDate: Date, currentDate: Date): boolean {
    const diffTime = currentDate.getTime() - lastDate.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays === 1;
  }
}
