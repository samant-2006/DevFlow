import {
  PrismaClient,
  WorkspaceRole,
  ProjectStatus,
  ProjectRole,
  TaskStatus,
  TaskPriority,
} from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding DevFlow database...');

  const passwordHash = await bcrypt.hash('DemoPass123!', 12);

  const alex = await prisma.user.upsert({
    where: { email: 'alex.owner@devflow.demo' },
    update: { name: 'Alex Mercer' },
    create: {
      name: 'Alex Mercer',
      email: 'alex.owner@devflow.demo',
      passwordHash,
    },
  });

  const maya = await prisma.user.upsert({
    where: { email: 'maya.admin@devflow.demo' },
    update: { name: 'Maya Lin' },
    create: {
      name: 'Maya Lin',
      email: 'maya.admin@devflow.demo',
      passwordHash,
    },
  });

  const liam = await prisma.user.upsert({
    where: { email: 'liam.member@devflow.demo' },
    update: { name: 'Liam Patel' },
    create: {
      name: 'Liam Patel',
      email: 'liam.member@devflow.demo',
      passwordHash,
    },
  });

  const sophia = await prisma.user.upsert({
    where: { email: 'sophia.viewer@devflow.demo' },
    update: { name: 'Sophia Alvarez' },
    create: {
      name: 'Sophia Alvarez',
      email: 'sophia.viewer@devflow.demo',
      passwordHash,
    },
  });

  const coreWorkspace = await prisma.workspace.upsert({
    where: { slug: 'core-engineering' },
    update: {},
    create: {
      name: 'Core Engineering',
      slug: 'core-engineering',
      description: 'Primary product engineering and platform architecture workspace.',
      ownerId: alex.id,
      members: {
        create: [
          { userId: alex.id, role: WorkspaceRole.OWNER },
          { userId: maya.id, role: WorkspaceRole.ADMIN },
          { userId: liam.id, role: WorkspaceRole.MEMBER },
          { userId: sophia.id, role: WorkspaceRole.VIEWER },
        ],
      },
    },
  });

  const marketingWorkspace = await prisma.workspace.upsert({
    where: { slug: 'growth-studio' },
    update: {},
    create: {
      name: 'Growth Studio',
      slug: 'growth-studio',
      description: 'Isolated workspace for product launches and growth experiments.',
      ownerId: maya.id,
      members: {
        create: [{ userId: maya.id, role: WorkspaceRole.OWNER }],
      },
    },
  });

  const existingProjects = await prisma.project.count({
    where: { workspaceId: coreWorkspace.id },
  });

  if (existingProjects === 0) {
    const now = new Date();
    const daysFromNow = (days: number) => new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

    const platformProject = await prisma.project.create({
      data: {
        workspaceId: coreWorkspace.id,
        name: 'DevFlow Platform v2',
        description:
          'Deliver the collaborative Kanban workflow, RBAC controls, and live analytics.',
        status: ProjectStatus.ACTIVE,
        startDate: daysFromNow(-14),
        targetDate: daysFromNow(21),
        createdById: alex.id,
        members: {
          create: [
            { userId: alex.id, role: ProjectRole.LEAD },
            { userId: maya.id, role: ProjectRole.LEAD },
            { userId: liam.id, role: ProjectRole.CONTRIBUTOR },
            { userId: sophia.id, role: ProjectRole.VIEWER },
          ],
        },
        tasks: {
          create: [
            {
              title: 'Configure PostgreSQL Prisma schema & migrations',
              description:
                'Normalize users, workspaces, memberships, projects, and tasks with indexes.',
              status: TaskStatus.DONE,
              priority: TaskPriority.HIGH,
              position: 0,
              dueDate: daysFromNow(-7),
              assigneeId: alex.id,
              createdById: alex.id,
            },
            {
              title: 'Implement HTTP-only JWT cookie authentication',
              description: 'Enforce bcrypt hashing, rate-limiting, and origin verification.',
              status: TaskStatus.DONE,
              priority: TaskPriority.URGENT,
              position: 1,
              dueDate: daysFromNow(-5),
              assigneeId: maya.id,
              createdById: alex.id,
            },
            {
              title: 'Build drag-and-drop Kanban board persistence',
              description: 'Persist column transitions cleanly via PATCH /api/v1/tasks/:taskId.',
              status: TaskStatus.IN_REVIEW,
              priority: TaskPriority.HIGH,
              position: 0,
              dueDate: daysFromNow(2),
              assigneeId: liam.id,
              createdById: maya.id,
            },
            {
              title: 'Audit cross-workspace IDOR protections',
              description:
                'Verify every workspace, project, and task endpoint rejects unauthorized users.',
              status: TaskStatus.IN_PROGRESS,
              priority: TaskPriority.URGENT,
              position: 0,
              dueDate: daysFromNow(-2), // Overdue task for realistic analytics
              assigneeId: alex.id,
              createdById: alex.id,
            },
            {
              title: 'Design responsive workspace settings & member role controls',
              description: 'Allow OWNER and ADMIN to invite teammates and adjust roles.',
              status: TaskStatus.IN_PROGRESS,
              priority: TaskPriority.MEDIUM,
              position: 1,
              dueDate: daysFromNow(5),
              assigneeId: liam.id,
              createdById: maya.id,
            },
            {
              title: 'Add OpenAPI specification and Swagger UI',
              description: 'Expose interactive API docs at /api/v1/docs.',
              status: TaskStatus.TODO,
              priority: TaskPriority.LOW,
              position: 0,
              dueDate: daysFromNow(10),
              assigneeId: maya.id,
              createdById: alex.id,
            },
            {
              title: 'Configure GitHub Actions CI pipeline',
              description: 'Run lint, typecheck, Supertest integration tests, and builds on PRs.',
              status: TaskStatus.TODO,
              priority: TaskPriority.MEDIUM,
              position: 1,
              dueDate: daysFromNow(-1), // Overdue task
              assigneeId: null,
              createdById: alex.id,
            },
          ],
        },
      },
    });

    await prisma.project.create({
      data: {
        workspaceId: coreWorkspace.id,
        name: 'Cloud Infrastructure Migration',
        description: 'Containerize services with Docker Compose and configure health checks.',
        status: ProjectStatus.PLANNING,
        startDate: daysFromNow(3),
        targetDate: daysFromNow(35),
        createdById: maya.id,
        members: {
          create: [
            { userId: maya.id, role: ProjectRole.LEAD },
            { userId: alex.id, role: ProjectRole.CONTRIBUTOR },
          ],
        },
        tasks: {
          create: [
            {
              title: 'Author multi-stage Dockerfiles for web and api',
              description: 'Minimize image footprint and run as non-root user.',
              status: TaskStatus.DONE,
              priority: TaskPriority.MEDIUM,
              position: 0,
              dueDate: daysFromNow(-3),
              assigneeId: maya.id,
              createdById: maya.id,
            },
            {
              title: 'Set up persistent Postgres volume and healthcheck',
              description: 'Ensure API waits until database readiness check passes.',
              status: TaskStatus.TODO,
              priority: TaskPriority.HIGH,
              position: 0,
              dueDate: daysFromNow(7),
              assigneeId: alex.id,
              createdById: maya.id,
            },
          ],
        },
      },
    });

    await prisma.project.create({
      data: {
        workspaceId: coreWorkspace.id,
        name: 'Legacy Auth Sunset',
        description: 'Archived migration notes for legacy token deprecation.',
        status: ProjectStatus.ARCHIVED,
        createdById: alex.id,
      },
    });

    await prisma.project.create({
      data: {
        workspaceId: marketingWorkspace.id,
        name: 'Q4 Launch Campaign',
        description: 'Product Hunt launch checklist and demo video assets.',
        status: ProjectStatus.ACTIVE,
        createdById: maya.id,
        tasks: {
          create: [
            {
              title: 'Draft launch announcement blog post',
              status: TaskStatus.TODO,
              priority: TaskPriority.MEDIUM,
              position: 0,
              assigneeId: maya.id,
              createdById: maya.id,
            },
          ],
        },
      },
    });

    await prisma.invitation.upsert({
      where: { token: 'demo-invite-token-devflow-2026' },
      update: {},
      create: {
        workspaceId: coreWorkspace.id,
        email: 'new.engineer@devflow.demo',
        role: WorkspaceRole.MEMBER,
        token: 'demo-invite-token-devflow-2026',
        invitedById: alex.id,
        expiresAt: daysFromNow(14),
      },
    });

    console.log(
      `Seeded Core Engineering (${coreWorkspace.id}), project (${platformProject.id}), and Growth Studio (${marketingWorkspace.id}).`,
    );
  } else {
    console.log('Projects already exist for Core Engineering, skipping sample project creation.');
  }

  console.log('Seed completed successfully!');
}

main()
  .catch((error) => {
    console.error('Error seeding database:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
