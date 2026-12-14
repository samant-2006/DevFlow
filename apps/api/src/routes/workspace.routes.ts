import { Router } from 'express';
import * as workspaceController from '../controllers/workspace.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { workspaceIdParamSchema } from '../validators/common.validator.js';
import {
  addWorkspaceMemberSchema,
  createWorkspaceSchema,
  invitationParamsSchema,
  memberParamsSchema,
  updateWorkspaceMemberRoleSchema,
  updateWorkspaceSchema,
} from '../validators/workspace.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/', workspaceController.listWorkspaces);
router.post('/', validate({ body: createWorkspaceSchema }), workspaceController.createWorkspace);

router.get(
  '/:workspaceId',
  validate({ params: workspaceIdParamSchema }),
  workspaceController.getWorkspace,
);
router.patch(
  '/:workspaceId',
  validate({ params: workspaceIdParamSchema, body: updateWorkspaceSchema }),
  workspaceController.updateWorkspace,
);
router.delete(
  '/:workspaceId',
  validate({ params: workspaceIdParamSchema }),
  workspaceController.deleteWorkspace,
);

router.get(
  '/:workspaceId/members',
  validate({ params: workspaceIdParamSchema }),
  workspaceController.listMembers,
);
router.post(
  '/:workspaceId/members',
  validate({ params: workspaceIdParamSchema, body: addWorkspaceMemberSchema }),
  workspaceController.addMember,
);
router.patch(
  '/:workspaceId/members/:memberId',
  validate({ params: memberParamsSchema, body: updateWorkspaceMemberRoleSchema }),
  workspaceController.updateMemberRole,
);
router.delete(
  '/:workspaceId/members/:memberId',
  validate({ params: memberParamsSchema }),
  workspaceController.removeMember,
);

router.post(
  '/:workspaceId/invitations',
  validate({ params: workspaceIdParamSchema, body: addWorkspaceMemberSchema }),
  workspaceController.createInvitation,
);
router.delete(
  '/:workspaceId/invitations/:invitationId',
  validate({ params: invitationParamsSchema }),
  workspaceController.revokeInvitation,
);

export default router;
