import { Router } from 'express';
import * as projectController from '../controllers/project.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { projectIdParamSchema, workspaceIdParamSchema } from '../validators/common.validator.js';
import {
  addProjectMemberSchema,
  createProjectSchema,
  listProjectsQuerySchema,
  projectMemberParamsSchema,
  updateProjectSchema,
} from '../validators/project.validator.js';

export const workspaceProjectsRouter = Router();
workspaceProjectsRouter.use(requireAuth);

workspaceProjectsRouter.get(
  '/:workspaceId/projects',
  validate({ params: workspaceIdParamSchema, query: listProjectsQuerySchema }),
  projectController.listProjects,
);
workspaceProjectsRouter.post(
  '/:workspaceId/projects',
  validate({ params: workspaceIdParamSchema, body: createProjectSchema }),
  projectController.createProject,
);

export const projectRouter = Router();
projectRouter.use(requireAuth);

projectRouter.get(
  '/:projectId',
  validate({ params: projectIdParamSchema }),
  projectController.getProject,
);
projectRouter.patch(
  '/:projectId',
  validate({ params: projectIdParamSchema, body: updateProjectSchema }),
  projectController.updateProject,
);
projectRouter.delete(
  '/:projectId',
  validate({ params: projectIdParamSchema }),
  projectController.deleteProject,
);
projectRouter.post(
  '/:projectId/members',
  validate({ params: projectIdParamSchema, body: addProjectMemberSchema }),
  projectController.addProjectMember,
);
projectRouter.delete(
  '/:projectId/members/:memberId',
  validate({ params: projectMemberParamsSchema }),
  projectController.removeProjectMember,
);
