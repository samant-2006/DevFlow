import { WorkspaceRole } from '@prisma/client';
import { z } from 'zod';

export const createWorkspaceSchema = z.object({
  name: z.string().trim().min(2, 'Workspace name must be at least 2 characters').max(80),
  description: z.string().trim().max(400).optional(),
});

export const updateWorkspaceSchema = z.object({
  name: z.string().trim().min(2, 'Workspace name must be at least 2 characters').max(80).optional(),
  description: z.string().trim().max(400).nullable().optional(),
});

export const addWorkspaceMemberSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  role: z
    .enum([WorkspaceRole.ADMIN, WorkspaceRole.MEMBER, WorkspaceRole.VIEWER])
    .default(WorkspaceRole.MEMBER),
});

export const updateWorkspaceMemberRoleSchema = z.object({
  role: z.enum([WorkspaceRole.ADMIN, WorkspaceRole.MEMBER, WorkspaceRole.VIEWER]),
});

export const memberParamsSchema = z.object({
  workspaceId: z.string().min(1).max(64),
  memberId: z.string().min(1).max(64),
});

export const invitationParamsSchema = z.object({
  workspaceId: z.string().min(1).max(64),
  invitationId: z.string().min(1).max(64),
});

export const invitationTokenParamsSchema = z.object({
  token: z.string().min(1).max(128),
});
