import { TaskPriority, TaskStatus } from '@prisma/client';
import { z } from 'zod';

export const createTaskSchema = z.object({
  title: z.string().trim().min(2, 'Task title must be at least 2 characters').max(180),
  description: z.string().trim().max(4000).optional(),
  status: z.nativeEnum(TaskStatus).default(TaskStatus.TODO),
  priority: z.nativeEnum(TaskPriority).default(TaskPriority.MEDIUM),
  dueDate: z.coerce.date().nullable().optional(),
  assigneeId: z.string().min(1).max(64).nullable().optional(),
  position: z.coerce.number().int().min(0).optional(),
});

export const updateTaskSchema = z.object({
  title: z.string().trim().min(2, 'Task title must be at least 2 characters').max(180).optional(),
  description: z.string().trim().max(4000).nullable().optional(),
  status: z.nativeEnum(TaskStatus).optional(),
  priority: z.nativeEnum(TaskPriority).optional(),
  dueDate: z.coerce.date().nullable().optional(),
  assigneeId: z.string().min(1).max(64).nullable().optional(),
  position: z.coerce.number().int().min(0).optional(),
});

export const listTasksQuerySchema = z.object({
  status: z.nativeEnum(TaskStatus).optional(),
  priority: z.nativeEnum(TaskPriority).optional(),
  assigneeId: z.string().min(1).max(64).optional(),
  search: z.string().trim().max(120).optional(),
  dueBefore: z.coerce.date().optional(),
  dueAfter: z.coerce.date().optional(),
  overdue: z
    .enum(['true', 'false'])
    .transform((val) => val === 'true')
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});
