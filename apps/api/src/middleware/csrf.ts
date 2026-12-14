import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { ForbiddenError } from '../lib/errors.js';

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function extractOrigin(urlValue: string): string | null {
  try {
    return new URL(urlValue).origin;
  } catch {
    return null;
  }
}

/**
 * Defense-in-depth CSRF protection alongside SameSite=Lax HTTP-only cookies:
 * rejects mutating browser requests whose Origin or Referer does not match configured CORS origins.
 */
export function verifyCsrfOrigin(req: Request, _res: Response, next: NextFunction): void {
  if (!MUTATING_METHODS.has(req.method)) {
    return next();
  }

  const originHeader = req.get('origin');
  const refererHeader = req.get('referer');

  if (originHeader) {
    if (!env.corsOrigins.includes(originHeader)) {
      return next(new ForbiddenError('Origin not permitted for state-changing request'));
    }
    return next();
  }

  if (refererHeader) {
    const refererOrigin = extractOrigin(refererHeader);
    if (!refererOrigin || !env.corsOrigins.includes(refererOrigin)) {
      return next(new ForbiddenError('Referer origin not permitted for state-changing request'));
    }
  }

  next();
}
