import express from 'express';
import {
  getSupplierLedger,
  getFinancialsReport,
  getDashboardSummary,
  getAnalyticsSummary,
  getReportsSummary,
  calculateQuotation,
  getPurchasesSummary,
} from '../../controllers/admin/accountingController.js';
import { protect, authorizePermission } from '../../middlewares/authMiddleware.js';

const router = express.Router();

router.route('/vendors/:id/ledger')
  .get(protect, authorizePermission('vendors', 'view'), getSupplierLedger);

router.route('/reports/financials')
  .get(protect, authorizePermission('reports', 'view'), getFinancialsReport);

router.get('/dashboard', protect, authorizePermission('dashboard', 'view'), getDashboardSummary);
router.get('/analytics', protect, authorizePermission('analytics', 'view'), getAnalyticsSummary);
router.get('/reports', protect, authorizePermission('reports', 'view'), getReportsSummary);
router.get('/purchases-summary', protect, authorizePermission('purchases', 'view'), getPurchasesSummary);
router.post('/quotations/calculate', protect, authorizePermission('quotations', 'view'), calculateQuotation);

export default router;
