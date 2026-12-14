import { z } from 'zod';

export const idParamSchema = z.object({
  id: z.string().min(1, 'ID is required').max(64),
});

export const workspaceIdParamSchema = z.object({
  workspaceId: z.string().min(1, 'Workspace ID is required').max(64),
});

export const projectIdParamSchema = z.object({
  projectId: z.string().min(1, 'Project ID is required').max(64),
});

export const taskIdParamSchema = z.object({
  taskId: z.string().min(1, 'Task ID is required').max(64),
});
