import express from 'express';
import {
  createPurchaseEntry,
  getPurchaseEntries,
  updatePurchaseEntry,
  deletePurchaseEntry,
  downloadPurchaseVoucher,
  updatePurchaseEntryPayment,
  calculatePurchaseEntry,
} from '../../controllers/admin/purchaseEntryController.js';
import { protect, authorizePermission } from '../../middlewares/authMiddleware.js';
import { upload } from '../../middlewares/uploadMiddleware.js';

const router = express.Router();

router.post('/calculate', protect, authorizePermission('purchases', 'view'), calculatePurchaseEntry);

router.route('/')
  .post(protect, authorizePermission('purchases', 'create'), upload.single('invoice'), createPurchaseEntry)
  .get(protect, authorizePermission('purchases', 'view'), getPurchaseEntries);

router.route('/:id')
  .put(protect, authorizePermission('purchases', 'edit'), upload.single('invoice'), updatePurchaseEntry)
  .delete(protect, authorizePermission('purchases', 'delete'), deletePurchaseEntry);

router.route('/:id/download')
  .get(protect, authorizePermission('purchases', 'view'), downloadPurchaseVoucher);

router.route('/:id/payment')
  .put(protect, authorizePermission('purchases', 'pay'), updatePurchaseEntryPayment);

export default router;
