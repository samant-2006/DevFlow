import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { registerAndGetAgent, resetDatabase } from './helpers.js';

describe('Workspaces, Invitations & RBAC (/api/v1/workspaces)', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('creates workspace as OWNER and blocks cross-workspace access from outsiders', async () => {
    const { agent: ownerAgent } = await registerAndGetAgent({
      name: 'Owner One',
      email: 'owner@devflow.test',
    });
    const { agent: outsiderAgent } = await registerAndGetAgent({
      name: 'Outsider User',
      email: 'outsider@devflow.test',
    });

    const wsRes = await ownerAgent.post('/api/v1/workspaces').send({
      name: 'Alpha Team',
      description: 'Core engineering',
    });
    expect(wsRes.status).toBe(201);
    const workspaceId = wsRes.body.data.workspace.id;
    expect(wsRes.body.data.workspace.role).toBe('OWNER');

    // Outsider cannot view workspace, members, projects, or analytics
    expect((await outsiderAgent.get(`/api/v1/workspaces/${workspaceId}`)).status).toBe(403);
    expect((await outsiderAgent.get(`/api/v1/workspaces/${workspaceId}/members`)).status).toBe(403);
    expect((await outsiderAgent.get(`/api/v1/workspaces/${workspaceId}/projects`)).status).toBe(
      403,
    );
    expect((await outsiderAgent.get(`/api/v1/workspaces/${workspaceId}/analytics`)).status).toBe(
      403,
    );
  });

  it('enforces invitation acceptance email match and role permissions (VIEWER / ADMIN / OWNER)', async () => {
    const { agent: ownerAgent } = await registerAndGetAgent({
      name: 'Owner User',
      email: 'owner@devflow.test',
    });
    const { agent: viewerAgent } = await registerAndGetAgent({
      name: 'Viewer User',
      email: 'viewer@devflow.test',
    });
    const { agent: adminAgent } = await registerAndGetAgent({
      name: 'Admin User',
      email: 'admin@devflow.test',
    });
    const { agent: memberAgent } = await registerAndGetAgent({
      name: 'Member User',
      email: 'member@devflow.test',
    });

    const wsRes = await ownerAgent.post('/api/v1/workspaces').send({ name: 'RBAC Lab' });
    const workspaceId = wsRes.body.data.workspace.id;

    // Invite viewer by token
    const inviteRes = await ownerAgent
      .post(`/api/v1/workspaces/${workspaceId}/invitations`)
      .send({ email: 'viewer@devflow.test', role: 'VIEWER' });
    expect(inviteRes.status).toBe(201);
    const token = inviteRes.body.data.invitation.token;

    // Wrong user cannot accept another user's invitation
    const wrongAccept = await memberAgent.post(`/api/v1/invitations/${token}/accept`);
    expect(wrongAccept.status).toBe(403);

    // Intended user accepts invitation
    const acceptRes = await viewerAgent.post(`/api/v1/invitations/${token}/accept`);
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.data.membership.role).toBe('VIEWER');

    // Viewer cannot create projects or modify workspace
    const viewerProj = await viewerAgent
      .post(`/api/v1/workspaces/${workspaceId}/projects`)
      .send({ name: 'Forbidden Project' });
    expect(viewerProj.status).toBe(403);

    const viewerPatchWs = await viewerAgent
      .patch(`/api/v1/workspaces/${workspaceId}`)
      .send({ name: 'Hijacked' });
    expect(viewerPatchWs.status).toBe(403);

    // Owner adds admin & member directly
    await ownerAgent
      .post(`/api/v1/workspaces/${workspaceId}/members`)
      .send({ email: 'admin@devflow.test', role: 'ADMIN' });
    const addMemberRes = await ownerAgent
      .post(`/api/v1/workspaces/${workspaceId}/members`)
      .send({ email: 'member@devflow.test', role: 'MEMBER' });
    const memberRecordId = addMemberRes.body.data.member.id;

    // Privilege escalation check: ADMIN cannot promote MEMBER to ADMIN
    const escalateRes = await adminAgent
      .patch(`/api/v1/workspaces/${workspaceId}/members/${memberRecordId}`)
      .send({ role: 'ADMIN' });
    expect(escalateRes.status).toBe(403);

    // OWNER can promote MEMBER to ADMIN
    const ownerPromoteRes = await ownerAgent
      .patch(`/api/v1/workspaces/${workspaceId}/members/${memberRecordId}`)
      .send({ role: 'ADMIN' });
    expect(ownerPromoteRes.status).toBe(200);
    expect(ownerPromoteRes.body.data.member.role).toBe('ADMIN');
  });
});
