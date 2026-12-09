import express from 'express';
import {
  createPurchaseRequest,
  getPurchaseRequests,
  updatePurchaseRequestStatus,
  deletePurchaseRequest,
} from '../../controllers/admin/purchaseRequestController.js';
import { protect, authorizePermission } from '../../middlewares/authMiddleware.js';

const router = express.Router();

router.route('/')
  .post(protect, authorizePermission('purchaseRequests', 'create'), createPurchaseRequest)
  .get(protect, authorizePermission('purchaseRequests', 'view'), getPurchaseRequests);

router.route('/:id/status')
  .put(protect, authorizePermission('purchaseRequests', 'approve'), updatePurchaseRequestStatus);

router.route('/:id')
  .delete(protect, authorizePermission('purchaseRequests', 'delete'), deletePurchaseRequest);

export default router;
