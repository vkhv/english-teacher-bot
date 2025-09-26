import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ConversationService } from '../conversation/conversation.service';

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly openRouterApiKey: string;
  private readonly openRouterUrl = 'https://openrouter.ai/api/v1/chat/completions';

  constructor(
    private configService: ConfigService,
    private conversationService: ConversationService,
  ) {
    this.openRouterApiKey = this.configService.get<string>('OPENROUTER_API_KEY');
  }

  async generateResponse(prompt: string, userContext?: any, conversationType: string = 'regular'): Promise<string> {
    this.logger.log(`Generating AI response for prompt: ${prompt.substring(0, 100)}...`);
    this.logger.debug(`User context: ${JSON.stringify(userContext)}`);

    // Получаем контекст предыдущих разговоров
    let conversationContext = '';
    if (userContext?.id) {
      conversationContext = await this.conversationService.getConversationContext(userContext.id, 3);
    }

    const systemPrompt = `Ты профессиональный учитель английского. Твоя цель натаскать меня. Выявить слабые места и регулярно повторять их, до момента пока не будешь уверен что я их полностью освоил. Я буду заниматься ежедневно по 5-10 минут. Твоя задача подготовить урок опираясь на мои знания. Но для начала нужно выяснить мой текущий уровень. Уроки должны быть максимально нескучными, поэтому ты также должен выяснить мои увлечения и интересы в игровой форме, чтобы на них строить уроки.

ВАЖНО: НЕ давай задания на говорение (speaking), произношение или устную речь. Фокусируйся только на письменном английском: грамматика, словарный запас, понимание текста, письменные упражнения.

Контекст пользователя: ${JSON.stringify(userContext || {})}

${conversationContext ? `Предыдущие разговоры для контекста:\n${conversationContext}\n\n` : ''}

Отвечай на русском языке, но включай английские слова и фразы для обучения. НЕ используй звездочки (*) в ответах. Помни контекст предыдущих разговоров.`;

    try {
      this.logger.log('Sending request to OpenRouter API...');
      const response = await fetch(this.openRouterUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.openRouterApiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://english-teacher-bot.com',
          'X-Title': 'English Teacher Bot',
        },
        body: JSON.stringify({
          model: 'deepseek/deepseek-chat-v3.1:free',
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: prompt }
          ],
          max_tokens: 1000,
          temperature: 0.7,
        }),
      });

      if (!response.ok) {
        this.logger.error(`OpenRouter API error: ${response.status} ${response.statusText}`);
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      this.logger.log(`OpenRouter API response received, choices count: ${data.choices?.length || 0}`);
      
      const content = data.choices[0]?.message?.content || 'Извините, произошла ошибка.';
      this.logger.log(`AI response length: ${content.length} characters`);
      
      // Убираем звездочки из ответа
      const cleanContent = content.replace(/\*/g, '');
      this.logger.log(`Response cleaned, final length: ${cleanContent.length} characters`);
      
      // Сохраняем разговор в базу данных
      if (userContext?.id) {
        await this.conversationService.saveMessage(
          userContext.id,
          prompt,
          cleanContent,
          conversationType,
          conversationContext,
          { userLevel: userContext.englishLevel, interests: userContext.interests }
        );
        this.logger.log(`Conversation saved for user ${userContext.id}`);
      }
      
      return cleanContent;
    } catch (error) {
      this.logger.error('AI Service Error:', error);
      return 'Извините, сервис временно недоступен.';
    }
  }

  async assessLevel(userMessage: string, userContext?: any): Promise<{ level: string; weaknesses: string[] }> {
    this.logger.log(`Assessing English level for message: ${userMessage.substring(0, 50)}...`);
    
    const prompt = `Проанализируй уровень английского языка пользователя по его сообщению: "${userMessage}". 
    Определи уровень (Beginner, Elementary, Pre-Intermediate, Intermediate, Upper-Intermediate, Advanced) и выяви слабые места (грамматика, словарный запас, понимание текста, письменные навыки). 
    НЕ включай произношение или говорение в слабые места.
    Ответь в формате JSON: {"level": "уровень", "weaknesses": ["слабость1", "слабость2"]}`;

    const response = await this.generateResponse(prompt, userContext, 'level_assessment');
    this.logger.log(`Level assessment response: ${response.substring(0, 100)}...`);
    
    try {
      // Попытка извлечь JSON из ответа
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const result = JSON.parse(jsonMatch[0]);
        this.logger.log(`Level assessment result: ${JSON.stringify(result)}`);
        return result;
      }
      this.logger.warn('No JSON found in level assessment response, using default');
      return { level: 'Beginner', weaknesses: ['базовые знания'] };
    } catch (error) {
      this.logger.error('Error parsing level assessment JSON:', error);
      return { level: 'Beginner', weaknesses: ['базовые знания'] };
    }
  }

  async generateLesson(user: any): Promise<string> {
    this.logger.log(`Generating lesson for user: ${user.telegramId}, level: ${user.englishLevel}`);
    
    const lessonPrompt = `Создай короткий урок (5-10 минут) для пользователя с уровнем ${user.englishLevel}. 
    Интересы: ${user.interests?.join(', ') || 'не определены'}. 
    Слабые места: ${user.weaknesses?.join(', ') || 'базовые знания'}. 
    Сделай урок интерактивным и интересным! Включи практические упражнения.
    ВАЖНО: НЕ давай задания на говорение, произношение или устную речь. Только письменные упражнения: грамматика, словарный запас, понимание текста.`;

    return this.generateResponse(lessonPrompt, user, 'lesson');
  }

  async generateInterestQuestions(userContext?: any): Promise<string> {
    this.logger.log('Generating interest questions for user');
    
    const prompt = `Создай 3-5 интересных вопросов на русском языке, чтобы выяснить увлечения и интересы пользователя. 
    Вопросы должны быть игровыми и помогать понять, что пользователю нравится. 
    Это поможет адаптировать уроки английского под его интересы.`;

    return this.generateResponse(prompt, userContext, 'interest_collection');
  }
}
