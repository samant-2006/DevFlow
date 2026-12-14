import {
  ActivityAction,
  ActivityResourceType,
  Prisma,
  TaskPriority,
  TaskStatus,
  WorkspaceRole,
} from '@prisma/client';
import { ForbiddenError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { recordActivity } from './activity.service.js';
import {
  assertUserInWorkspace,
  requireProjectAccess,
  requireTaskAccess,
  WORKSPACE_ADMIN_ROLES,
  WORKSPACE_WRITE_ROLES,
} from './authorization.service.js';

const TASK_INCLUDE = {
  assignee: {
    select: { id: true, name: true, email: true, avatarUrl: true },
  },
  createdBy: {
    select: { id: true, name: true, email: true, avatarUrl: true },
  },
  project: {
    select: { id: true, name: true, workspaceId: true, status: true },
  },
} as const;

export async function listProjectTasks(
  projectId: string,
  userId: string,
  query: {
    status?: TaskStatus;
    priority?: TaskPriority;
    assigneeId?: string;
    search?: string;
    dueBefore?: Date;
    dueAfter?: Date;
    overdue?: boolean;
    page: number;
    limit: number;
  },
) {
  await requireProjectAccess(projectId, userId);

  const dueDateFilter: Prisma.DateTimeNullableFilter = {};
  if (query.dueBefore) {
    dueDateFilter.lte = query.dueBefore;
  }
  if (query.dueAfter) {
    dueDateFilter.gte = query.dueAfter;
  }
  if (query.overdue) {
    dueDateFilter.lt = new Date();
  }

  const where: Prisma.TaskWhereInput = {
    projectId,
    ...(query.status ? { status: query.status } : {}),
    ...(query.priority ? { priority: query.priority } : {}),
    ...(query.assigneeId ? { assigneeId: query.assigneeId } : {}),
    ...(query.overdue && !query.status ? { status: { not: TaskStatus.DONE } } : {}),
    ...(Object.keys(dueDateFilter).length > 0 ? { dueDate: dueDateFilter } : {}),
    ...(query.search
      ? {
          OR: [
            { title: { contains: query.search, mode: 'insensitive' } },
            { description: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.task.findMany({
      where,
      include: TASK_INCLUDE,
      orderBy: [{ status: 'asc' }, { position: 'asc' }, { createdAt: 'desc' }],
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
    prisma.task.count({ where }),
  ]);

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

export async function createTask(
  projectId: string,
  userId: string,
  input: {
    title: string;
    description?: string;
    status: TaskStatus;
    priority: TaskPriority;
    dueDate?: Date | null;
    assigneeId?: string | null;
    position?: number;
  },
) {
  const { project } = await requireProjectAccess(projectId, userId, WORKSPACE_WRITE_ROLES);

  if (input.assigneeId) {
    await assertUserInWorkspace(project.workspaceId, input.assigneeId);
  }

  let position = input.position;
  if (position === undefined) {
    const maxPos = await prisma.task.aggregate({
      where: { projectId, status: input.status },
      _max: { position: true },
    });
    position = (maxPos._max.position ?? -1) + 1;
  }

  return prisma.$transaction(async (tx) => {
    const task = await tx.task.create({
      data: {
        projectId,
        title: input.title,
        description: input.description,
        status: input.status,
        priority: input.priority,
        position,
        dueDate: input.dueDate ?? null,
        assigneeId: input.assigneeId ?? null,
        createdById: userId,
      },
      include: TASK_INCLUDE,
    });

    await recordActivity(tx, {
      workspaceId: project.workspaceId,
      actorId: userId,
      action: ActivityAction.TASK_CREATED,
      resourceType: ActivityResourceType.TASK,
      resourceId: task.id,
      resourceName: task.title,
      summary: `Created task "${task.title}" in ${project.name}`,
      changes: {
        after: {
          title: task.title,
          status: task.status,
          priority: task.priority,
          assigneeName: task.assignee?.name ?? null,
          dueDate: task.dueDate?.toISOString() ?? null,
        },
        context: {
          projectId: project.id,
          projectName: project.name,
        },
      },
    });

    return task;
  });
}

export async function getTaskDetails(taskId: string, userId: string) {
  await requireTaskAccess(taskId, userId);

  return prisma.task.findUniqueOrThrow({
    where: { id: taskId },
    include: TASK_INCLUDE,
  });
}

export async function updateTask(
  taskId: string,
  userId: string,
  input: {
    title?: string;
    description?: string | null;
    status?: TaskStatus;
    priority?: TaskPriority;
    dueDate?: Date | null;
    assigneeId?: string | null;
    position?: number;
  },
) {
  const { task } = await requireTaskAccess(taskId, userId, WORKSPACE_WRITE_ROLES);

  if (input.assigneeId) {
    await assertUserInWorkspace(task.project.workspaceId, input.assigneeId);
  }

  const previousAssignee = task.assigneeId
    ? await prisma.user.findUnique({
        where: { id: task.assigneeId },
        select: { name: true },
      })
    : null;

  let nextPosition = input.position;
  if (input.status && input.status !== task.status && nextPosition === undefined) {
    const maxPos = await prisma.task.aggregate({
      where: { projectId: task.projectId, status: input.status },
      _max: { position: true },
    });
    nextPosition = (maxPos._max.position ?? -1) + 1;
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.task.update({
      where: { id: taskId },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.priority !== undefined ? { priority: input.priority } : {}),
        ...(input.dueDate !== undefined ? { dueDate: input.dueDate } : {}),
        ...(input.assigneeId !== undefined ? { assigneeId: input.assigneeId } : {}),
        ...(nextPosition !== undefined ? { position: nextPosition } : {}),
      },
      include: TASK_INCLUDE,
    });

    const before: Record<string, unknown> = {};
    const after: Record<string, unknown> = {};

    if (input.title !== undefined && input.title !== task.title) {
      before.title = task.title;
      after.title = updated.title;
    }
    if (input.description !== undefined && input.description !== task.description) {
      before.description = task.description;
      after.description = updated.description;
    }
    if (input.status !== undefined && input.status !== task.status) {
      before.status = task.status;
      after.status = updated.status;
    }
    if (input.priority !== undefined && input.priority !== task.priority) {
      before.priority = task.priority;
      after.priority = updated.priority;
    }
    if (input.assigneeId !== undefined && input.assigneeId !== task.assigneeId) {
      before.assignee = previousAssignee?.name ?? null;
      after.assignee = updated.assignee?.name ?? null;
    }
    if (
      input.dueDate !== undefined &&
      (input.dueDate?.toISOString() ?? null) !== (task.dueDate?.toISOString() ?? null)
    ) {
      before.dueDate = task.dueDate?.toISOString() ?? null;
      after.dueDate = updated.dueDate?.toISOString() ?? null;
    }

    const changedKeys = Object.keys(after);
    if (changedKeys.length > 0) {
      let action: ActivityAction = ActivityAction.TASK_UPDATED;
      let summary = `Updated task "${updated.title}"`;

      if (changedKeys.length === 1 && changedKeys[0] === 'status') {
        action = ActivityAction.TASK_STATUS_CHANGED;
        summary = `Moved task "${updated.title}" from ${task.status} to ${updated.status}`;
      } else if (changedKeys.length === 1 && changedKeys[0] === 'assignee') {
        action = ActivityAction.TASK_ASSIGNED;
        summary = updated.assignee
          ? `Assigned task "${updated.title}" to ${updated.assignee.name}`
          : `Unassigned task "${updated.title}"`;
      } else if (changedKeys.length === 1 && changedKeys[0] === 'priority') {
        action = ActivityAction.TASK_PRIORITY_CHANGED;
        summary = `Changed priority of "${updated.title}" from ${task.priority} to ${updated.priority}`;
      }

      await recordActivity(tx, {
        workspaceId: task.project.workspaceId,
        actorId: userId,
        action,
        resourceType: ActivityResourceType.TASK,
        resourceId: taskId,
        resourceName: updated.title,
        summary,
        changes: {
          before,
          after,
          context: {
            projectId: task.project.id,
            projectName: task.project.name,
          },
        },
      });
    }

    return updated;
  });
}

export async function deleteTask(taskId: string, userId: string) {
  const { task, membership } = await requireTaskAccess(taskId, userId, WORKSPACE_WRITE_ROLES);

  if (
    !WORKSPACE_ADMIN_ROLES.includes(membership.role) &&
    membership.role === WorkspaceRole.MEMBER &&
    task.createdById !== userId
  ) {
    throw new ForbiddenError('Members can only delete tasks they created');
  }

  await prisma.$transaction(async (tx) => {
    await tx.task.delete({ where: { id: taskId } });

    await recordActivity(tx, {
      workspaceId: task.project.workspaceId,
      actorId: userId,
      action: ActivityAction.TASK_DELETED,
      resourceType: ActivityResourceType.TASK,
      resourceId: taskId,
      resourceName: task.title,
      summary: `Deleted task "${task.title}" from ${task.project.name}`,
      changes: {
        before: {
          title: task.title,
          status: task.status,
          priority: task.priority,
        },
        context: {
          projectId: task.project.id,
          projectName: task.project.name,
        },
      },
    });
  });
}
