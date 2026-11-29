import { Injectable } from '@nestjs/common';
import { ChatOnlineUser } from '@merlebleu/shared';

/**
 * Tracks who has at least one open chat stream. State lives in memory,
 * so presence is only correct with a single API instance.
 */
@Injectable()
export class ChatPresenceService {
  private readonly connections = new Map<
    string,
    { user: ChatOnlineUser; count: number }
  >();

  connect(user: ChatOnlineUser): void {
    const entry = this.connections.get(user.id);
    if (entry) {
      entry.count += 1;
    } else {
      this.connections.set(user.id, { user, count: 1 });
    }
  }

  disconnect(userId: string): void {
    const entry = this.connections.get(userId);
    if (!entry) {
      return;
    }
    entry.count -= 1;
    if (entry.count <= 0) {
      this.connections.delete(userId);
    }
  }

  list(): ChatOnlineUser[] {
    return [...this.connections.values()]
      .map((entry) => entry.user)
      .sort((a, b) => a.name.localeCompare(b.name));
  }
}
