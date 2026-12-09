import express from 'express';
import { protect, authorizeRoles } from '../middlewares/authMiddleware.js';
import { ROLES } from './permissions.js';
import {
  getPermissionCatalog,
  getManagedUsers,
  createManagedUser,
  updateAdminPermissions,
  updateUserStatus,
  assignAdminSubscription,
  getSubscriptionPlans,
  createSubscriptionPlan,
  updateSubscriptionPlan,
  deleteSubscriptionPlan,
  getSubscriptionPayments,
  createSubscriptionPayment,
  updateSubscriptionPaymentStatus,
  getSuperAdminReports,
} from './superAdminController.js';

const router = express.Router();

// All Super Admin management endpoints require strict SUPER_ADMIN authentication
router.use(protect, authorizeRoles(ROLES.SUPER_ADMIN));

// Admins & Permissions
router.get('/catalog', getPermissionCatalog);
router.get('/users', getManagedUsers);
router.post('/users', createManagedUser);
router.put('/users/:id/permissions', updateAdminPermissions);
router.put('/users/:id/status', updateUserStatus);
router.put('/users/:id/subscription', assignAdminSubscription);

// Subscription Models
router.get('/plans', getSubscriptionPlans);
router.post('/plans', createSubscriptionPlan);
router.put('/plans/:id', updateSubscriptionPlan);
router.delete('/plans/:id', deleteSubscriptionPlan);

// Payments
router.get('/payments', getSubscriptionPayments);
router.post('/payments', createSubscriptionPayment);
router.put('/payments/:id/status', updateSubscriptionPaymentStatus);

// Reports
router.get('/reports', getSuperAdminReports);

export default router;
