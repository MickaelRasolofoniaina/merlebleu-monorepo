import { z } from "zod";
import { CHAT_MESSAGE_MAX_LENGTH } from "./chat-message";

export const sendChatMessageSchema = z.object({
  content: z
    .string()
    .trim()
    .min(1, "Le message ne peut pas être vide")
    .max(
      CHAT_MESSAGE_MAX_LENGTH,
      `Le message ne peut pas dépasser ${CHAT_MESSAGE_MAX_LENGTH} caractères`,
    ),
});

export type SendChatMessageDto = z.infer<typeof sendChatMessageSchema>;
