import crypto from 'node:crypto';
import {
  ActivityAction,
  ActivityResourceType,
  InvitationStatus,
  WorkspaceRole,
} from '@prisma/client';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { recordActivity } from './activity.service.js';
import { requireWorkspaceMembership, WORKSPACE_ADMIN_ROLES } from './authorization.service.js';

function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${base || 'workspace'}-${suffix}`;
}

export async function listWorkspacesForUser(userId: string) {
  const memberships = await prisma.workspaceMember.findMany({
    where: { userId },
    include: {
      workspace: {
        include: {
          _count: {
            select: {
              members: true,
              projects: true,
            },
          },
        },
      },
    },
    orderBy: { workspace: { createdAt: 'desc' } },
  });

  return memberships.map((m) => ({
    id: m.workspace.id,
    name: m.workspace.name,
    slug: m.workspace.slug,
    description: m.workspace.description,
    ownerId: m.workspace.ownerId,
    role: m.role,
    memberCount: m.workspace._count.members,
    projectCount: m.workspace._count.projects,
    createdAt: m.workspace.createdAt,
    updatedAt: m.workspace.updatedAt,
  }));
}

export async function createWorkspace(
  userId: string,
  input: { name: string; description?: string },
) {
  const slug = slugify(input.name);

  const workspace = await prisma.$transaction(async (tx) => {
    const created = await tx.workspace.create({
      data: {
        name: input.name,
        slug,
        description: input.description,
        ownerId: userId,
        members: {
          create: {
            userId,
            role: WorkspaceRole.OWNER,
          },
        },
      },
      include: {
        _count: {
          select: {
            members: true,
            projects: true,
          },
        },
      },
    });

    await recordActivity(tx, {
      workspaceId: created.id,
      actorId: userId,
      action: ActivityAction.WORKSPACE_CREATED,
      resourceType: ActivityResourceType.WORKSPACE,
      resourceId: created.id,
      resourceName: created.name,
      summary: `Created workspace "${created.name}"`,
      changes: {
        after: {
          name: created.name,
          description: created.description,
        },
      },
    });

    return created;
  });

  return {
    id: workspace.id,
    name: workspace.name,
    slug: workspace.slug,
    description: workspace.description,
    ownerId: workspace.ownerId,
    role: WorkspaceRole.OWNER,
    memberCount: workspace._count.members,
    projectCount: workspace._count.projects,
    createdAt: workspace.createdAt,
    updatedAt: workspace.updatedAt,
  };
}

export async function getWorkspaceDetails(workspaceId: string, userId: string) {
  const { membership } = await requireWorkspaceMembership(workspaceId, userId);

  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    include: {
      owner: {
        select: { id: true, name: true, email: true, avatarUrl: true },
      },
      _count: {
        select: { members: true, projects: true },
      },
    },
  });

  if (!workspace) {
    throw new NotFoundError('Workspace not found');
  }

  return {
    ...workspace,
    currentUserRole: membership.role,
  };
}

export async function updateWorkspace(
  workspaceId: string,
  userId: string,
  input: { name?: string; description?: string | null },
) {
  const { membership } = await requireWorkspaceMembership(
    workspaceId,
    userId,
    WORKSPACE_ADMIN_ROLES,
  );

  const existing = await prisma.workspace.findUniqueOrThrow({
    where: { id: workspaceId },
    select: { id: true, name: true, description: true },
  });

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.workspace.update({
      where: { id: workspaceId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
      },
      include: {
        _count: {
          select: { members: true, projects: true },
        },
      },
    });

    const before: Record<string, unknown> = {};
    const after: Record<string, unknown> = {};
    if (input.name !== undefined && input.name !== existing.name) {
      before.name = existing.name;
      after.name = result.name;
    }
    if (input.description !== undefined && input.description !== existing.description) {
      before.description = existing.description;
      after.description = result.description;
    }

    if (Object.keys(after).length > 0) {
      await recordActivity(tx, {
        workspaceId,
        actorId: userId,
        action: ActivityAction.WORKSPACE_UPDATED,
        resourceType: ActivityResourceType.WORKSPACE,
        resourceId: workspaceId,
        resourceName: result.name,
        summary: `Updated workspace "${result.name}"`,
        changes: { before, after },
      });
    }

    return result;
  });

  return {
    ...updated,
    currentUserRole: membership.role,
  };
}

export async function deleteWorkspace(workspaceId: string, userId: string) {
  await requireWorkspaceMembership(workspaceId, userId, [WorkspaceRole.OWNER]);
  await prisma.workspace.delete({ where: { id: workspaceId } });
}

export async function listWorkspaceMembers(workspaceId: string, userId: string) {
  const { membership } = await requireWorkspaceMembership(workspaceId, userId);

  const [members, invitations] = await Promise.all([
    prisma.workspaceMember.findMany({
      where: { workspaceId },
      include: {
        user: {
          select: { id: true, name: true, email: true, avatarUrl: true },
        },
      },
      orderBy: [{ role: 'asc' }, { joinedAt: 'asc' }],
    }),
    WORKSPACE_ADMIN_ROLES.includes(membership.role)
      ? prisma.invitation.findMany({
          where: {
            workspaceId,
            status: InvitationStatus.PENDING,
          },
          include: {
            invitedBy: {
              select: { id: true, name: true, email: true },
            },
          },
          orderBy: { createdAt: 'desc' },
        })
      : Promise.resolve([]),
  ]);

  return { members, invitations };
}

export async function addWorkspaceMember(
  workspaceId: string,
  actorUserId: string,
  input: { email: string; role: 'ADMIN' | 'MEMBER' | 'VIEWER' },
) {
  const { membership: actorMembership } = await requireWorkspaceMembership(
    workspaceId,
    actorUserId,
    WORKSPACE_ADMIN_ROLES,
  );

  if (actorMembership.role === WorkspaceRole.ADMIN && input.role === WorkspaceRole.ADMIN) {
    throw new ForbiddenError('Only workspace owners can assign the ADMIN role');
  }

  const targetUser = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true, name: true, email: true, avatarUrl: true },
  });

  if (!targetUser) {
    throw new NotFoundError(
      'No registered user found with that email. Create an invitation instead.',
    );
  }

  const existing = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: { workspaceId, userId: targetUser.id },
    },
  });

  if (existing) {
    throw new ConflictError('User is already a member of this workspace');
  }

  return prisma.$transaction(async (tx) => {
    const member = await tx.workspaceMember.create({
      data: {
        workspaceId,
        userId: targetUser.id,
        role: input.role,
      },
      include: {
        user: {
          select: { id: true, name: true, email: true, avatarUrl: true },
        },
      },
    });

    await recordActivity(tx, {
      workspaceId,
      actorId: actorUserId,
      action: ActivityAction.MEMBER_ADDED,
      resourceType: ActivityResourceType.MEMBERSHIP,
      resourceId: member.id,
      resourceName: targetUser.name,
      summary: `Added ${targetUser.name} to the workspace as ${input.role}`,
      changes: {
        after: { memberName: targetUser.name, role: input.role },
      },
    });

    return member;
  });
}

export async function createWorkspaceInvitation(
  workspaceId: string,
  actorUserId: string,
  input: { email: string; role: 'ADMIN' | 'MEMBER' | 'VIEWER' },
) {
  const { membership: actorMembership } = await requireWorkspaceMembership(
    workspaceId,
    actorUserId,
    WORKSPACE_ADMIN_ROLES,
  );

  if (actorMembership.role === WorkspaceRole.ADMIN && input.role === WorkspaceRole.ADMIN) {
    throw new ForbiddenError('Only workspace owners can invite users as ADMIN');
  }

  const existingUser = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });

  if (existingUser) {
    const existingMember = await prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: { workspaceId, userId: existingUser.id },
      },
    });
    if (existingMember) {
      throw new ConflictError('User is already a member of this workspace');
    }
  }

  const existingPending = await prisma.invitation.findFirst({
    where: {
      workspaceId,
      email: input.email,
      status: InvitationStatus.PENDING,
      expiresAt: { gt: new Date() },
    },
  });

  if (existingPending) {
    throw new ConflictError('A pending invitation already exists for this email');
  }

  const token = crypto.randomBytes(24).toString('hex');
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  return prisma.$transaction(async (tx) => {
    const invitation = await tx.invitation.create({
      data: {
        workspaceId,
        email: input.email,
        role: input.role,
        token,
        invitedById: actorUserId,
        expiresAt,
      },
      include: {
        workspace: {
          select: { id: true, name: true, slug: true },
        },
        invitedBy: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    await recordActivity(tx, {
      workspaceId,
      actorId: actorUserId,
      action: ActivityAction.INVITATION_CREATED,
      resourceType: ActivityResourceType.INVITATION,
      resourceId: invitation.id,
      resourceName: `${input.role} invitation`,
      summary: `Sent a ${input.role} workspace invitation`,
      changes: {
        after: { role: input.role, status: InvitationStatus.PENDING },
      },
    });

    return invitation;
  });
}

export async function revokeWorkspaceInvitation(
  workspaceId: string,
  invitationId: string,
  actorUserId: string,
) {
  await requireWorkspaceMembership(workspaceId, actorUserId, WORKSPACE_ADMIN_ROLES);

  const invitation = await prisma.invitation.findFirst({
    where: { id: invitationId, workspaceId },
  });

  if (!invitation) {
    throw new NotFoundError('Invitation not found');
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.invitation.update({
      where: { id: invitationId },
      data: { status: InvitationStatus.REVOKED },
    });

    await recordActivity(tx, {
      workspaceId,
      actorId: actorUserId,
      action: ActivityAction.INVITATION_REVOKED,
      resourceType: ActivityResourceType.INVITATION,
      resourceId: invitationId,
      resourceName: `${invitation.role} invitation`,
      summary: `Revoked pending ${invitation.role} invitation`,
      changes: {
        before: { status: invitation.status },
        after: { status: InvitationStatus.REVOKED },
      },
    });

    return updated;
  });
}

export async function listPendingInvitationsForUser(email: string) {
  return prisma.invitation.findMany({
    where: {
      email: email.toLowerCase(),
      status: InvitationStatus.PENDING,
      expiresAt: { gt: new Date() },
    },
    include: {
      workspace: {
        select: { id: true, name: true, slug: true, description: true },
      },
      invitedBy: {
        select: { id: true, name: true, email: true },
      },
    },
    orderBy: { createdAt: 'desc' },
  });
}

export async function acceptWorkspaceInvitation(
  token: string,
  user: { id: string; email: string },
) {
  const invitation = await prisma.invitation.findUnique({
    where: { token },
    include: {
      workspace: {
        select: { id: true, name: true, slug: true },
      },
    },
  });

  if (!invitation) {
    throw new NotFoundError('Invitation not found');
  }

  if (invitation.status !== InvitationStatus.PENDING) {
    throw new BadRequestError(`Invitation is already ${invitation.status.toLowerCase()}`);
  }

  if (invitation.expiresAt < new Date()) {
    await prisma.invitation.update({
      where: { id: invitation.id },
      data: { status: InvitationStatus.EXPIRED },
    });
    throw new BadRequestError('Invitation has expired');
  }

  if (invitation.email.toLowerCase() !== user.email.toLowerCase()) {
    throw new ForbiddenError('This invitation was issued for a different email address');
  }

  return prisma.$transaction(async (tx) => {
    const existingMember = await tx.workspaceMember.findUnique({
      where: {
        workspaceId_userId: {
          workspaceId: invitation.workspaceId,
          userId: user.id,
        },
      },
    });

    const member =
      existingMember ??
      (await tx.workspaceMember.create({
        data: {
          workspaceId: invitation.workspaceId,
          userId: user.id,
          role: invitation.role,
        },
      }));

    await tx.invitation.update({
      where: { id: invitation.id },
      data: { status: InvitationStatus.ACCEPTED },
    });

    await recordActivity(tx, {
      workspaceId: invitation.workspaceId,
      actorId: user.id,
      action: ActivityAction.INVITATION_ACCEPTED,
      resourceType: ActivityResourceType.MEMBERSHIP,
      resourceId: member.id,
      resourceName: invitation.workspace.name,
      summary: `Accepted invitation to join "${invitation.workspace.name}" as ${invitation.role}`,
      changes: {
        before: { status: InvitationStatus.PENDING },
        after: { status: InvitationStatus.ACCEPTED, role: invitation.role },
      },
    });

    return {
      workspace: invitation.workspace,
      membership: member,
    };
  });
}

export async function updateWorkspaceMemberRole(
  workspaceId: string,
  memberId: string,
  actorUserId: string,
  newRole: 'ADMIN' | 'MEMBER' | 'VIEWER',
) {
  const { membership: actorMembership } = await requireWorkspaceMembership(
    workspaceId,
    actorUserId,
    WORKSPACE_ADMIN_ROLES,
  );

  const targetMembership = await prisma.workspaceMember.findFirst({
    where: { id: memberId, workspaceId },
    include: { user: { select: { name: true } } },
  });

  if (!targetMembership) {
    throw new NotFoundError('Workspace member not found');
  }

  if (targetMembership.role === WorkspaceRole.OWNER) {
    throw new ForbiddenError('Cannot change the role of the workspace owner');
  }

  if (actorMembership.role === WorkspaceRole.ADMIN) {
    if (targetMembership.role === WorkspaceRole.ADMIN || newRole === WorkspaceRole.ADMIN) {
      throw new ForbiddenError('Only workspace owners can promote or modify ADMIN members');
    }
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.workspaceMember.update({
      where: { id: memberId },
      data: { role: newRole },
      include: {
        user: {
          select: { id: true, name: true, email: true, avatarUrl: true },
        },
      },
    });

    if (targetMembership.role !== newRole) {
      await recordActivity(tx, {
        workspaceId,
        actorId: actorUserId,
        action: ActivityAction.MEMBER_ROLE_UPDATED,
        resourceType: ActivityResourceType.MEMBERSHIP,
        resourceId: memberId,
        resourceName: targetMembership.user.name,
        summary: `Changed ${targetMembership.user.name}'s role from ${targetMembership.role} to ${newRole}`,
        changes: {
          before: { role: targetMembership.role },
          after: { role: newRole },
        },
      });
    }

    return updated;
  });
}

export async function removeWorkspaceMember(
  workspaceId: string,
  memberId: string,
  actorUserId: string,
) {
  const { membership: actorMembership } = await requireWorkspaceMembership(
    workspaceId,
    actorUserId,
  );

  const targetMembership = await prisma.workspaceMember.findFirst({
    where: { id: memberId, workspaceId },
    include: { user: { select: { name: true } } },
  });

  if (!targetMembership) {
    throw new NotFoundError('Workspace member not found');
  }

  if (targetMembership.role === WorkspaceRole.OWNER) {
    throw new ForbiddenError('Workspace owner cannot be removed');
  }

  const isSelfRemoval = targetMembership.userId === actorUserId;

  if (!isSelfRemoval) {
    if (!WORKSPACE_ADMIN_ROLES.includes(actorMembership.role)) {
      throw new ForbiddenError('Only workspace owners or admins can remove members');
    }
    if (
      actorMembership.role === WorkspaceRole.ADMIN &&
      targetMembership.role === WorkspaceRole.ADMIN
    ) {
      throw new ForbiddenError('Only workspace owners can remove admin members');
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.workspaceMember.delete({ where: { id: memberId } });

    await recordActivity(tx, {
      workspaceId,
      actorId: actorUserId,
      action: ActivityAction.MEMBER_REMOVED,
      resourceType: ActivityResourceType.MEMBERSHIP,
      resourceId: memberId,
      resourceName: targetMembership.user.name,
      summary: isSelfRemoval
        ? `${targetMembership.user.name} left the workspace`
        : `Removed ${targetMembership.user.name} (${targetMembership.role}) from the workspace`,
      changes: {
        before: { memberName: targetMembership.user.name, role: targetMembership.role },
      },
    });
  });
}
