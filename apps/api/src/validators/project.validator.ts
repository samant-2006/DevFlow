import { ProjectRole, ProjectStatus } from '@prisma/client';
import { z } from 'zod';

export const createProjectSchema = z.object({
  name: z.string().trim().min(2, 'Project name must be at least 2 characters').max(120),
  description: z.string().trim().max(2000).optional(),
  status: z.nativeEnum(ProjectStatus).optional(),
  startDate: z.coerce.date().nullable().optional(),
  targetDate: z.coerce.date().nullable().optional(),
});

export const updateProjectSchema = z.object({
  name: z.string().trim().min(2, 'Project name must be at least 2 characters').max(120).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  status: z.nativeEnum(ProjectStatus).optional(),
  startDate: z.coerce.date().nullable().optional(),
  targetDate: z.coerce.date().nullable().optional(),
});

export const listProjectsQuerySchema = z.object({
  status: z.nativeEnum(ProjectStatus).optional(),
  search: z.string().trim().max(100).optional(),
  includeArchived: z
    .enum(['true', 'false'])
    .transform((val) => val === 'true')
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const addProjectMemberSchema = z.object({
  userId: z.string().min(1).max(64),
  role: z.nativeEnum(ProjectRole).default(ProjectRole.CONTRIBUTOR),
});

export const projectMemberParamsSchema = z.object({
  projectId: z.string().min(1).max(64),
  memberId: z.string().min(1).max(64),
});
