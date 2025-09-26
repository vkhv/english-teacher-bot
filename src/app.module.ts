import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TelegramModule } from './telegram/telegram.module';
import { AiModule } from './ai/ai.module';
import { UserModule } from './user/user.module';
import { LessonModule } from './lesson/lesson.module';
import { User } from './user/entities/user.entity';
import { Lesson } from './lesson/entities/lesson.entity';
import { Conversation } from './conversation/entities/conversation.entity';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    TypeOrmModule.forRoot({
      type: 'sqlite',
      database: 'english_teacher.db',
      entities: [User, Lesson, Conversation],
      synchronize: true,
    }),
    TelegramModule,
    AiModule,
    UserModule,
    LessonModule,
  ],
})
export class AppModule {}
