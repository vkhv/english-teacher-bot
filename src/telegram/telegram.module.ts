import { Module } from '@nestjs/common';
import { TelegramService } from './telegram.service';
import { AiModule } from '../ai/ai.module';
import { UserModule } from '../user/user.module';
import { ConversationModule } from '../conversation/conversation.module';

@Module({
  imports: [AiModule, UserModule, ConversationModule],
  providers: [TelegramService],
})
export class TelegramModule {}
