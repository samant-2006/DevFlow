import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';

export const app = createApp();

export async function resetDatabase() {
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE
      "activity_logs",
      "tasks",
      "project_members",
      "projects",
      "invitations",
      "workspace_members",
      "workspaces",
      "users"
    RESTART IDENTITY CASCADE;
  `);
}

export async function registerAndGetAgent(user: {
  name: string;
  email: string;
  password?: string;
}) {
  const agent = request.agent(app);
  const res = await agent.post('/api/v1/auth/register').send({
    name: user.name,
    email: user.email,
    password: user.password ?? 'TestPass123!',
  });
  return { agent, res, user: res.body.data?.user };
}
