import { ActivityAction, ActivityResourceType, Prisma } from '@prisma/client';
import { NotFoundError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { requireWorkspaceMembership } from './authorization.service.js';

export interface ActivityChanges {
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  context?: Record<string, unknown>;
}

export async function recordActivity(
  tx: Prisma.TransactionClient,
  input: {
    workspaceId: string;
    actorId: string;
    action: ActivityAction;
    resourceType: ActivityResourceType;
    resourceId: string;
    resourceName?: string | null;
    summary: string;
    changes?: ActivityChanges;
  },
) {
  const actor = await tx.user.findUnique({
    where: { id: input.actorId },
    select: { name: true },
  });

  return tx.activityLog.create({
    data: {
      workspaceId: input.workspaceId,
      actorId: input.actorId,
      actorName: actor?.name ?? 'Unknown User',
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId,
      resourceName: input.resourceName ?? null,
      summary: input.summary,
      changes: input.changes ? (input.changes as Prisma.InputJsonValue) : Prisma.JsonNull,
    },
  });
}

export async function listWorkspaceActivity(
  workspaceId: string,
  userId: string,
  query: {
    action?: ActivityAction;
    resourceType?: ActivityResourceType;
    actorId?: string;
    search?: string;
    from?: Date;
    to?: Date;
    page: number;
    limit: number;
  },
) {
  await requireWorkspaceMembership(workspaceId, userId);

  const createdAtFilter: Prisma.DateTimeFilter = {};
  if (query.from) {
    createdAtFilter.gte = query.from;
  }
  if (query.to) {
    const endOfRange = new Date(query.to);
    if (
      endOfRange.getUTCHours() === 0 &&
      endOfRange.getUTCMinutes() === 0 &&
      endOfRange.getUTCSeconds() === 0 &&
      endOfRange.getUTCMilliseconds() === 0
    ) {
      endOfRange.setUTCHours(23, 59, 59, 999);
    }
    createdAtFilter.lte = endOfRange;
  }

  const where: Prisma.ActivityLogWhereInput = {
    workspaceId,
    ...(query.action ? { action: query.action } : {}),
    ...(query.resourceType ? { resourceType: query.resourceType } : {}),
    ...(query.actorId ? { actorId: query.actorId } : {}),
    ...(Object.keys(createdAtFilter).length > 0 ? { createdAt: createdAtFilter } : {}),
    ...(query.search
      ? {
          OR: [
            { summary: { contains: query.search, mode: 'insensitive' } },
            { resourceName: { contains: query.search, mode: 'insensitive' } },
            { actorName: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.activityLog.findMany({
      where,
      include: {
        actor: {
          select: { id: true, name: true, avatarUrl: true },
        },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
    prisma.activityLog.count({ where }),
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

export async function getWorkspaceActivityEvent(
  workspaceId: string,
  activityId: string,
  userId: string,
) {
  await requireWorkspaceMembership(workspaceId, userId);

  const event = await prisma.activityLog.findFirst({
    where: {
      id: activityId,
      workspaceId,
    },
    include: {
      actor: {
        select: { id: true, name: true, avatarUrl: true },
      },
    },
  });

  if (!event) {
    throw new NotFoundError('Activity event not found');
  }

  return event;
}
