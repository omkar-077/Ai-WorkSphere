import { Router } from 'express';
import {
  createUser,
  createUserSchema,
  getTeamMembers,
  getUserById,
  listUsers,
  toggleUserActive,
  updateMyProfile,
  updateProfileSchema,
  updateUser,
  updateUserSchema,
} from '../controllers/userController.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../utils/constants.js';

const router = Router();
router.use(authenticate);

router.patch('/profile', validate(updateProfileSchema), updateMyProfile);
router.get('/team', authorizeRoles(ROLES.HR_ADMIN, ROLES.MANAGER), getTeamMembers);
router.get('/', authorizeRoles(ROLES.HR_ADMIN, ROLES.MANAGER), listUsers);
router.get('/:id', getUserById);

router.post('/', authorizeRoles(ROLES.HR_ADMIN), validate(createUserSchema), createUser);
router.patch('/:id', authorizeRoles(ROLES.HR_ADMIN), validate(updateUserSchema), updateUser);
router.patch('/:id/toggle-active', authorizeRoles(ROLES.HR_ADMIN), toggleUserActive);

export default router;
