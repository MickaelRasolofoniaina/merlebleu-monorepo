import { EntitySchema } from 'typeorm';
import { ChatMessage, UserRole } from '@merlebleu/shared';
import { UserEntity } from '../identity/user/user.entity';

export class ChatMessageEntity implements ChatMessage {
  id: string;
  authorId: string | null;
  authorName: string;
  authorRole: UserRole;
  content: string;
  createdAt: string;
  author?: UserEntity;
}

export class ChatReadEntity {
  userId: string;
  lastReadAt: Date;
  user?: UserEntity;
}

export const ChatMessageSchema = new EntitySchema<ChatMessageEntity>({
  name: 'ChatMessageEntity',
  tableName: 'chat_messages',
  target: ChatMessageEntity,
  columns: {
    id: {
      type: 'uuid',
      primary: true,
      generated: 'uuid',
    },
    authorId: {
      type: 'uuid',
      nullable: true,
    },
    // snapshot of the author profile: messages stay readable once the user is deleted
    authorName: {
      type: 'varchar',
      length: 100,
    },
    authorRole: {
      type: 'enum',
      enum: UserRole,
    },
    content: {
      type: 'text',
    },
    createdAt: {
      type: 'timestamptz',
      precision: 3,
      createDate: true,
    },
  },
  indices: [{ columns: ['createdAt', 'id'] }],
  relations: {
    author: {
      type: 'many-to-one',
      target: () => UserEntity,
      joinColumn: {
        name: 'authorId',
        referencedColumnName: 'id',
      },
      nullable: true,
      onDelete: 'SET NULL',
    },
  },
});

export const ChatReadSchema = new EntitySchema<ChatReadEntity>({
  name: 'ChatReadEntity',
  tableName: 'chat_reads',
  target: ChatReadEntity,
  columns: {
    userId: {
      type: 'uuid',
      primary: true,
    },
    lastReadAt: {
      type: 'timestamptz',
      precision: 3,
    },
  },
  relations: {
    user: {
      type: 'one-to-one',
      target: () => UserEntity,
      joinColumn: {
        name: 'userId',
        referencedColumnName: 'id',
      },
      onDelete: 'CASCADE',
    },
  },
});
