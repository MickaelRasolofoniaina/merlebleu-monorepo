import {
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Button } from 'primeng/button';
import { AvatarModule } from 'primeng/avatar';
import { Textarea } from 'primeng/textarea';
import { CHAT_MESSAGE_MAX_LENGTH, ChatMessage, UserRole } from '@merlebleu/shared';
import { CurrentUserService } from '../../shared/services/current-user.service';
import { getUserRoleLabel } from '../../shared/utils/user-role';
import { ChatMessageView, ChatService } from './chat.service';

type ChatItem =
  | { kind: 'separator'; key: string; label: string }
  | { kind: 'message'; key: string; message: ChatMessageView; own: boolean; showHeader: boolean };

const GROUP_WINDOW_MS = 5 * 60 * 1000;
const NEAR_BOTTOM_PX = 80;

const ROLE_STYLES: Record<UserRole, { badge: string; avatar: string }> = {
  [UserRole.ADMIN]: {
    badge: 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
    avatar: '!bg-blue-100 !text-blue-700',
  },
  [UserRole.CASHIER]: {
    badge: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
    avatar: '!bg-emerald-100 !text-emerald-700',
  },
  [UserRole.PASTRY_CHEF]: {
    badge: 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
    avatar: '!bg-amber-100 !text-amber-700',
  },
};

@Component({
  selector: 'app-chat',
  imports: [Button, AvatarModule, Textarea],
  templateUrl: './chat.html',
})
export class Chat implements OnInit, OnDestroy {
  protected readonly chatService = inject(ChatService);
  private readonly currentUserService = inject(CurrentUserService);

  protected readonly maxLength = CHAT_MESSAGE_MAX_LENGTH;
  protected readonly draft = signal('');
  protected readonly showOnline = signal(false);
  protected readonly newMessagesCount = signal(0);
  protected readonly scrollArea = viewChild<ElementRef<HTMLElement>>('scrollArea');

  protected readonly canSend = computed(() => this.draft().trim().length > 0);

  protected readonly items = computed<ChatItem[]>(() => {
    const items: ChatItem[] = [];
    let previous: ChatMessageView | null = null;

    for (const message of this.chatService.messages()) {
      const day = new Date(message.createdAt).toDateString();
      const isNewDay = !previous || new Date(previous.createdAt).toDateString() !== day;

      if (isNewDay) {
        items.push({
          kind: 'separator',
          key: `day-${day}`,
          label: this.formatDay(message.createdAt),
        });
      }

      const own = this.isOwn(message);
      const showHeader =
        isNewDay ||
        !previous ||
        this.isOwn(previous) !== own ||
        previous.authorId !== message.authorId ||
        new Date(message.createdAt).getTime() - new Date(previous.createdAt).getTime() >
          GROUP_WINDOW_MS;

      items.push({ kind: 'message', key: message.id, message, own, showHeader });
      previous = message;
    }

    return items;
  });

  private lastMessageId: string | null = null;

  constructor() {
    // Follow the conversation: stay at the bottom unless the reader scrolled up.
    effect(() => {
      const messages = this.chatService.messages();
      const last = messages.length > 0 ? messages[messages.length - 1] : null;
      const lastId = last?.id ?? null;
      const wasLast = this.lastMessageId;
      this.lastMessageId = lastId;

      if (!last || lastId === wasLast) {
        return;
      }
      // Replacing a pending message by its saved copy is not a new message.
      if (wasLast?.startsWith('pending-') && !lastId?.startsWith('pending-')) {
        return;
      }

      queueMicrotask(() => {
        if (wasLast === null || this.isOwn(last) || this.isNearBottom()) {
          this.scrollToBottom();
        } else {
          this.newMessagesCount.update((count) => count + 1);
        }
      });
    });
  }

  ngOnInit(): void {
    this.chatService.isPageOpen.set(true);
    this.chatService.loadInitial();
    this.chatService.markRead();
  }

  ngOnDestroy(): void {
    this.chatService.isPageOpen.set(false);
  }

  @HostListener('document:visibilitychange')
  protected onVisibilityChange(): void {
    if (document.visibilityState === 'visible' && this.chatService.unreadCount() > 0) {
      this.chatService.markRead();
    }
  }

  protected onScroll(): void {
    const area = this.scrollArea()?.nativeElement;
    if (!area) {
      return;
    }
    if (this.isNearBottom()) {
      this.newMessagesCount.set(0);
    }
    if (area.scrollTop < 60 && this.chatService.hasMore() && !this.chatService.isLoadingOlder()) {
      const previousHeight = area.scrollHeight;
      this.chatService.loadOlder(() =>
        // keep the reader on the same message once older ones are inserted above
        queueMicrotask(() => {
          area.scrollTop = area.scrollHeight - previousHeight;
        }),
      );
    }
  }

  protected onEnter(event: Event): void {
    const keyboardEvent = event as KeyboardEvent;
    if (keyboardEvent.shiftKey) {
      return;
    }
    keyboardEvent.preventDefault();
    this.send();
  }

  protected send(): void {
    const content = this.draft().trim();
    if (!content) {
      return;
    }
    this.chatService.send(content);
    this.draft.set('');
  }

  protected scrollToBottom(): void {
    const area = this.scrollArea()?.nativeElement;
    if (area) {
      area.scrollTop = area.scrollHeight;
      this.newMessagesCount.set(0);
    }
  }

  protected toggleOnline(): void {
    this.showOnline.update((open) => !open);
  }

  protected isMe(userId: string): boolean {
    return userId === this.currentUserService.user()?.id;
  }

  protected roleLabel(role: UserRole): string {
    return getUserRoleLabel(role);
  }

  protected roleStyle(role: UserRole): { badge: string; avatar: string } {
    return ROLE_STYLES[role];
  }

  protected initials(name: string): string {
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('');
  }

  protected formatTime(iso: string): string {
    return new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }

  private isOwn(message: ChatMessage | ChatMessageView): boolean {
    if ('status' in message && message.status !== 'sent') {
      return true;
    }
    return message.authorId !== null && message.authorId === this.currentUserService.user()?.id;
  }

  private isNearBottom(): boolean {
    const area = this.scrollArea()?.nativeElement;
    return !area || area.scrollHeight - area.scrollTop - area.clientHeight < NEAR_BOTTOM_PX;
  }

  private formatDay(iso: string): string {
    const date = new Date(iso);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    if (date.toDateString() === today.toDateString()) {
      return "Aujourd'hui";
    }
    if (date.toDateString() === yesterday.toDateString()) {
      return 'Hier';
    }
    return date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  }
}
