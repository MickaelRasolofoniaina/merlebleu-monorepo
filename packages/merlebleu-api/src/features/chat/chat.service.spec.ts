import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { BadRequestException } from '@nestjs/common';
import { ChatStreamEvent, UserRole } from '@merlebleu/shared';
import { ChatService } from './chat.service';
import { ChatPresenceService } from './chat-presence.service';

const alice = {
  sub: 'user-alice',
  email: 'alice@example.com',
  name: 'Alice Martin',
  role: UserRole.ADMIN,
};
const bob = {
  sub: 'user-bob',
  email: 'bob@example.com',
  name: 'Bob Durand',
  role: UserRole.CASHIER,
};

function buildMessage(id: string, createdAt: string) {
  return {
    id,
    authorId: alice.sub,
    authorName: alice.name,
    authorRole: alice.role,
    content: `message ${id}`,
    createdAt,
  };
}

describe('ChatPresenceService', () => {
  it('keeps a user online until their last stream is closed', () => {
    const presence = new ChatPresenceService();
    const user = { id: alice.sub, name: alice.name, role: alice.role };

    presence.connect(user);
    presence.connect(user);
    presence.disconnect(user.id);
    expect(presence.list()).toEqual([user]);

    presence.disconnect(user.id);
    expect(presence.list()).toEqual([]);
  });

  it('lists users sorted by name', () => {
    const presence = new ChatPresenceService();
    presence.connect({ id: bob.sub, name: bob.name, role: bob.role });
    presence.connect({ id: alice.sub, name: alice.name, role: alice.role });

    expect(presence.list().map((user) => user.name)).toEqual([
      'Alice Martin',
      'Bob Durand',
    ]);
  });
});

describe('ChatService', () => {
  let service: ChatService;
  let presence: ChatPresenceService;
  let rows: ReturnType<typeof buildMessage>[];
  let queryBuilder: Record<string, jest.Mock>;
  let messageRepository: {
    create: jest.Mock<(...args: any[]) => any>;
    save: jest.Mock<(...args: any[]) => any>;
    createQueryBuilder: jest.Mock<(...args: any[]) => any>;
  };
  let readRepository: {
    findOneBy: jest.Mock<(...args: any[]) => any>;
    save: jest.Mock;
  };

  beforeEach(() => {
    rows = [];
    queryBuilder = {
      orderBy: jest.fn<(...args: any[]) => any>().mockReturnThis(),
      addOrderBy: jest.fn<(...args: any[]) => any>().mockReturnThis(),
      take: jest.fn<(...args: any[]) => any>().mockReturnThis(),
      where: jest.fn<(...args: any[]) => any>().mockReturnThis(),
      andWhere: jest.fn<(...args: any[]) => any>().mockReturnThis(),
      getMany: jest
        .fn<(...args: any[]) => any>()
        .mockImplementation(() => Promise.resolve(rows)),
      getCount: jest.fn<(...args: any[]) => any>().mockResolvedValue(4),
    };
    messageRepository = {
      create: jest.fn<(...args: any[]) => any>((value: object) => value),
      save: jest.fn<(...args: any[]) => any>((value: object) =>
        Promise.resolve({
          id: 'message-1',
          createdAt: '2026-11-29T08:00:00.000Z',
          ...value,
        }),
      ),
      createQueryBuilder: jest
        .fn<(...args: any[]) => any>()
        .mockReturnValue(queryBuilder),
    };
    readRepository = {
      findOneBy: jest.fn<(...args: any[]) => any>(),
      save: jest.fn<(...args: any[]) => any>((value: object) =>
        Promise.resolve(value),
      ),
    };
    presence = new ChatPresenceService();
    service = new ChatService(
      messageRepository as never,
      readRepository as never,
      presence,
    );
  });

  describe('send', () => {
    it('stores a snapshot of the author profile', async () => {
      const message = await service.send(alice, 'Bonjour');

      expect(messageRepository.create).toHaveBeenCalledWith({
        authorId: alice.sub,
        authorName: alice.name,
        authorRole: alice.role,
        content: 'Bonjour',
      });
      expect(message).toMatchObject({
        authorId: alice.sub,
        authorName: 'Alice Martin',
        content: 'Bonjour',
      });
    });

    it('broadcasts the saved message to open streams', async () => {
      const events: ChatStreamEvent[] = [];
      const subscription = service
        .openStream(bob)
        .subscribe((event) => events.push(event));

      await service.send(alice, 'Bonjour');
      subscription.unsubscribe();

      expect(events).toContainEqual(
        expect.objectContaining({
          type: 'message',
          message: expect.objectContaining({ content: 'Bonjour' }),
        }),
      );
    });
  });

  describe('openStream', () => {
    it('marks the user online while the stream is open and offline once closed', () => {
      const subscription = service.openStream(alice).subscribe();
      expect(service.listOnline().map((user) => user.id)).toEqual([alice.sub]);

      subscription.unsubscribe();
      expect(service.listOnline()).toEqual([]);
    });

    it('sends the current presence as the first event', () => {
      const events: ChatStreamEvent[] = [];
      const subscription = service
        .openStream(alice)
        .subscribe((event) => events.push(event));
      subscription.unsubscribe();

      expect(events[0]).toEqual({
        type: 'presence',
        users: [{ id: alice.sub, name: alice.name, role: alice.role }],
      });
    });
  });

  describe('findPage', () => {
    it('returns no cursor when there is nothing older', async () => {
      rows = [buildMessage('b', '2026-11-29T08:01:00.000Z')];

      const page = await service.findPage(undefined, 2);

      expect(page.data).toHaveLength(1);
      expect(page.nextCursor).toBeNull();
      expect(queryBuilder.take).toHaveBeenCalledWith(3);
      expect(queryBuilder.where).not.toHaveBeenCalled();
    });

    it('returns a cursor to the oldest message when more exist, and reads it back', async () => {
      rows = [
        buildMessage('c', '2026-11-29T08:03:00.000Z'),
        buildMessage('b', '2026-11-29T08:02:00.000Z'),
        buildMessage('a', '2026-11-29T08:01:00.000Z'),
      ];

      const page = await service.findPage(undefined, 2);

      expect(page.data.map((message) => message.id)).toEqual(['c', 'b']);
      expect(page.nextCursor).not.toBeNull();

      await service.findPage(page.nextCursor!, 2);
      expect(queryBuilder.where).toHaveBeenCalledWith(
        expect.stringContaining('message.createdAt <'),
        { createdAt: new Date('2026-11-29T08:02:00.000Z'), id: 'b' },
      );
    });

    it('rejects a malformed cursor', async () => {
      await expect(service.findPage('not-a-cursor', 10)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('countUnread', () => {
    it('starts counting from now on the first visit', async () => {
      readRepository.findOneBy.mockResolvedValue(null);

      await service.countUnread(alice.sub);

      expect(readRepository.save).toHaveBeenCalledWith({
        userId: alice.sub,
        lastReadAt: expect.any(Date),
      });
    });

    it('counts messages from others written after the last read', async () => {
      const lastReadAt = new Date('2026-11-29T07:00:00.000Z');
      readRepository.findOneBy.mockResolvedValue({
        userId: alice.sub,
        lastReadAt,
      });

      const count = await service.countUnread(alice.sub);

      expect(count).toBe(4);
      expect(queryBuilder.where).toHaveBeenCalledWith(
        'message.createdAt > :lastReadAt',
        { lastReadAt },
      );
      expect(queryBuilder.andWhere).toHaveBeenCalledWith(
        expect.stringContaining('message.authorId !='),
        { userId: alice.sub },
      );
    });
  });
});
