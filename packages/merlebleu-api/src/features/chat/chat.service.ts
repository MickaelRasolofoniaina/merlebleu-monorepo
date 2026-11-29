import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Observable, Subject } from 'rxjs';
import {
  ChatMessage,
  ChatMessagePage,
  ChatOnlineUser,
  ChatStreamEvent,
} from '@merlebleu/shared';
import { CurrentUserPayload } from '@shared/auth/current-user.decorator';
import { ChatMessageEntity, ChatReadEntity } from './chat.entity';
import { ChatPresenceService } from './chat-presence.service';

@Injectable()
export class ChatService {
  private readonly events$ = new Subject<ChatStreamEvent>();

  constructor(
    @InjectRepository(ChatMessageEntity)
    private messageRepository: Repository<ChatMessageEntity>,
    @InjectRepository(ChatReadEntity)
    private readRepository: Repository<ChatReadEntity>,
    private presence: ChatPresenceService,
  ) {}

  /** One stream per open browser tab; opening or closing it changes presence. */
  openStream(user: CurrentUserPayload): Observable<ChatStreamEvent> {
    return new Observable<ChatStreamEvent>((subscriber) => {
      const onlineUser: ChatOnlineUser = {
        id: user.sub,
        name: user.name,
        role: user.role,
      };
      this.presence.connect(onlineUser);

      const subscription = this.events$.subscribe(subscriber);
      this.events$.next({ type: 'presence', users: this.presence.list() });

      return () => {
        subscription.unsubscribe();
        this.presence.disconnect(user.sub);
        this.events$.next({ type: 'presence', users: this.presence.list() });
      };
    });
  }

  listOnline(): ChatOnlineUser[] {
    return this.presence.list();
  }

  async send(user: CurrentUserPayload, content: string): Promise<ChatMessage> {
    const message = await this.messageRepository.save(
      this.messageRepository.create({
        authorId: user.sub,
        authorName: user.name,
        authorRole: user.role,
        content,
      }),
    );
    const saved = this.toMessage(message);
    this.events$.next({ type: 'message', message: saved });
    return saved;
  }

  /** Newest first. The cursor is the (createdAt, id) pair of the oldest message already loaded. */
  async findPage(
    cursor: string | undefined,
    limit: number,
  ): Promise<ChatMessagePage> {
    const query = this.messageRepository
      .createQueryBuilder('message')
      .orderBy('message.createdAt', 'DESC')
      .addOrderBy('message.id', 'DESC')
      .take(limit + 1);

    if (cursor) {
      const { createdAt, id } = this.decodeCursor(cursor);
      query.where(
        '(message.createdAt < :createdAt OR (message.createdAt = :createdAt AND message.id < :id))',
        { createdAt, id },
      );
    }

    const rows = await query.getMany();
    const hasMore = rows.length > limit;
    const data = rows.slice(0, limit).map((row) => this.toMessage(row));

    return {
      data,
      nextCursor:
        hasMore && data.length > 0
          ? this.encodeCursor(data[data.length - 1])
          : null,
    };
  }

  /** Messages written by others since the user last opened the chat. */
  async countUnread(userId: string): Promise<number> {
    let read = await this.readRepository.findOneBy({ userId });

    if (!read) {
      // first visit: start counting from now rather than from the whole history
      read = await this.markRead(userId);
    }

    return this.messageRepository
      .createQueryBuilder('message')
      .where('message.createdAt > :lastReadAt', { lastReadAt: read.lastReadAt })
      .andWhere('(message.authorId IS NULL OR message.authorId != :userId)', {
        userId,
      })
      .getCount();
  }

  async markRead(userId: string): Promise<ChatReadEntity> {
    return this.readRepository.save({ userId, lastReadAt: new Date() });
  }

  private encodeCursor(message: ChatMessage): string {
    return Buffer.from(`${message.createdAt}|${message.id}`).toString(
      'base64url',
    );
  }

  private decodeCursor(cursor: string): { createdAt: Date; id: string } {
    const [createdAt, id] = Buffer.from(cursor, 'base64url')
      .toString('utf8')
      .split('|');
    const date = new Date(createdAt);

    if (!id || Number.isNaN(date.getTime())) {
      throw new BadRequestException('Invalid cursor');
    }

    return { createdAt: date, id };
  }

  private toMessage(entity: ChatMessageEntity): ChatMessage {
    return {
      id: entity.id,
      authorId: entity.authorId,
      authorName: entity.authorName,
      authorRole: entity.authorRole,
      content: entity.content,
      createdAt: new Date(entity.createdAt).toISOString(),
    };
  }
}
