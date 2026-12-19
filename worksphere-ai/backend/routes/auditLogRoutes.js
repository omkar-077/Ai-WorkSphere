import { Router } from 'express';
import { listAuditLogs } from '../controllers/auditLogController.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { ROLES } from '../utils/constants.js';

const router = Router();
router.use(authenticate, authorizeRoles(ROLES.HR_ADMIN));

router.get('/', listAuditLogs);

export default router;
