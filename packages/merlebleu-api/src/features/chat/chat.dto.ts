import { sendChatMessageSchema } from '@merlebleu/shared';
import { createZodDto } from 'nestjs-zod';

export class SendChatMessageDto extends createZodDto(sendChatMessageSchema) {}
