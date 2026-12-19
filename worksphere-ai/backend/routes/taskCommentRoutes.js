import { Router } from 'express';
import {
  createCommentSchema,
  createTaskComment,
  listTaskComments,
} from '../controllers/taskCommentController.js';
import { authenticate } from '../middleware/auth.js';
import { uploadTaskFiles } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';

const router = Router();
router.use(authenticate);

router.get('/task/:taskId', listTaskComments);
router.post('/', uploadTaskFiles.array('attachments', 3), validate(createCommentSchema), createTaskComment);

export default router;
