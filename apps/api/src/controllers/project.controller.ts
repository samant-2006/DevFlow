import type { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../lib/errors.js';
import * as projectService from '../services/project.service.js';

export async function listProjects(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const result = await projectService.listWorkspaceProjects(
      req.params.workspaceId,
      req.user.id,
      req.query as never,
    );
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

export async function createProject(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const project = await projectService.createProject(
      req.params.workspaceId,
      req.user.id,
      req.body,
    );
    res.status(201).json({ success: true, data: { project } });
  } catch (error) {
    next(error);
  }
}

export async function getProject(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const project = await projectService.getProjectDetails(req.params.projectId, req.user.id);
    res.status(200).json({ success: true, data: { project } });
  } catch (error) {
    next(error);
  }
}

export async function updateProject(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const project = await projectService.updateProject(req.params.projectId, req.user.id, req.body);
    res.status(200).json({ success: true, data: { project } });
  } catch (error) {
    next(error);
  }
}

export async function deleteProject(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    await projectService.deleteProject(req.params.projectId, req.user.id);
    res.status(200).json({ success: true, data: { message: 'Project deleted' } });
  } catch (error) {
    next(error);
  }
}

export async function addProjectMember(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const member = await projectService.addProjectMember(
      req.params.projectId,
      req.user.id,
      req.body,
    );
    res.status(201).json({ success: true, data: { member } });
  } catch (error) {
    next(error);
  }
}

export async function removeProjectMember(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    await projectService.removeProjectMember(
      req.params.projectId,
      req.params.memberId,
      req.user.id,
    );
    res.status(200).json({ success: true, data: { message: 'Project member removed' } });
  } catch (error) {
    next(error);
  }
}
