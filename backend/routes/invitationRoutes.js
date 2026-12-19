import { Router } from 'express';
import {
  createInvitation,
  createInvitationSchema,
  listInvitations,
  revokeInvitation,
  validateInvitation,
} from '../controllers/invitationController.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../utils/constants.js';

const router = Router();

// Public token check for the registration page
router.get('/validate/:token', validateInvitation);

router.use(authenticate, authorizeRoles(ROLES.HR_ADMIN));
router.get('/', listInvitations);
router.post('/', validate(createInvitationSchema), createInvitation);
router.patch('/:id/revoke', revokeInvitation);

export default router;
