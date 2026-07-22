import express from 'express';
import {
  categorizeExpenseDescription,
  analyzeInvoice,
  getFinancialInsights,
  evaluatePR,
} from '../controllers/aiController.js';
import { protect, authorizeRoles } from '../middlewares/authMiddleware.js';

const router = express.Router();

router.route('/categorize')
  .post(protect, categorizeExpenseDescription);

router.route('/analyze-invoice')
  .post(protect, analyzeInvoice);

router.route('/insights')
  .post(protect, getFinancialInsights);

router.route('/evaluate-purchase-request')
  .post(protect, authorizeRoles('admin', 'manager'), evaluatePR);

export default router;
