import type { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../lib/errors.js';
import * as analyticsService from '../services/analytics.service.js';

export async function getWorkspaceAnalytics(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const analytics = await analyticsService.getWorkspaceAnalytics(
      req.params.workspaceId,
      req.user.id,
    );
    res.status(200).json({ success: true, data: analytics });
  } catch (error) {
    next(error);
  }
}
