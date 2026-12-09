import express from 'express';
import {
  createExpense,
  getExpenses,
  updateExpenseStatus,
  updateExpensePaymentStatus,
  deleteExpense,
  updateExpense,
  downloadExpenseVoucher,
} from '../../controllers/admin/expenseController.js';
import { protect, authorizePermission } from '../../middlewares/authMiddleware.js';
import { upload } from '../../middlewares/uploadMiddleware.js';

const router = express.Router();

router.route('/:id/download')
  .get(protect, authorizePermission('expenses', 'view'), downloadExpenseVoucher);

router.route('/')
  .post(protect, authorizePermission('expenses', 'create'), upload.single('receipt'), createExpense)
  .get(protect, authorizePermission('expenses', 'view'), getExpenses);

router.route('/:id/status')
  .put(protect, authorizePermission('expenses', 'approve'), updateExpenseStatus);

router.route('/:id/payment')
  .put(protect, authorizePermission('expenses', 'edit'), updateExpensePaymentStatus);

router.route('/:id')
  .put(protect, authorizePermission('expenses', 'edit'), upload.single('receipt'), updateExpense)
  .delete(protect, authorizePermission('expenses', 'delete'), deleteExpense);

export default router;
