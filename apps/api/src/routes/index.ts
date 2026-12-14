import { Router } from 'express';
import swaggerUi from 'swagger-ui-express';
import { openApiSpec } from '../lib/openapi.js';
import { prisma } from '../lib/prisma.js';
import activityRoutes from './activity.routes.js';
import analyticsRoutes from './analytics.routes.js';
import authRoutes from './auth.routes.js';
import invitationRoutes from './invitation.routes.js';
import { projectRouter, workspaceProjectsRouter } from './project.routes.js';
import { projectTasksRouter, taskRouter } from './task.routes.js';
import workspaceRoutes from './workspace.routes.js';

const router = Router();

router.get('/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({
      success: true,
      data: {
        status: 'ok',
        database: 'connected',
        timestamp: new Date().toISOString(),
      },
    });
  } catch {
    res.status(503).json({
      success: false,
      error: {
        code: 'DATABASE_UNAVAILABLE',
        message: 'Database connection check failed',
      },
    });
  }
});

router.get('/openapi.json', (_req, res) => {
  res.json(openApiSpec);
});
router.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

router.use('/auth', authRoutes);
router.use('/invitations', invitationRoutes);
router.use('/workspaces', workspaceRoutes);
router.use('/workspaces', workspaceProjectsRouter);
router.use('/workspaces', analyticsRoutes);
router.use('/workspaces', activityRoutes);
router.use('/projects', projectRouter);
router.use('/projects', projectTasksRouter);
router.use('/tasks', taskRouter);

export default router;
