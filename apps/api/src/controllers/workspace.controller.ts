import type { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../lib/errors.js';
import * as workspaceService from '../services/workspace.service.js';

export async function listWorkspaces(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const workspaces = await workspaceService.listWorkspacesForUser(req.user.id);
    res.status(200).json({ success: true, data: { workspaces } });
  } catch (error) {
    next(error);
  }
}

export async function createWorkspace(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const workspace = await workspaceService.createWorkspace(req.user.id, req.body);
    res.status(201).json({ success: true, data: { workspace } });
  } catch (error) {
    next(error);
  }
}

export async function getWorkspace(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const workspace = await workspaceService.getWorkspaceDetails(
      req.params.workspaceId,
      req.user.id,
    );
    res.status(200).json({ success: true, data: { workspace } });
  } catch (error) {
    next(error);
  }
}

export async function updateWorkspace(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const workspace = await workspaceService.updateWorkspace(
      req.params.workspaceId,
      req.user.id,
      req.body,
    );
    res.status(200).json({ success: true, data: { workspace } });
  } catch (error) {
    next(error);
  }
}

export async function deleteWorkspace(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    await workspaceService.deleteWorkspace(req.params.workspaceId, req.user.id);
    res.status(200).json({ success: true, data: { message: 'Workspace deleted' } });
  } catch (error) {
    next(error);
  }
}

export async function listMembers(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const result = await workspaceService.listWorkspaceMembers(req.params.workspaceId, req.user.id);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

export async function addMember(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const member = await workspaceService.addWorkspaceMember(
      req.params.workspaceId,
      req.user.id,
      req.body,
    );
    res.status(201).json({ success: true, data: { member } });
  } catch (error) {
    next(error);
  }
}

export async function createInvitation(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const invitation = await workspaceService.createWorkspaceInvitation(
      req.params.workspaceId,
      req.user.id,
      req.body,
    );
    res.status(201).json({ success: true, data: { invitation } });
  } catch (error) {
    next(error);
  }
}

export async function revokeInvitation(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    await workspaceService.revokeWorkspaceInvitation(
      req.params.workspaceId,
      req.params.invitationId,
      req.user.id,
    );
    res.status(200).json({ success: true, data: { message: 'Invitation revoked' } });
  } catch (error) {
    next(error);
  }
}

export async function listPendingInvitations(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const invitations = await workspaceService.listPendingInvitationsForUser(req.user.email);
    res.status(200).json({ success: true, data: { invitations } });
  } catch (error) {
    next(error);
  }
}

export async function acceptInvitation(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const result = await workspaceService.acceptWorkspaceInvitation(req.params.token, req.user);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

export async function updateMemberRole(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    const member = await workspaceService.updateWorkspaceMemberRole(
      req.params.workspaceId,
      req.params.memberId,
      req.user.id,
      req.body.role,
    );
    res.status(200).json({ success: true, data: { member } });
  } catch (error) {
    next(error);
  }
}

export async function removeMember(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new UnauthorizedError();
    await workspaceService.removeWorkspaceMember(
      req.params.workspaceId,
      req.params.memberId,
      req.user.id,
    );
    res.status(200).json({ success: true, data: { message: 'Member removed' } });
  } catch (error) {
    next(error);
  }
}
