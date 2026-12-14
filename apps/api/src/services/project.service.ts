import {
  ActivityAction,
  ActivityResourceType,
  Prisma,
  ProjectRole,
  ProjectStatus,
  TaskStatus,
  WorkspaceRole,
} from '@prisma/client';
import { BadRequestError, ForbiddenError, NotFoundError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { recordActivity } from './activity.service.js';
import {
  assertUserInWorkspace,
  requireProjectAccess,
  requireWorkspaceMembership,
  WORKSPACE_ADMIN_ROLES,
  WORKSPACE_WRITE_ROLES,
} from './authorization.service.js';

export async function listWorkspaceProjects(
  workspaceId: string,
  userId: string,
  query: {
    status?: ProjectStatus;
    search?: string;
    includeArchived?: boolean;
    page: number;
    limit: number;
  },
) {
  await requireWorkspaceMembership(workspaceId, userId);

  const where: Prisma.ProjectWhereInput = {
    workspaceId,
    ...(query.status
      ? { status: query.status }
      : query.includeArchived
        ? {}
        : { status: { not: ProjectStatus.ARCHIVED } }),
    ...(query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' } },
            { description: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [projects, total] = await Promise.all([
    prisma.project.findMany({
      where,
      include: {
        createdBy: {
          select: { id: true, name: true, email: true },
        },
        _count: {
          select: { tasks: true, members: true },
        },
        tasks: {
          select: { status: true },
        },
      },
      orderBy: { updatedAt: 'desc' },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
    prisma.project.count({ where }),
  ]);

  const items = projects.map(({ tasks, _count, ...project }) => {
    const totalTasks = _count.tasks;
    const completedTasks = tasks.filter((t) => t.status === TaskStatus.DONE).length;
    const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    return {
      ...project,
      memberCount: _count.members,
      taskSummary: {
        total: totalTasks,
        completed: completedTasks,
        completionRate,
      },
    };
  });

  return {
    items,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit) || 1,
    },
  };
}

export async function createProject(
  workspaceId: string,
  userId: string,
  input: {
    name: string;
    description?: string;
    status?: ProjectStatus;
    startDate?: Date | null;
    targetDate?: Date | null;
  },
) {
  await requireWorkspaceMembership(workspaceId, userId, WORKSPACE_WRITE_ROLES);

  if (input.startDate && input.targetDate && input.targetDate < input.startDate) {
    throw new BadRequestError('Target date cannot be earlier than start date');
  }

  return prisma.$transaction(async (tx) => {
    const project = await tx.project.create({
      data: {
        workspaceId,
        name: input.name,
        description: input.description,
        status: input.status ?? ProjectStatus.ACTIVE,
        startDate: input.startDate ?? null,
        targetDate: input.targetDate ?? null,
        createdById: userId,
        members: {
          create: {
            userId,
            role: ProjectRole.LEAD,
          },
        },
      },
      include: {
        createdBy: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    await recordActivity(tx, {
      workspaceId,
      actorId: userId,
      action: ActivityAction.PROJECT_CREATED,
      resourceType: ActivityResourceType.PROJECT,
      resourceId: project.id,
      resourceName: project.name,
      summary: `Created project "${project.name}"`,
      changes: {
        after: {
          name: project.name,
          status: project.status,
          targetDate: project.targetDate?.toISOString() ?? null,
        },
      },
    });

    return project;
  });
}

export async function getProjectDetails(projectId: string, userId: string) {
  const { project, membership } = await requireProjectAccess(projectId, userId);

  const [members, taskCounts] = await Promise.all([
    prisma.projectMember.findMany({
      where: { projectId },
      include: {
        user: {
          select: { id: true, name: true, email: true, avatarUrl: true },
        },
      },
      orderBy: { addedAt: 'asc' },
    }),
    prisma.task.groupBy({
      by: ['status'],
      where: { projectId },
      _count: { _all: true },
    }),
  ]);

  const statusCounts = {
    TODO: 0,
    IN_PROGRESS: 0,
    IN_REVIEW: 0,
    DONE: 0,
  };
  let totalTasks = 0;

  for (const row of taskCounts) {
    statusCounts[row.status] = row._count._all;
    totalTasks += row._count._all;
  }

  const completedTasks = statusCounts.DONE;
  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  return {
    ...project,
    currentUserRole: membership.role,
    members,
    taskSummary: {
      total: totalTasks,
      completed: completedTasks,
      completionRate,
      byStatus: statusCounts,
    },
  };
}

export async function updateProject(
  projectId: string,
  userId: string,
  input: {
    name?: string;
    description?: string | null;
    status?: ProjectStatus;
    startDate?: Date | null;
    targetDate?: Date | null;
  },
) {
  const { project, membership } = await requireProjectAccess(
    projectId,
    userId,
    WORKSPACE_WRITE_ROLES,
  );

  if (membership.role === WorkspaceRole.MEMBER && project.createdById !== userId) {
    const projectMember = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId } },
    });
    if (!projectMember || projectMember.role !== ProjectRole.LEAD) {
      throw new ForbiddenError('Only workspace admins or project leads can update this project');
    }
  }

  const effectiveStart = input.startDate !== undefined ? input.startDate : project.startDate;
  const effectiveTarget = input.targetDate !== undefined ? input.targetDate : project.targetDate;
  if (effectiveStart && effectiveTarget && effectiveTarget < effectiveStart) {
    throw new BadRequestError('Target date cannot be earlier than start date');
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.project.update({
      where: { id: projectId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.startDate !== undefined ? { startDate: input.startDate } : {}),
        ...(input.targetDate !== undefined ? { targetDate: input.targetDate } : {}),
      },
      include: {
        createdBy: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    const before: Record<string, unknown> = {};
    const after: Record<string, unknown> = {};

    if (input.name !== undefined && input.name !== project.name) {
      before.name = project.name;
      after.name = updated.name;
    }
    if (input.description !== undefined && input.description !== project.description) {
      before.description = project.description;
      after.description = updated.description;
    }
    if (input.status !== undefined && input.status !== project.status) {
      before.status = project.status;
      after.status = updated.status;
    }
    if (
      input.startDate !== undefined &&
      (input.startDate?.toISOString() ?? null) !== (project.startDate?.toISOString() ?? null)
    ) {
      before.startDate = project.startDate?.toISOString() ?? null;
      after.startDate = updated.startDate?.toISOString() ?? null;
    }
    if (
      input.targetDate !== undefined &&
      (input.targetDate?.toISOString() ?? null) !== (project.targetDate?.toISOString() ?? null)
    ) {
      before.targetDate = project.targetDate?.toISOString() ?? null;
      after.targetDate = updated.targetDate?.toISOString() ?? null;
    }

    if (Object.keys(after).length > 0) {
      const archivedToggle =
        before.status !== undefined &&
        (updated.status === ProjectStatus.ARCHIVED || project.status === ProjectStatus.ARCHIVED);

      await recordActivity(tx, {
        workspaceId: project.workspaceId,
        actorId: userId,
        action: archivedToggle ? ActivityAction.PROJECT_ARCHIVED : ActivityAction.PROJECT_UPDATED,
        resourceType: ActivityResourceType.PROJECT,
        resourceId: projectId,
        resourceName: updated.name,
        summary: archivedToggle
          ? `${updated.status === ProjectStatus.ARCHIVED ? 'Archived' : 'Restored'} project "${updated.name}"`
          : `Updated project "${updated.name}"`,
        changes: { before, after },
      });
    }

    return updated;
  });
}

export async function deleteProject(projectId: string, userId: string) {
  const { project } = await requireProjectAccess(projectId, userId, WORKSPACE_ADMIN_ROLES);

  await prisma.$transaction(async (tx) => {
    await tx.project.delete({ where: { id: projectId } });

    await recordActivity(tx, {
      workspaceId: project.workspaceId,
      actorId: userId,
      action: ActivityAction.PROJECT_DELETED,
      resourceType: ActivityResourceType.PROJECT,
      resourceId: projectId,
      resourceName: project.name,
      summary: `Deleted project "${project.name}"`,
      changes: {
        before: {
          name: project.name,
          status: project.status,
        },
      },
    });
  });
}

export async function addProjectMember(
  projectId: string,
  actorUserId: string,
  input: { userId: string; role: ProjectRole },
) {
  const { project } = await requireProjectAccess(projectId, actorUserId, WORKSPACE_ADMIN_ROLES);
  await assertUserInWorkspace(project.workspaceId, input.userId);

  return prisma.projectMember.upsert({
    where: {
      projectId_userId: { projectId, userId: input.userId },
    },
    update: { role: input.role },
    create: {
      projectId,
      userId: input.userId,
      role: input.role,
    },
    include: {
      user: {
        select: { id: true, name: true, email: true, avatarUrl: true },
      },
    },
  });
}

export async function removeProjectMember(
  projectId: string,
  memberId: string,
  actorUserId: string,
) {
  await requireProjectAccess(projectId, actorUserId, WORKSPACE_ADMIN_ROLES);

  const member = await prisma.projectMember.findFirst({
    where: { id: memberId, projectId },
  });

  if (!member) {
    throw new NotFoundError('Project member not found');
  }

  await prisma.projectMember.delete({ where: { id: memberId } });
}
