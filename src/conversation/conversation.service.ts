import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Conversation } from './entities/conversation.entity';

@Injectable()
export class ConversationService {
  constructor(
    @InjectRepository(Conversation)
    private conversationRepository: Repository<Conversation>,
  ) {}

  async saveMessage(
    userId: number,
    userMessage: string,
    botResponse: string,
    type: string = 'regular',
    context?: string,
    metadata?: any
  ): Promise<Conversation> {
    console.log(`Saving conversation for user ${userId}, type: ${type}`);
    
    const conversation = this.conversationRepository.create({
      userId,
      userMessage,
      botResponse,
      context,
      type,
      metadata: metadata ? JSON.stringify(metadata) : null,
    });

    const saved = await this.conversationRepository.save(conversation);
    console.log(`Conversation saved with ID: ${saved.id}`);
    
    return saved;
  }

  async getRecentConversations(userId: number, limit: number = 10): Promise<Conversation[]> {
    console.log(`Getting recent conversations for user ${userId}, limit: ${limit}`);
    
    const conversations = await this.conversationRepository.find({
      where: { userId },
      order: { createdAt: 'DESC' },
      take: limit,
    });

    console.log(`Found ${conversations.length} recent conversations`);
    return conversations.reverse(); // Reverse to get chronological order
  }

  async getConversationContext(userId: number, limit: number = 5): Promise<string> {
    console.log(`Building conversation context for user ${userId}`);
    
    const conversations = await this.getRecentConversations(userId, limit);
    
    if (conversations.length === 0) {
      console.log('No previous conversations found');
      return '';
    }

    const context = conversations.map(conv => {
      return `User: ${conv.userMessage}\nBot: ${conv.botResponse}`;
    }).join('\n\n');

    console.log(`Context built with ${conversations.length} conversations, length: ${context.length}`);
    return context;
  }

  async getConversationsByType(userId: number, type: string, limit: number = 5): Promise<Conversation[]> {
    console.log(`Getting conversations of type ${type} for user ${userId}`);
    
    const conversations = await this.conversationRepository.find({
      where: { userId, type },
      order: { createdAt: 'DESC' },
      take: limit,
    });

    console.log(`Found ${conversations.length} conversations of type ${type}`);
    return conversations.reverse();
  }

  async getTotalConversations(userId: number): Promise<number> {
    const count = await this.conversationRepository.count({ where: { userId } });
    console.log(`Total conversations for user ${userId}: ${count}`);
    return count;
  }

  async clearUserConversations(userId: number): Promise<void> {
    console.log(`Clearing all conversations for user ${userId}`);
    await this.conversationRepository.delete({ userId });
    console.log(`Conversations cleared for user ${userId}`);
  }
}
