import { WorkspaceRole } from '@prisma/client';
import { BadRequestError, ForbiddenError, NotFoundError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';

export const WORKSPACE_WRITE_ROLES: WorkspaceRole[] = [
  WorkspaceRole.OWNER,
  WorkspaceRole.ADMIN,
  WorkspaceRole.MEMBER,
];

export const WORKSPACE_ADMIN_ROLES: WorkspaceRole[] = [WorkspaceRole.OWNER, WorkspaceRole.ADMIN];

export async function requireWorkspaceMembership(
  workspaceId: string,
  userId: string,
  allowedRoles?: WorkspaceRole[],
) {
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { id: true, name: true, slug: true, ownerId: true },
  });

  if (!workspace) {
    throw new NotFoundError('Workspace not found');
  }

  const membership = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: { workspaceId, userId },
    },
  });

  if (!membership) {
    throw new ForbiddenError('You do not have access to this workspace');
  }

  if (allowedRoles && !allowedRoles.includes(membership.role)) {
    throw new ForbiddenError('Your workspace role does not permit this action');
  }

  return { workspace, membership };
}

export async function requireProjectAccess(
  projectId: string,
  userId: string,
  allowedWorkspaceRoles?: WorkspaceRole[],
) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      workspace: {
        select: { id: true, name: true, slug: true },
      },
    },
  });

  if (!project) {
    throw new NotFoundError('Project not found');
  }

  const membership = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: {
        workspaceId: project.workspaceId,
        userId,
      },
    },
  });

  if (!membership) {
    throw new ForbiddenError('You do not have access to this project');
  }

  if (allowedWorkspaceRoles && !allowedWorkspaceRoles.includes(membership.role)) {
    throw new ForbiddenError('Your workspace role does not permit this action');
  }

  return { project, membership };
}

export async function requireTaskAccess(
  taskId: string,
  userId: string,
  allowedWorkspaceRoles?: WorkspaceRole[],
) {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: {
      project: {
        select: { id: true, name: true, workspaceId: true, status: true },
      },
    },
  });

  if (!task) {
    throw new NotFoundError('Task not found');
  }

  const membership = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: {
        workspaceId: task.project.workspaceId,
        userId,
      },
    },
  });

  if (!membership) {
    throw new ForbiddenError('You do not have access to this task');
  }

  if (allowedWorkspaceRoles && !allowedWorkspaceRoles.includes(membership.role)) {
    throw new ForbiddenError('Your workspace role does not permit this action');
  }

  return { task, membership };
}

export async function assertUserInWorkspace(
  workspaceId: string,
  targetUserId: string,
): Promise<void> {
  const membership = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: {
        workspaceId,
        userId: targetUserId,
      },
    },
    select: { id: true },
  });

  if (!membership) {
    throw new BadRequestError('Target user is not a member of this workspace');
  }
}
