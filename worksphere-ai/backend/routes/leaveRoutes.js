import { Router } from 'express';
import {
  createLeaveRequest,
  createLeaveSchema,
  listLeaveRequests,
  reviewLeaveRequest,
  reviewLeaveSchema,
} from '../controllers/leaveController.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../utils/constants.js';

const router = Router();
router.use(authenticate);

router.get('/', listLeaveRequests);
router.post('/', validate(createLeaveSchema), createLeaveRequest);
router.patch(
  '/:id/review',
  authorizeRoles(ROLES.HR_ADMIN, ROLES.MANAGER),
  validate(reviewLeaveSchema),
  reviewLeaveRequest
);

export default router;
