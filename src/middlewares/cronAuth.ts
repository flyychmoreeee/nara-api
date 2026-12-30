import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { errorResponse } from '../lib/response';

/**
 * Optional secret guard for cron-triggered endpoints.
 * If CRON_SECRET is configured in .env, accepts:
 *  - Authorization: Bearer <secret>
 *  - x-cron-secret: <secret>
 *  - ?secret=<secret>
 */
export function cronAuth(req: Request, res: Response, next: NextFunction): void {
  if (!env.cronSecret) {
    next();
    return;
  }

  const authHeader = req.headers.authorization;
  const bearerToken = authHeader?.startsWith('Bearer ')
    ? authHeader.slice('Bearer '.length).trim()
    : '';
  const headerToken = String(req.headers['x-cron-secret'] ?? '').trim();
  const queryToken = String(req.query.secret ?? '').trim();

  if (
    bearerToken === env.cronSecret ||
    headerToken === env.cronSecret ||
    queryToken === env.cronSecret
  ) {
    next();
    return;
  }

  errorResponse(res, 'Unauthorized cron trigger', 401);
}
