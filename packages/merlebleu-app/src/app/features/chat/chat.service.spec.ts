import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ChatMessage, UserRole } from '@merlebleu/shared';
import { environment } from '@env/environment';
import { CurrentUserService } from '../../shared/services/current-user.service';
import { NotificationService } from '../../shared/services/notification.service';
import { ChatService } from './chat.service';

const apiUrl = `${environment.apiBaseUrl}/chat`;

function buildMessage(id: string, createdAt: string): ChatMessage {
  return {
    id,
    authorId: 'user-alice',
    authorName: 'Alice Martin',
    authorRole: UserRole.ADMIN,
    content: `message ${id}`,
    createdAt,
  };
}

describe('ChatService', () => {
  let service: ChatService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: CurrentUserService, useValue: { user: signal({ id: 'user-me' }) } },
        { provide: NotificationService, useValue: { playSound: () => undefined } },
      ],
    });
    service = TestBed.inject(ChatService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('shows messages oldest first and remembers that older ones exist', () => {
    service.loadInitial();
    http.expectOne(`${apiUrl}/messages?limit=30`).flush({
      data: [
        buildMessage('b', '2026-11-29T08:02:00.000Z'),
        buildMessage('a', '2026-11-29T08:01:00.000Z'),
      ],
      nextCursor: 'cursor-1',
    });

    expect(service.messages().map((message) => message.id)).toEqual(['a', 'b']);
    expect(service.hasMore()).toBeTrue();
    expect(service.isLoading()).toBeFalse();
  });

  it('prepends older messages when loading the previous page', () => {
    service.loadInitial();
    http.expectOne(`${apiUrl}/messages?limit=30`).flush({
      data: [buildMessage('b', '2026-11-29T08:02:00.000Z')],
      nextCursor: 'cursor-1',
    });

    service.loadOlder(() => undefined);
    http.expectOne(`${apiUrl}/messages?limit=30&before=cursor-1`).flush({
      data: [buildMessage('a', '2026-11-29T08:01:00.000Z')],
      nextCursor: null,
    });

    expect(service.messages().map((message) => message.id)).toEqual(['a', 'b']);
    expect(service.hasMore()).toBeFalse();
  });

  it('shows a sent message at once, then replaces it with the saved copy', () => {
    service.send('Bonjour');
    expect(service.messages()[0].status).toBe('sending');

    http
      .expectOne({ method: 'POST', url: `${apiUrl}/messages` })
      .flush(buildMessage('saved-1', '2026-11-29T08:03:00.000Z'));

    expect(service.messages().length).toBe(1);
    expect(service.messages()[0].id).toBe('saved-1');
    expect(service.messages()[0].status).toBe('sent');
  });

  it('keeps a failed message so it can be retried', () => {
    service.send('Bonjour');
    const pendingId = service.messages()[0].id;
    http
      .expectOne({ method: 'POST', url: `${apiUrl}/messages` })
      .flush('error', { status: 500, statusText: 'Server Error' });

    expect(service.messages()[0].status).toBe('failed');

    service.retry(pendingId);
    expect(service.messages()[0].status).toBe('sending');
    http
      .expectOne({ method: 'POST', url: `${apiUrl}/messages` })
      .flush(buildMessage('saved-2', '2026-11-29T08:04:00.000Z'));

    expect(service.messages()[0].status).toBe('sent');
  });

  it('removes a failed message when the user discards it', () => {
    service.send('Bonjour');
    const pendingId = service.messages()[0].id;
    http
      .expectOne({ method: 'POST', url: `${apiUrl}/messages` })
      .flush('error', { status: 500, statusText: 'Server Error' });

    service.discard(pendingId);

    expect(service.messages()).toEqual([]);
  });

  it('resets the unread count when the chat is marked as read', () => {
    service.unreadCount.set(3);

    service.markRead();

    http.expectOne({ method: 'PATCH', url: `${apiUrl}/read` }).flush(null);
    expect(service.unreadCount()).toBe(0);
  });
});
