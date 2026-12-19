import { Router } from 'express';
import {
  createConversation,
  createConversationSchema,
  deleteConversation,
  getConversationMessages,
  listConversations,
  renameConversation,
} from '../controllers/chatController.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();
router.use(authenticate);

router.get('/', listConversations);
router.post('/', validate(createConversationSchema), createConversation);
router.get('/:id/messages', getConversationMessages);
router.patch('/:id', renameConversation);
router.delete('/:id', deleteConversation);

export default router;
