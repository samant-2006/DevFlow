import { Router } from 'express';
import * as activityController from '../controllers/activity.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  activityIdParamSchema,
  listActivityQuerySchema,
} from '../validators/activity.validator.js';
import { workspaceIdParamSchema } from '../validators/common.validator.js';

const router = Router();

router.use(requireAuth);

router.get(
  '/:workspaceId/activity',
  validate({ params: workspaceIdParamSchema, query: listActivityQuerySchema }),
  activityController.listActivity,
);

router.get(
  '/:workspaceId/activity/:activityId',
  validate({ params: activityIdParamSchema }),
  activityController.getActivityEvent,
);

export default router;
