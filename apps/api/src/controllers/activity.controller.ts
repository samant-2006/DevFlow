import type { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../lib/errors.js';
import * as activityService from '../services/activity.service.js';

export async function listActivity(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const result = await activityService.listWorkspaceActivity(
      req.params.workspaceId,
      req.user.id,
      req.query as never,
    );
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

export async function getActivityEvent(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const event = await activityService.getWorkspaceActivityEvent(
      req.params.workspaceId,
      req.params.activityId,
      req.user.id,
    );
    res.status(200).json({ success: true, data: { event } });
  } catch (error) {
    next(error);
  }
}
