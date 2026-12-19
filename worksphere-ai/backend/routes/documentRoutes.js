import { Router } from 'express';
import {
  deleteDocument,
  downloadDocument,
  listDocuments,
  reprocessDocument,
  updateDocument,
  updateDocumentSchema,
  uploadDocument,
} from '../controllers/documentController.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { uploadDocumentFile } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../utils/constants.js';

const router = Router();
router.use(authenticate);

router.get('/', listDocuments);
router.get('/:id/download', downloadDocument);
router.post(
  '/',
  authorizeRoles(ROLES.HR_ADMIN, ROLES.MANAGER),
  uploadDocumentFile.single('file'),
  uploadDocument
);
router.patch(
  '/:id',
  authorizeRoles(ROLES.HR_ADMIN, ROLES.MANAGER),
  validate(updateDocumentSchema),
  updateDocument
);
router.post('/:id/reprocess', authorizeRoles(ROLES.HR_ADMIN, ROLES.MANAGER), reprocessDocument);
router.delete('/:id', authorizeRoles(ROLES.HR_ADMIN, ROLES.MANAGER), deleteDocument);

export default router;
