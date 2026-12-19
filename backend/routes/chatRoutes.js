import { Router } from 'express';
import { sendChatMessage, sendChatSchema } from '../controllers/chatController.js';
import { authenticate } from '../middleware/auth.js';
import { chatRateLimiter } from '../middleware/rateLimiter.js';
import { validate } from '../middleware/validate.js';

const router = Router();
router.use(authenticate);

router.post('/', chatRateLimiter, validate(sendChatSchema), sendChatMessage);

export default router;
