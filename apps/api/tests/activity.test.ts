import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { prisma } from '../src/lib/prisma.js';
import { app, registerAndGetAgent, resetDatabase } from './helpers.js';

describe('Activity Audit Trail API (/api/v1/workspaces/:workspaceId/activity)', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('records transactional audit events with before/after diffs and preserves history after deletions', async () => {
    const { agent: ownerAgent, user: owner } = await registerAndGetAgent({
      name: 'Owner Audit',
      email: 'owner.audit@devflow.test',
    });
    const { agent: memberAgent, user: member } = await registerAndGetAgent({
      name: 'Member Audit',
      email: 'member.audit@devflow.test',
    });

    const wsRes = await ownerAgent.post('/api/v1/workspaces').send({ name: 'Audit Workspace' });
    expect(wsRes.status).toBe(201);
    const workspaceId = wsRes.body.data.workspace.id;

    // Add member -> MEMBER_ADDED
    const addRes = await ownerAgent
      .post(`/api/v1/workspaces/${workspaceId}/members`)
      .send({ email: 'member.audit@devflow.test', role: 'MEMBER' });
    expect(addRes.status).toBe(201);
    const memberRecordId = addRes.body.data.member.id;

    // Update role -> MEMBER_ROLE_UPDATED
    const roleRes = await ownerAgent
      .patch(`/api/v1/workspaces/${workspaceId}/members/${memberRecordId}`)
      .send({ role: 'ADMIN' });
    expect(roleRes.status).toBe(200);

    // Create project -> PROJECT_CREATED
    const projRes = await memberAgent
      .post(`/api/v1/workspaces/${workspaceId}/projects`)
      .send({ name: 'Audit Service' });
    expect(projRes.status).toBe(201);
    const projectId = projRes.body.data.project.id;

    // Create task -> TASK_CREATED
    const taskRes = await memberAgent.post(`/api/v1/projects/${projectId}/tasks`).send({
      title: 'Verify Audit Diffs',
      status: 'TODO',
      priority: 'LOW',
    });
    expect(taskRes.status).toBe(201);
    const taskId = taskRes.body.data.task.id;

    // Status change -> TASK_STATUS_CHANGED
    const statusRes = await memberAgent
      .patch(`/api/v1/tasks/${taskId}`)
      .send({ status: 'IN_PROGRESS' });
    expect(statusRes.status).toBe(200);

    // Assignee change -> TASK_ASSIGNED
    const assignRes = await memberAgent
      .patch(`/api/v1/tasks/${taskId}`)
      .send({ assigneeId: owner.id });
    expect(assignRes.status).toBe(200);

    // Priority change -> TASK_PRIORITY_CHANGED
    const prioRes = await memberAgent.patch(`/api/v1/tasks/${taskId}`).send({ priority: 'URGENT' });
    expect(prioRes.status).toBe(200);

    // Delete task & delete project -> history must remain intact
    expect((await memberAgent.delete(`/api/v1/tasks/${taskId}`)).status).toBe(200);
    expect((await ownerAgent.delete(`/api/v1/projects/${projectId}`)).status).toBe(200);

    // Verify all events are recorded and readable despite deleted task & project
    const listRes = await ownerAgent.get(`/api/v1/workspaces/${workspaceId}/activity?limit=50`);
    expect(listRes.status).toBe(200);
    const items = listRes.body.data.items;
    expect(items.length).toBe(10);

    const actions = items.map((e: { action: string }) => e.action);
    expect(actions).toContain('WORKSPACE_CREATED');
    expect(actions).toContain('MEMBER_ADDED');
    expect(actions).toContain('MEMBER_ROLE_UPDATED');
    expect(actions).toContain('PROJECT_CREATED');
    expect(actions).toContain('TASK_CREATED');
    expect(actions).toContain('TASK_STATUS_CHANGED');
    expect(actions).toContain('TASK_ASSIGNED');
    expect(actions).toContain('TASK_PRIORITY_CHANGED');
    expect(actions).toContain('TASK_DELETED');
    expect(actions).toContain('PROJECT_DELETED');

    const statusEvent = items.find((e: { action: string }) => e.action === 'TASK_STATUS_CHANGED');
    expect(statusEvent.actorId).toBe(member.id);
    expect(statusEvent.actorName).toBe('Member Audit');
    expect(statusEvent.changes.before).toEqual({ status: 'TODO' });
    expect(statusEvent.changes.after).toEqual({ status: 'IN_PROGRESS' });

    const roleEvent = items.find((e: { action: string }) => e.action === 'MEMBER_ROLE_UPDATED');
    expect(roleEvent.changes.before).toEqual({ role: 'MEMBER' });
    expect(roleEvent.changes.after).toEqual({ role: 'ADMIN' });

    // Single event detail lookup
    const detailRes = await ownerAgent.get(
      `/api/v1/workspaces/${workspaceId}/activity/${statusEvent.id}`,
    );
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.event.id).toBe(statusEvent.id);
  });

  it('does not record audit events on failed or unauthorized operations and blocks cross-workspace IDOR', async () => {
    const { agent: ownerAgent } = await registerAndGetAgent({
      name: 'Owner One',
      email: 'owner1@devflow.test',
    });
    const { agent: viewerAgent } = await registerAndGetAgent({
      name: 'Viewer One',
      email: 'viewer1@devflow.test',
    });
    const { agent: outsiderAgent, user: outsider } = await registerAndGetAgent({
      name: 'Outsider Two',
      email: 'outsider2@devflow.test',
    });

    const ws1 = (await ownerAgent.post('/api/v1/workspaces').send({ name: 'WS One' })).body.data
      .workspace;
    const ws2 = (await outsiderAgent.post('/api/v1/workspaces').send({ name: 'WS Two' })).body.data
      .workspace;

    await ownerAgent
      .post(`/api/v1/workspaces/${ws1.id}/members`)
      .send({ email: 'viewer1@devflow.test', role: 'VIEWER' });

    const projRes = await ownerAgent
      .post(`/api/v1/workspaces/${ws1.id}/projects`)
      .send({ name: 'Secure Project' });
    const projectId = projRes.body.data.project.id;

    // Failed operations:
    // 1. VIEWER cannot create task (403)
    expect(
      (
        await viewerAgent
          .post(`/api/v1/projects/${projectId}/tasks`)
          .send({ title: 'Unauthorized Task' })
      ).status,
    ).toBe(403);

    // 2. Invalid cross-workspace task assignment (400)
    expect(
      (
        await ownerAgent
          .post(`/api/v1/projects/${projectId}/tasks`)
          .send({ title: 'Bad Assignment', assigneeId: outsider.id })
      ).status,
    ).toBe(400);

    // 3. Unauthenticated request blocked (401)
    expect((await request(app).get(`/api/v1/workspaces/${ws1.id}/activity`)).status).toBe(401);

    // 4. Outsider cannot access WS1 audit logs (403)
    expect((await outsiderAgent.get(`/api/v1/workspaces/${ws1.id}/activity`)).status).toBe(403);

    // 5. No client POST endpoint exists to forge arbitrary audit events
    expect(
      (
        await ownerAgent
          .post(`/api/v1/workspaces/${ws1.id}/activity`)
          .send({ summary: 'Forged event' })
      ).status,
    ).toBe(404);

    // Verify WS1 only has WORKSPACE_CREATED, MEMBER_ADDED, PROJECT_CREATED (3 events, zero failed events)
    const ws1Activity = await ownerAgent.get(`/api/v1/workspaces/${ws1.id}/activity`);
    expect(ws1Activity.status).toBe(200);
    expect(ws1Activity.body.data.items).toHaveLength(3);

    // Cross-workspace event ID manipulation: outsider tries reading WS1 event ID under WS2 -> 404
    const ws1EventId = ws1Activity.body.data.items[0].id;
    const idorRes = await outsiderAgent.get(`/api/v1/workspaces/${ws2.id}/activity/${ws1EventId}`);
    expect(idorRes.status).toBe(404);
  });

  it('supports filtering by action, resourceType, actorId, date range, and pagination', async () => {
    const { agent: ownerAgent, user: owner } = await registerAndGetAgent({
      name: 'Filter Owner',
      email: 'filter.owner@devflow.test',
    });

    const wsId = (await ownerAgent.post('/api/v1/workspaces').send({ name: 'Filter WS' })).body.data
      .workspace.id;
    const projId = (
      await ownerAgent.post(`/api/v1/workspaces/${wsId}/projects`).send({ name: 'Alpha' })
    ).body.data.project.id;

    await ownerAgent.post(`/api/v1/projects/${projId}/tasks`).send({ title: 'Task A' });
    await ownerAgent.post(`/api/v1/projects/${projId}/tasks`).send({ title: 'Task B' });

    // Filter by resourceType=TASK -> 2 events
    const taskEvents = await ownerAgent.get(
      `/api/v1/workspaces/${wsId}/activity?resourceType=TASK`,
    );
    expect(taskEvents.status).toBe(200);
    expect(taskEvents.body.data.items).toHaveLength(2);

    // Filter by action=PROJECT_CREATED & actorId
    const projEvents = await ownerAgent.get(
      `/api/v1/workspaces/${wsId}/activity?action=PROJECT_CREATED&actorId=${owner.id}`,
    );
    expect(projEvents.status).toBe(200);
    expect(projEvents.body.data.items).toHaveLength(1);

    // Date range filter (future 'from' returns 0)
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const futureEvents = await ownerAgent.get(
      `/api/v1/workspaces/${wsId}/activity?from=${encodeURIComponent(tomorrow)}`,
    );
    expect(futureEvents.status).toBe(200);
    expect(futureEvents.body.data.items).toHaveLength(0);

    // Pagination: total 4 events, limit=2 -> page 1 (2 items), page 2 (2 items)
    const page1 = await ownerAgent.get(`/api/v1/workspaces/${wsId}/activity?limit=2&page=1`);
    const page2 = await ownerAgent.get(`/api/v1/workspaces/${wsId}/activity?limit=2&page=2`);
    expect(page1.body.data.items).toHaveLength(2);
    expect(page2.body.data.items).toHaveLength(2);
    expect(page1.body.data.pagination.total).toBe(4);
    expect(page1.body.data.pagination.totalPages).toBe(2);
    expect(page1.body.data.items[0].id).not.toBe(page2.body.data.items[0].id);
  });
});
