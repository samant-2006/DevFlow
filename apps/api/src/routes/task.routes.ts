import { Router } from 'express';
import * as taskController from '../controllers/task.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { projectIdParamSchema, taskIdParamSchema } from '../validators/common.validator.js';
import {
  createTaskSchema,
  listTasksQuerySchema,
  updateTaskSchema,
} from '../validators/task.validator.js';

export const projectTasksRouter = Router();
projectTasksRouter.use(requireAuth);

projectTasksRouter.get(
  '/:projectId/tasks',
  validate({ params: projectIdParamSchema, query: listTasksQuerySchema }),
  taskController.listTasks,
);
projectTasksRouter.post(
  '/:projectId/tasks',
  validate({ params: projectIdParamSchema, body: createTaskSchema }),
  taskController.createTask,
);

export const taskRouter = Router();
taskRouter.use(requireAuth);

taskRouter.get('/:taskId', validate({ params: taskIdParamSchema }), taskController.getTask);
taskRouter.patch(
  '/:taskId',
  validate({ params: taskIdParamSchema, body: updateTaskSchema }),
  taskController.updateTask,
);
taskRouter.delete('/:taskId', validate({ params: taskIdParamSchema }), taskController.deleteTask);
