import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Lesson } from './entities/lesson.entity';

@Injectable()
export class LessonService {
  constructor(
    @InjectRepository(Lesson)
    private lessonRepository: Repository<Lesson>,
  ) {}

  async create(userId: number, title: string, content: string): Promise<Lesson> {
    const lesson = this.lessonRepository.create({
      userId,
      title,
      content,
    });
    return this.lessonRepository.save(lesson);
  }

  async findByUser(userId: number): Promise<Lesson[]> {
    return this.lessonRepository.find({ 
      where: { userId },
      order: { createdAt: 'DESC' }
    });
  }

  async findById(lessonId: number): Promise<Lesson> {
    return this.lessonRepository.findOne({ where: { id: lessonId } });
  }

  async markCompleted(lessonId: number, score?: number, feedback?: string): Promise<void> {
    await this.lessonRepository.update(lessonId, {
      completed: true,
      score,
      feedback,
    });
  }

  async getCompletedLessonsCount(userId: number): Promise<number> {
    return this.lessonRepository.count({ 
      where: { userId, completed: true } 
    });
  }

  async getAverageScore(userId: number): Promise<number> {
    const result = await this.lessonRepository
      .createQueryBuilder('lesson')
      .select('AVG(lesson.score)', 'avg')
      .where('lesson.userId = :userId', { userId })
      .andWhere('lesson.completed = :completed', { completed: true })
      .andWhere('lesson.score IS NOT NULL')
      .getRawOne();

    return result?.avg || 0;
  }
}
