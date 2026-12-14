import type { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../lib/errors.js';
import * as taskService from '../services/task.service.js';

export async function listTasks(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const result = await taskService.listProjectTasks(
      req.params.projectId,
      req.user.id,
      req.query as never,
    );
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

export async function createTask(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const task = await taskService.createTask(req.params.projectId, req.user.id, req.body);
    res.status(201).json({ success: true, data: { task } });
  } catch (error) {
    next(error);
  }
}

export async function getTask(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const task = await taskService.getTaskDetails(req.params.taskId, req.user.id);
    res.status(200).json({ success: true, data: { task } });
  } catch (error) {
    next(error);
  }
}

export async function updateTask(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const task = await taskService.updateTask(req.params.taskId, req.user.id, req.body);
    res.status(200).json({ success: true, data: { task } });
  } catch (error) {
    next(error);
  }
}

export async function deleteTask(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    await taskService.deleteTask(req.params.taskId, req.user.id);
    res.status(200).json({ success: true, data: { message: 'Task deleted' } });
  } catch (error) {
    next(error);
  }
}
