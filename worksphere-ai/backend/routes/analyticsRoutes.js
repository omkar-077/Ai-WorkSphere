import { Router } from 'express';
import {
  getEmployeeAnalytics,
  getHrAnalytics,
  getManagerAnalytics,
} from '../controllers/analyticsController.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { ROLES } from '../utils/constants.js';

const router = Router();
router.use(authenticate);

router.get('/hr', authorizeRoles(ROLES.HR_ADMIN), getHrAnalytics);
router.get('/manager', authorizeRoles(ROLES.MANAGER, ROLES.HR_ADMIN), getManagerAnalytics);
router.get('/employee', getEmployeeAnalytics);

export default router;
