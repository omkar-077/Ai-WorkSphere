import { Router } from 'express';
import {
  createTask,
  createTaskSchema,
  deleteTask,
  downloadTaskAttachment,
  getTaskById,
  listTasks,
  requestDeadlineExtension,
  requestExtensionSchema,
  reviewDeadlineExtension,
  reviewExtensionSchema,
  updateTask,
  updateTaskSchema,
  updateTaskStatus,
  updateTaskStatusSchema,
} from '../controllers/taskController.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { uploadTaskFiles } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../utils/constants.js';

const router = Router();
router.use(authenticate);

router.get('/', listTasks);
router.post(
  '/',
  authorizeRoles(ROLES.HR_ADMIN, ROLES.MANAGER),
  uploadTaskFiles.array('attachments', 5),
  validate(createTaskSchema),
  createTask
);
router.get('/:id', getTaskById);
router.patch(
  '/:id',
  authorizeRoles(ROLES.HR_ADMIN, ROLES.MANAGER),
  uploadTaskFiles.array('attachments', 5),
  validate(updateTaskSchema),
  updateTask
);
router.patch('/:id/status', validate(updateTaskStatusSchema), updateTaskStatus);
router.post('/:id/extension-request', validate(requestExtensionSchema), requestDeadlineExtension);
router.patch(
  '/:id/extension-review',
  authorizeRoles(ROLES.HR_ADMIN, ROLES.MANAGER),
  validate(reviewExtensionSchema),
  reviewDeadlineExtension
);
router.get('/:id/attachments/:attachmentId/download', downloadTaskAttachment);
router.delete('/:id', authorizeRoles(ROLES.HR_ADMIN, ROLES.MANAGER), deleteTask);

export default router;
