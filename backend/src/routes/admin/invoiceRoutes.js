import express from 'express';
import {
  createInvoice,
  getInvoices,
  getInvoiceById,
  updateInvoicePayment,
  deleteInvoice,
  downloadInvoice,
  updateInvoice,
} from '../../controllers/admin/invoiceController.js';
import { protect, authorizePermission } from '../../middlewares/authMiddleware.js';

const router = express.Router();

router.route('/')
  .post(protect, authorizePermission('sales', 'create'), createInvoice)
  .get(protect, authorizePermission('sales', 'view'), getInvoices);

router.route('/:id')
  .get(protect, authorizePermission('sales', 'view'), getInvoiceById)
  .put(protect, authorizePermission('sales', 'edit'), updateInvoice)
  .delete(protect, authorizePermission('sales', 'delete'), deleteInvoice);

router.route('/:id/payment')
  .put(protect, authorizePermission('sales', 'pay'), updateInvoicePayment);

router.route('/:id/download')
  .get(protect, authorizePermission('sales', 'view'), downloadInvoice);

export default router;
