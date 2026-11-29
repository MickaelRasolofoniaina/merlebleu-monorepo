import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

/** Rate limits per signed-in user: users of one shop usually share a single IP. */
@Injectable()
export class ChatThrottlerGuard extends ThrottlerGuard {
  protected getTracker(
    req: Record<string, any> & { user?: { sub?: string }; ip?: string },
  ): Promise<string> {
    return Promise.resolve(req.user?.sub ?? req.ip ?? 'unknown');
  }
}
