import { computed, inject, Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { finalize } from 'rxjs';
import {
  ChatMessage,
  ChatMessagePage,
  ChatOnlineUser,
  ChatStreamEvent,
} from '@merlebleu/shared';
import { environment } from '@env/environment';
import { NotificationService } from '../../shared/services/notification.service';
import { CurrentUserService } from '../../shared/services/current-user.service';

const PAGE_SIZE = 30;

export type ChatMessageStatus = 'sent' | 'sending' | 'failed';

export interface ChatMessageView extends ChatMessage {
  status: ChatMessageStatus;
}

@Injectable({ providedIn: 'root' })
export class ChatService {
  private readonly http = inject(HttpClient);
  private readonly notificationService = inject(NotificationService);
  private readonly currentUserService = inject(CurrentUserService);
  private readonly apiUrl = `${environment.apiBaseUrl}/chat`;
  private eventSource: EventSource | null = null;
  private pendingCounter = 0;
  private nextCursor: string | null = null;

  /** Oldest first, so the template can render the list top to bottom. */
  readonly messages = signal<ChatMessageView[]>([]);
  readonly onlineUsers = signal<ChatOnlineUser[]>([]);
  readonly unreadCount = signal(0);
  readonly isLoading = signal(false);
  readonly isLoadingOlder = signal(false);
  readonly hasMore = signal(false);
  /** Set by the chat page: while it is open and the tab visible, nothing is unread. */
  readonly isPageOpen = signal(false);
  readonly hasMessages = computed(() => this.messages().length > 0);

  connect(): void {
    if (this.eventSource) {
      return;
    }

    this.eventSource = new EventSource(`${this.apiUrl}/stream`, {
      withCredentials: true,
    });

    // Resync on every (re)connection: messages sent while the stream was down
    // would otherwise be missing.
    this.eventSource.onopen = () => {
      this.refreshUnreadCount();
      if (this.messages().length > 0) {
        this.syncLatest();
      }
    };

    this.eventSource.onmessage = (event) => {
      this.handleEvent(JSON.parse(event.data) as ChatStreamEvent);
    };
  }

  disconnect(): void {
    this.eventSource?.close();
    this.eventSource = null;
    this.onlineUsers.set([]);
  }

  loadInitial(): void {
    this.isLoading.set(true);
    this.http
      .get<ChatMessagePage>(`${this.apiUrl}/messages?limit=${PAGE_SIZE}`)
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe((page) => {
        this.nextCursor = page.nextCursor;
        this.hasMore.set(page.nextCursor !== null);
        this.messages.set(this.toViews(page.data).reverse());
      });
  }

  loadOlder(onLoaded: () => void): void {
    if (!this.nextCursor || this.isLoadingOlder()) {
      return;
    }

    this.isLoadingOlder.set(true);
    this.http
      .get<ChatMessagePage>(
        `${this.apiUrl}/messages?limit=${PAGE_SIZE}&before=${this.nextCursor}`,
      )
      .pipe(finalize(() => this.isLoadingOlder.set(false)))
      .subscribe((page) => {
        this.nextCursor = page.nextCursor;
        this.hasMore.set(page.nextCursor !== null);
        this.messages.update((list) => [
          ...this.toViews(page.data).reverse(),
          ...list,
        ]);
        onLoaded();
      });
  }

  send(content: string): void {
    const pending: ChatMessageView = {
      id: `pending-${++this.pendingCounter}`,
      authorId: null,
      authorName: '',
      authorRole: 'CASHIER' as ChatMessage['authorRole'],
      content,
      createdAt: new Date().toISOString(),
      status: 'sending',
    };
    this.messages.update((list) => [...list, pending]);
    this.post(pending.id, content);
  }

  retry(pendingId: string): void {
    const message = this.messages().find((item) => item.id === pendingId);
    if (!message) {
      return;
    }
    this.updatePending(pendingId, { status: 'sending' });
    this.post(pendingId, message.content);
  }

  discard(pendingId: string): void {
    this.messages.update((list) => list.filter((item) => item.id !== pendingId));
  }

  markRead(): void {
    this.unreadCount.set(0);
    this.http.patch<void>(`${this.apiUrl}/read`, {}).subscribe();
  }

  refreshUnreadCount(): void {
    if (this.isChatVisible()) {
      this.markRead();
      return;
    }
    this.http
      .get<number>(`${this.apiUrl}/unread-count`)
      .subscribe((count) => this.unreadCount.set(count));
  }

  isChatVisible(): boolean {
    return this.isPageOpen() && document.visibilityState === 'visible';
  }

  private post(pendingId: string, content: string): void {
    this.http
      .post<ChatMessage>(`${this.apiUrl}/messages`, { content })
      .subscribe({
        next: (saved) => {
          // The stream may already have delivered this message: avoid a duplicate.
          this.messages.update((list) => {
            const withoutPending = list.filter((item) => item.id !== pendingId);
            return withoutPending.some((item) => item.id === saved.id)
              ? withoutPending
              : [...withoutPending, { ...saved, status: 'sent' }];
          });
        },
        // The error toast is shown by httpErrorInterceptor; keep the text so it can be retried.
        error: () => this.updatePending(pendingId, { status: 'failed' }),
      });
  }

  private updatePending(id: string, changes: Partial<ChatMessageView>): void {
    this.messages.update((list) =>
      list.map((item) => (item.id === id ? { ...item, ...changes } : item)),
    );
  }

  private handleEvent(event: ChatStreamEvent): void {
    if (event.type === 'presence') {
      this.onlineUsers.set(event.users);
      return;
    }

    const message = event.message;
    if (this.messages().some((item) => item.id === message.id)) {
      return;
    }
    // Pages that were not opened yet have no list to append to; the unread count covers them.
    if (this.hasMessages() || this.isPageOpen()) {
      this.messages.update((list) => [...list, { ...message, status: 'sent' }]);
    }

    if (this.isOwnMessage(message)) {
      return;
    }
    if (this.isChatVisible()) {
      this.markRead();
    } else {
      this.unreadCount.update((count) => count + 1);
      this.notificationService.playSound();
    }
  }

  private isOwnMessage(message: ChatMessage): boolean {
    return (
      message.authorId !== null &&
      message.authorId === this.currentUserService.user()?.id
    );
  }

  /** Fetches the latest page and merges what was missed while the stream was down. */
  private syncLatest(): void {
    this.http
      .get<ChatMessagePage>(`${this.apiUrl}/messages?limit=${PAGE_SIZE}`)
      .subscribe((page) => {
        this.messages.update((list) => {
          const known = new Set(list.map((item) => item.id));
          const missed = this.toViews(page.data).filter(
            (item) => !known.has(item.id),
          );
          if (missed.length === 0) {
            return list;
          }
          const sent = [...list.filter((item) => item.status === 'sent'), ...missed];
          sent.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
          return [...sent, ...list.filter((item) => item.status !== 'sent')];
        });
      });
  }

  private toViews(messages: ChatMessage[]): ChatMessageView[] {
    return messages.map((message) => ({ ...message, status: 'sent' }));
  }
}
