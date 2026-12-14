import { Router } from 'express';
import * as workspaceController from '../controllers/workspace.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { invitationTokenParamsSchema } from '../validators/workspace.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/pending', workspaceController.listPendingInvitations);
router.post(
  '/:token/accept',
  validate({ params: invitationTokenParamsSchema }),
  workspaceController.acceptInvitation,
);

export default router;
