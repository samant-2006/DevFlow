import { Router } from 'express';
import * as analyticsController from '../controllers/analytics.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { workspaceIdParamSchema } from '../validators/common.validator.js';

const router = Router();

router.use(requireAuth);

router.get(
  '/:workspaceId/analytics',
  validate({ params: workspaceIdParamSchema }),
  analyticsController.getWorkspaceAnalytics,
);

export default router;
