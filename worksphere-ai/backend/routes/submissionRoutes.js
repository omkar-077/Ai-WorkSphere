import { Router } from 'express';
import {
  createSubmission,
  createSubmissionSchema,
  downloadSubmissionFile,
  listTaskSubmissions,
  reviewSubmission,
  reviewSubmissionSchema,
} from '../controllers/submissionController.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { uploadTaskFiles } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../utils/constants.js';

const router = Router();
router.use(authenticate);

router.get('/task/:taskId', listTaskSubmissions);
router.post('/', uploadTaskFiles.array('attachments', 5), validate(createSubmissionSchema), createSubmission);
router.patch(
  '/:id/review',
  authorizeRoles(ROLES.HR_ADMIN, ROLES.MANAGER),
  validate(reviewSubmissionSchema),
  reviewSubmission
);
router.get('/:id/attachments/:attachmentId/download', downloadSubmissionFile);

export default router;
