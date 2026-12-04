import express from 'express';
import {
  getSupplierLedger,
  getFinancialsReport,
  getDashboardSummary,
  getAnalyticsSummary,
  getReportsSummary,
  calculateQuotation,
  getPurchasesSummary,
} from '../controllers/accountingController.js';
import { protect } from '../middlewares/authMiddleware.js';

const router = express.Router();

// Supplier Ledger route (Protected)
router.route('/vendors/:id/ledger')
  .get(protect, getSupplierLedger);

// Dynamic P&L Financial Report route (Protected)
router.route('/reports/financials')
  .get(protect, getFinancialsReport);

router.get('/dashboard', protect, getDashboardSummary);
router.get('/analytics', protect, getAnalyticsSummary);
router.get('/reports', protect, getReportsSummary);
router.get('/purchases-summary', protect, getPurchasesSummary);
router.post('/quotations/calculate', protect, calculateQuotation);

export default router;
