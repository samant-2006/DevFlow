import { ActivityAction, ActivityResourceType } from '@prisma/client';
import { z } from 'zod';

export const activityIdParamSchema = z.object({
  workspaceId: z.string().min(1, 'Workspace ID is required').max(64),
  activityId: z.string().min(1, 'Activity ID is required').max(64),
});

export const listActivityQuerySchema = z.object({
  action: z.nativeEnum(ActivityAction).optional(),
  resourceType: z.nativeEnum(ActivityResourceType).optional(),
  actorId: z.string().min(1).max(64).optional(),
  search: z.string().trim().max(120).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});
