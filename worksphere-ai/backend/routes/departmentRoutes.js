import { Router } from 'express';
import {
  createDepartment,
  createDepartmentSchema,
  deleteDepartment,
  listDepartments,
  listPublicDepartments,
  updateDepartment,
  updateDepartmentSchema,
} from '../controllers/departmentController.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../utils/constants.js';

const router = Router();

// Public list of active department names/codes for the registration form
router.get('/public', listPublicDepartments);

router.use(authenticate);

router.get('/', listDepartments);
router.post('/', authorizeRoles(ROLES.HR_ADMIN), validate(createDepartmentSchema), createDepartment);
router.patch('/:id', authorizeRoles(ROLES.HR_ADMIN), validate(updateDepartmentSchema), updateDepartment);
router.delete('/:id', authorizeRoles(ROLES.HR_ADMIN), deleteDepartment);

export default router;
