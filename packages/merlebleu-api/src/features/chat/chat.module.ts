import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerModule } from '@nestjs/throttler';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';
import { ChatPresenceService } from './chat-presence.service';
import { ChatThrottlerGuard } from './chat-throttler.guard';
import { ChatMessageSchema, ChatReadSchema } from './chat.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([ChatMessageSchema, ChatReadSchema]),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 20 }]),
  ],
  controllers: [ChatController],
  providers: [ChatService, ChatPresenceService, ChatThrottlerGuard],
})
export class ChatModule {}
