import express from 'express';
import {
  createPurchaseOrder,
  getPurchaseOrders,
  getPurchaseOrderById,
  updatePurchaseOrderStatus,
  downloadPurchaseOrder,
  updatePurchaseOrder,
  deletePurchaseOrder,
} from '../../controllers/admin/purchaseOrderController.js';
import { protect, authorizePermission } from '../../middlewares/authMiddleware.js';

const router = express.Router();

router.route('/')
  .post(protect, authorizePermission('purchaseOrders', 'create'), createPurchaseOrder)
  .get(protect, authorizePermission('purchaseOrders', 'view'), getPurchaseOrders);

router.route('/:id')
  .get(protect, authorizePermission('purchaseOrders', 'view'), getPurchaseOrderById)
  .put(protect, authorizePermission('purchaseOrders', 'edit'), updatePurchaseOrder)
  .delete(protect, authorizePermission('purchaseOrders', 'delete'), deletePurchaseOrder);

router.route('/:id/status')
  .put(protect, authorizePermission('purchaseOrders', 'approve'), updatePurchaseOrderStatus);

router.route('/:id/download')
  .get(protect, authorizePermission('purchaseOrders', 'view'), downloadPurchaseOrder);

export default router;
