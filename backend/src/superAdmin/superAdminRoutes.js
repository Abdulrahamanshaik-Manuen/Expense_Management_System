import express from 'express';
import { protect, authorizeRoles } from '../middlewares/authMiddleware.js';
import { ROLES } from './permissions.js';
import {
  getPermissionCatalog,
  getManagedUsers,
  createManagedUser,
  updateAdminPermissions,
  updateUserStatus,
} from './superAdminController.js';

const router = express.Router();

// All Super Admin management endpoints require strict SUPER_ADMIN authentication
router.use(protect, authorizeRoles(ROLES.SUPER_ADMIN));

router.get('/catalog', getPermissionCatalog);
router.get('/users', getManagedUsers);
router.post('/users', createManagedUser);
router.put('/users/:id/permissions', updateAdminPermissions);
router.put('/users/:id/status', updateUserStatus);

export default router;
