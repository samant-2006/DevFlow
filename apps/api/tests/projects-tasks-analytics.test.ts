import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { prisma } from '../src/lib/prisma.js';
import { registerAndGetAgent, resetDatabase } from './helpers.js';

describe('Projects, Tasks, Cross-Workspace Isolation & Analytics', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('completes vertical slice, prevents invalid cross-workspace assignment, and calculates live analytics', async () => {
    const { agent: ownerAgent, user: owner } = await registerAndGetAgent({
      name: 'Owner Lead',
      email: 'lead@devflow.test',
    });
    const { agent: memberAgent, user: member } = await registerAndGetAgent({
      name: 'Dev Member',
      email: 'dev@devflow.test',
    });
    const { user: outsider } = await registerAndGetAgent({
      name: 'External User',
      email: 'external@other.test',
    });

    const wsRes = await ownerAgent.post('/api/v1/workspaces').send({ name: 'Product Core' });
    const workspaceId = wsRes.body.data.workspace.id;

    await ownerAgent
      .post(`/api/v1/workspaces/${workspaceId}/members`)
      .send({ email: 'dev@devflow.test', role: 'MEMBER' });

    const projRes = await ownerAgent.post(`/api/v1/workspaces/${workspaceId}/projects`).send({
      name: 'Checkout Service',
      description: 'Payment reliability sprint',
      status: 'ACTIVE',
    });
    expect(projRes.status).toBe(201);
    const projectId = projRes.body.data.project.id;

    // Cross-workspace task assignment must fail with 400
    const invalidAssignRes = await ownerAgent.post(`/api/v1/projects/${projectId}/tasks`).send({
      title: 'Assign to non-member',
      assigneeId: outsider.id,
    });
    expect(invalidAssignRes.status).toBe(400);

    // Valid task creation: 1 DONE, 1 IN_PROGRESS (overdue), 1 TODO
    const pastDate = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
    const futureDate = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString();

    const t1 = await ownerAgent.post(`/api/v1/projects/${projectId}/tasks`).send({
      title: 'Setup Stripe webhook signature verification',
      status: 'TODO',
      priority: 'URGENT',
      assigneeId: member.id,
      dueDate: futureDate,
    });
    expect(t1.status).toBe(201);

    const t2 = await memberAgent.post(`/api/v1/projects/${projectId}/tasks`).send({
      title: 'Fix idempotency key race condition',
      status: 'IN_PROGRESS',
      priority: 'HIGH',
      assigneeId: owner.id,
      dueDate: pastDate,
    });
    expect(t2.status).toBe(201);

    // Member moves task t1 from TODO -> DONE (Kanban persistence)
    const moveRes = await memberAgent
      .patch(`/api/v1/tasks/${t1.body.data.task.id}`)
      .send({ status: 'DONE' });
    expect(moveRes.status).toBe(200);
    expect(moveRes.body.data.task.status).toBe('DONE');

    // Member cannot delete a project (only OWNER/ADMIN can)
    const memberDeleteProj = await memberAgent.delete(`/api/v1/projects/${projectId}`);
    expect(memberDeleteProj.status).toBe(403);

    // Analytics match real DB records: 1 project, 2 tasks (1 DONE, 1 IN_PROGRESS overdue -> 50%)
    const analyticsRes = await ownerAgent.get(`/api/v1/workspaces/${workspaceId}/analytics`);
    expect(analyticsRes.status).toBe(200);
    const analytics = analyticsRes.body.data;
    expect(analytics.summary).toEqual({
      totalProjects: 1,
      activeProjects: 1,
      archivedProjects: 0,
      totalTasks: 2,
      completedTasks: 1,
      pendingTasks: 1,
      overdueTasks: 1,
      completionRate: 50,
    });
    expect(analytics.tasksByStatus).toEqual({
      TODO: 0,
      IN_PROGRESS: 1,
      IN_REVIEW: 0,
      DONE: 1,
    });
    expect(analytics.tasksByPriority).toEqual({
      LOW: 0,
      MEDIUM: 0,
      HIGH: 1,
      URGENT: 1,
    });

    // CSRF Origin protection rejects mutating requests from unauthorized origins
    const csrfBlocked = await ownerAgent
      .post(`/api/v1/projects/${projectId}/tasks`)
      .set('Origin', 'https://evil-site.example')
      .send({ title: 'CSRF attempt' });
    expect(csrfBlocked.status).toBe(403);
  });
});
