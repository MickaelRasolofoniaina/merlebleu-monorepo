import { createZodDto } from 'nestjs-zod';
import { overviewQuerySchema } from '@merlebleu/shared';

export class OverviewQueryDto extends createZodDto(overviewQuerySchema) {}
