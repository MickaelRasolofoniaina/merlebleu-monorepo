import { UserRole } from "../identity/user/user";

export const CHAT_MESSAGE_MAX_LENGTH = 1000;

export interface ChatMessage {
  id: string;
  /** Null once the author has been deleted; the snapshot below stays readable. */
  authorId: string | null;
  authorName: string;
  authorRole: UserRole;
  content: string;
  createdAt: string;
}

export interface ChatOnlineUser {
  id: string;
  name: string;
  role: UserRole;
}

/** Messages are returned newest first; `nextCursor` is null when no older message exists. */
export interface ChatMessagePage {
  data: ChatMessage[];
  nextCursor: string | null;
}

export type ChatStreamEvent =
  | { type: "message"; message: ChatMessage }
  | { type: "presence"; users: ChatOnlineUser[] };
