import express from 'express';
import {
  categorizeExpenseDescription,
  analyzeInvoice,
  getFinancialInsights,
  evaluatePR,
  // Enterprise AI endpoints
  processExpense,
  processInvoice,
  processPurchase,
  chat,
  getChatSuggestions,
  getDailyInsights,
  getKPIs,
  forecastExpenses,
  forecastCashFlow,
  detectFraud,
  batchFraudScan,
  analyzeVendor,
  generateReport,
  generateNotification,
  generateEmail,
  extractFromOCR,
  getAIStatus,
} from '../controllers/aiController.js';
import { protect, authorizeRoles } from '../middlewares/authMiddleware.js';

const router = express.Router();

// ==================== BASIC AI ROUTES ====================
router.route('/categorize')
  .post(protect, categorizeExpenseDescription);

router.route('/analyze-invoice')
  .post(protect, analyzeInvoice);

router.route('/insights')
  .post(protect, getFinancialInsights);

router.route('/evaluate-purchase-request')
  .post(protect, authorizeRoles('admin', 'manager'), evaluatePR);

// ==================== EXPENSE AI ROUTES ====================
router.route('/expense/process')
  .post(protect, processExpense);

router.route('/fraud/detect')
  .post(protect, authorizeRoles('admin', 'manager'), detectFraud);

router.route('/fraud/batch-scan')
  .post(protect, authorizeRoles('admin', 'manager'), batchFraudScan);

// ==================== INVOICE AI ROUTES ====================
router.route('/invoice/process')
  .post(protect, processInvoice);

// ==================== PURCHASE AI ROUTES ====================
router.route('/purchase/process')
  .post(protect, authorizeRoles('admin', 'manager'), processPurchase);

// ==================== FINANCE CHAT ROUTES ====================
router.route('/chat')
  .post(protect, chat);

router.route('/chat/suggestions')
  .get(protect, getChatSuggestions);

// ==================== DASHBOARD AI ROUTES ====================
router.route('/dashboard/insights')
  .get(protect, getDailyInsights);

router.route('/dashboard/kpis')
  .get(protect, getKPIs);

// ==================== FORECAST AI ROUTES ====================
router.route('/forecast/expenses')
  .get(protect, forecastExpenses);

router.route('/forecast/cashflow')
  .get(protect, forecastCashFlow);

// ==================== VENDOR AI ROUTES ====================
router.route('/vendor/:vendorId')
  .get(protect, analyzeVendor);

// ==================== REPORT AI ROUTES ====================
router.route('/report')
  .post(protect, generateReport);

// ==================== NOTIFICATION AI ROUTES ====================
router.route('/notification')
  .post(protect, generateNotification);

// ==================== EMAIL AI ROUTES ====================
router.route('/email')
  .post(protect, generateEmail);

// ==================== OCR AI ROUTES ====================
router.route('/ocr')
  .post(protect, extractFromOCR);

// ==================== AI SERVICE ROUTES ====================
router.route('/status')
  .get(protect, getAIStatus);

export default router;
