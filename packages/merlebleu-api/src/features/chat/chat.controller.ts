import {
  Body,
  Controller,
  Get,
  HttpCode,
  MessageEvent,
  Patch,
  Post,
  Query,
  Sse,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { parsePositiveInt } from '@shared/pagination/pagination.utils';
import { CurrentUser } from '@shared/auth/current-user.decorator';
import type { CurrentUserPayload } from '@shared/auth/current-user.decorator';
import { ChatService } from './chat.service';
import { SendChatMessageDto } from './chat.dto';
import { ChatThrottlerGuard } from './chat-throttler.guard';

@Controller('chat')
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Sse('stream')
  stream(
    @CurrentUser() currentUser: CurrentUserPayload,
  ): Observable<MessageEvent> {
    return this.chatService
      .openStream(currentUser)
      .pipe(map((event) => ({ data: event })));
  }

  @Get('messages')
  listMessages(
    @Query('before') before?: string,
    @Query('limit') limit?: string,
  ) {
    return this.chatService.findPage(before, parsePositiveInt(limit, 30, 100));
  }

  @Post('messages')
  @UseGuards(ChatThrottlerGuard)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  sendMessage(
    @CurrentUser() currentUser: CurrentUserPayload,
    @Body() dto: SendChatMessageDto,
  ) {
    return this.chatService.send(currentUser, dto.content);
  }

  @Get('online')
  listOnline() {
    return this.chatService.listOnline();
  }

  @Get('unread-count')
  getUnreadCount(@CurrentUser() currentUser: CurrentUserPayload) {
    return this.chatService.countUnread(currentUser.sub);
  }

  @Patch('read')
  @HttpCode(204)
  async markRead(
    @CurrentUser() currentUser: CurrentUserPayload,
  ): Promise<void> {
    await this.chatService.markRead(currentUser.sub);
  }
}
