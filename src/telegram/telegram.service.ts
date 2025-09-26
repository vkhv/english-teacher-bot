import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { Telegraf, Context } from 'telegraf';
import { ConfigService } from '@nestjs/config';
import { AiService } from '../ai/ai.service';
import { UserService } from '../user/user.service';
import { ConversationService } from '../conversation/conversation.service';

@Injectable()
export class TelegramService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TelegramService.name);
  private bot: Telegraf;

  constructor(
    private configService: ConfigService,
    private aiService: AiService,
    private userService: UserService,
    private conversationService: ConversationService,
  ) {
    const token = this.configService.get<string>('TELEGRAM_BOT_TOKEN');
    this.bot = new Telegraf(token);
    this.setupHandlers();
  }

  async onModuleInit() {
    try {
      await this.bot.launch();
      this.logger.log('Telegram bot started successfully');
    } catch (error) {
      this.logger.error('Failed to start Telegram bot', error);
    }
  }

  async onModuleDestroy() {
    this.bot.stop();
  }

  private setupHandlers() {
    this.bot.start(this.handleStart.bind(this));
    this.bot.help(this.handleHelp.bind(this));
    this.bot.command('profile', this.handleProfile.bind(this));
    this.bot.command('lesson', this.handleLesson.bind(this));
    this.bot.command('reset', this.handleReset.bind(this));
    this.bot.command('clear', this.handleClear.bind(this));
    this.bot.on('text', this.handleMessage.bind(this));
  }

  private async handleStart(ctx: Context) {
    this.logger.log(`User ${ctx.from.id} (${ctx.from.username || ctx.from.first_name}) started the bot`);
    
    const user = await this.userService.findOrCreate(
      ctx.from.id.toString(),
      ctx.from
    );

    this.logger.log(`User ${user.telegramId} found/created with ID: ${user.id}`);

    const welcomeMessage = `Привет! 👋 Я твой персональный учитель английского языка! 

🎯 Моя задача - помочь тебе выучить английский, выявляя твои слабые места и регулярно их прорабатывая.

📚 Мы будем заниматься по 5-10 минут в день, и я буду адаптировать уроки под твои интересы!

Для начала давай определим твой уровень английского. Напиши мне что-нибудь на английском (или на русском, если английский пока сложен) - расскажи о себе, своих увлечениях, или просто поздоровайся! 😊

Команды:
/profile - посмотреть свой профиль
/lesson - начать новый урок
/reset - сбросить прогресс и начать заново
/clear - полностью очистить все данные`;

    await ctx.reply(welcomeMessage);
    this.logger.log(`Welcome message sent to user ${user.telegramId}`);
    
    // Начинаем процесс оценки уровня
    await this.userService.setAssessingLevel(user.id, true);
    this.logger.log(`User ${user.telegramId} set to assessing level mode`);
    
    // Показываем индикатор "печатает" перед генерацией приветственного сообщения
    await ctx.sendChatAction('typing');
    
    // Добавляем небольшое задержанное сообщение для лучшего UX
    setTimeout(async () => {
      try {
        await ctx.reply('💭 Думаю над твоим уровнем английского... Напиши мне что-нибудь!');
      } catch (error) {
        this.logger.error('Error sending delayed message:', error);
      }
    }, 2000);
  }

  private async handleHelp(ctx: Context) {
    this.logger.log(`User ${ctx.from.id} requested help`);
    
    const helpMessage = `📖 Доступные команды:

/start - начать работу с ботом
/profile - посмотреть свой профиль и прогресс
/lesson - начать новый урок
/reset - сбросить прогресс и начать заново
/clear - полностью очистить все данные
/help - показать эту справку

💡 Просто пиши мне сообщения, и я буду отвечать как твой учитель английского!`;
    
    await ctx.reply(helpMessage);
    this.logger.log(`Help message sent to user ${ctx.from.id}`);
  }

  private async handleProfile(ctx: Context) {
    this.logger.log(`User ${ctx.from.id} requested profile`);
    
    const user = await this.userService.findOrCreate(
      ctx.from.id.toString(),
      ctx.from
    );

    this.logger.log(`Profile requested for user ${user.telegramId}, level: ${user.englishLevel}, lessons: ${user.lessonsCompleted}`);

    const profileMessage = `👤 Твой профиль:

📊 Уровень: ${user.englishLevel}
📚 Уроков пройдено: ${user.lessonsCompleted}
🔥 Серия дней: ${user.streak}
🎯 Интересы: ${user.interests?.join(', ') || 'еще не определены'}
⚠️ Слабые места: ${user.weaknesses?.join(', ') || 'анализируем...'}

${user.streak > 0 ? `🎉 Отличная работа! Ты уже ${user.streak} дней подряд занимаешься!` : ''}`;

    await ctx.reply(profileMessage);
    this.logger.log(`Profile message sent to user ${user.telegramId}`);
  }

  private async handleLesson(ctx: Context) {
    this.logger.log(`User ${ctx.from.id} requested lesson`);
    
    const user = await this.userService.findOrCreate(
      ctx.from.id.toString(),
      ctx.from
    );

    if (!user.interests || user.interests.length === 0) {
      await ctx.reply('Сначала мне нужно узнать твои интересы! Ответь на несколько вопросов, чтобы я мог подготовить интересные уроки для тебя.');
      await this.userService.setCollectingInterests(user.id, true);
      
      // Показываем индикатор "печатает" перед генерацией вопросов
      await ctx.sendChatAction('typing');
      
      const questions = await this.aiService.generateInterestQuestions(user);
      await ctx.reply(questions);
      this.logger.log(`Interest questions sent to user ${user.telegramId}`);
      return;
    }

    // Показываем индикатор "печатает" перед генерацией урока
    await ctx.sendChatAction('typing');
    
    const lesson = await this.aiService.generateLesson(user);
    await ctx.reply(lesson);
    this.logger.log(`Lesson sent to user ${user.telegramId}`);
    
    await this.userService.incrementLessons(user.id);
  }

  private async handleReset(ctx: Context) {
    this.logger.log(`User ${ctx.from.id} requested reset`);
    
    const user = await this.userService.findOrCreate(
      ctx.from.id.toString(),
      ctx.from
    );

    await this.userService.updateLevel(user.id, 'Beginner', []);
    await this.userService.updateInterests(user.id, []);
    await this.userService.setAssessingLevel(user.id, true);
    await this.userService.setCollectingInterests(user.id, false);

    // Очищаем историю разговоров
    // await this.conversationService.clearUserConversations(user.id);

    await ctx.reply('🔄 Прогресс сброшен! Давай начнем заново. Расскажи мне о себе, чтобы я мог определить твой уровень английского.');
    this.logger.log(`Reset completed for user ${user.telegramId}`);
  }

  private async handleClear(ctx: Context) {
    this.logger.log(`User ${ctx.from.id} requested clear all data`);
    
    const user = await this.userService.findOrCreate(
      ctx.from.id.toString(),
      ctx.from
    );

    // Показываем индикатор "печатает" во время очистки
    await ctx.sendChatAction('typing');

    // Полная очистка всех данных пользователя
    await this.userService.updateLevel(user.id, 'Beginner', []);
    await this.userService.updateInterests(user.id, []);
    await this.userService.setAssessingLevel(user.id, true);
    await this.userService.setCollectingInterests(user.id, false);

    // Очищаем всю историю разговоров
    await this.conversationService.clearUserConversations(user.id);

    await ctx.reply('🗑️ Все данные полностью очищены! История разговоров, прогресс и настройки сброшены. Давай начнем с чистого листа! Расскажи мне о себе, чтобы я мог определить твой уровень английского.');
    this.logger.log(`Complete clear completed for user ${user.telegramId}`);
  }

  private async handleMessage(ctx: Context) {
    if (!ctx.message || !('text' in ctx.message)) return;

    this.logger.log(`Message received from user ${ctx.from.id}: ${ctx.message.text.substring(0, 50)}...`);

    const user = await this.userService.findOrCreate(
      ctx.from.id.toString(),
      ctx.from
    );

    const userMessage = ctx.message.text;
    
    // Если пользователь в процессе оценки уровня
    if (user.isAssessingLevel) {
      this.logger.log(`User ${user.telegramId} is in level assessment mode`);
      
      // Показываем индикатор "печатает"
      await ctx.sendChatAction('typing');
      
      const assessment = await this.aiService.assessLevel(userMessage, user);
      this.logger.log(`Level assessment completed for user ${user.telegramId}: ${assessment.level}`);
      
      await this.userService.updateLevel(user.id, assessment.level, assessment.weaknesses);
      
      // Показываем индикатор "печатает" перед генерацией ответа
      await ctx.sendChatAction('typing');
      
      const response = await this.aiService.generateResponse(
        `Пользователь написал: "${userMessage}". Я определил его уровень как ${assessment.level}. Теперь выясни его интересы в игровой форме, чтобы адаптировать уроки.`,
        { ...user, ...assessment },
        'level_assessment'
      );
      
      await ctx.reply(response);
      this.logger.log(`Level assessment response sent to user ${user.telegramId}`);
      
      await this.userService.setCollectingInterests(user.id, true);
      this.logger.log(`User ${user.telegramId} switched to interest collection mode`);
      return;
    }

    // Если пользователь в процессе сбора интересов
    if (user.isCollectingInterests) {
      this.logger.log(`User ${user.telegramId} is in interest collection mode`);
      
      // Показываем индикатор "печатает"
      await ctx.sendChatAction('typing');
      
      const interestsResponse = await this.aiService.generateResponse(
        `Пользователь ответил на вопросы об интересах: "${userMessage}". Проанализируй его ответы и определи основные интересы. Затем поздрави его с завершением настройки и предложи начать первый урок.`,
        user,
        'interest_collection'
      );
      
      await ctx.reply(interestsResponse);
      this.logger.log(`Interest collection response sent to user ${user.telegramId}`);
      
      // Простая логика извлечения интересов (можно улучшить)
      const interests = this.extractInterests(userMessage);
      if (interests.length > 0) {
        await this.userService.updateInterests(user.id, interests);
        this.logger.log(`Interests updated for user ${user.telegramId}: ${interests.join(', ')}`);
      }
      
      return;
    }

    // Обычный диалог с учителем
    this.logger.log(`Regular conversation with user ${user.telegramId}`);
    
    // Показываем индикатор "печатает"
    await ctx.sendChatAction('typing');
    
    const response = await this.aiService.generateResponse(userMessage, user);
    await ctx.reply(response);
    this.logger.log(`Response sent to user ${user.telegramId}`);
  }

  private extractInterests(message: string): string[] {
    const interests = [];
    const lowerMessage = message.toLowerCase();
    
    // Простая логика определения интересов
    if (lowerMessage.includes('спорт') || lowerMessage.includes('футбол') || lowerMessage.includes('баскетбол')) {
      interests.push('спорт');
    }
    if (lowerMessage.includes('музыка') || lowerMessage.includes('петь') || lowerMessage.includes('гитара')) {
      interests.push('музыка');
    }
    if (lowerMessage.includes('кино') || lowerMessage.includes('фильм') || lowerMessage.includes('сериал')) {
      interests.push('кино');
    }
    if (lowerMessage.includes('книг') || lowerMessage.includes('читать') || lowerMessage.includes('литератур')) {
      interests.push('чтение');
    }
    if (lowerMessage.includes('путешеств') || lowerMessage.includes('страны') || lowerMessage.includes('туризм')) {
      interests.push('путешествия');
    }
    if (lowerMessage.includes('технологи') || lowerMessage.includes('компьютер') || lowerMessage.includes('программирование')) {
      interests.push('технологии');
    }
    if (lowerMessage.includes('кулинар') || lowerMessage.includes('готовить') || lowerMessage.includes('еда')) {
      interests.push('кулинария');
    }
    
    return interests.length > 0 ? interests : ['общие интересы'];
  }
}
