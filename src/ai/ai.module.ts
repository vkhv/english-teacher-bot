import { Module } from '@nestjs/common';
import { AiService } from './ai.service';
import { ConversationModule } from '../conversation/conversation.module';

@Module({
  imports: [ConversationModule],
  providers: [AiService],
  exports: [AiService],
})
export class AiModule {}
