import SupplierLedger from '../../models/SupplierLedger.js';
import FinancialAccount from '../../models/FinancialAccount.js';
import SaleInvoice from '../../models/SaleInvoice.js';
import Expense from '../../models/Expense.js';
import PurchaseEntry from '../../models/PurchaseEntry.js';
import CompanySetting from '../../models/CompanySetting.js';
import {
  computeDashboardData,
  computeAnalyticsData,
  computeReportsData,
  computeQuotationTotals,
} from '../../utils/calculations.js';

// @desc    Get ledger statement for a specific vendor
// @route   GET /api/vendors/:id/ledger
// @access  Private
export const getSupplierLedger = async (req, res) => {
  try {
    const ledger = await SupplierLedger.find({ vendor: req.params.id })
      .populate('purchaseEntry', 'purchaseVoucherNumber invoiceNumber totalAmount amountPaid paymentStatus')
      .sort({ date: 1, createdAt: 1 });
      
    res.json(ledger);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get dynamic Profit & Loss and Account balances
// @route   GET /api/reports/financials
// @access  Private
export const getFinancialsReport = async (req, res) => {
  try {
    // 1. Profit & Loss Aggregates
    // Sales Revenue (from Sales Invoices)
    const salesInvoices = await SaleInvoice.find({});
    const salesRevenue = salesInvoices.reduce((sum, s) => sum + (s.totalAmount || 0), 0);

    // Purchases Expense (from Financial Account Debit balances on 'Purchase Account')
    const purchaseAccounts = await FinancialAccount.find({ accountName: 'Purchase Account' });
    const purchasesExpense = purchaseAccounts.reduce((sum, a) => sum + (a.debit || 0), 0);

    // Standard Business Expenses (from Expense collection)
    const rawExpenses = await Expense.find({ paymentStatus: 'Paid' });
    const businessExpenses = rawExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);

    // Procurement specific expenses (Transportation, Packing, Loading, Others)
    const procurementAccounts = await FinancialAccount.find({
      accountName: { $in: ['Transportation Expense', 'Packing Expense', 'Loading Expense', 'Other Expense'] }
    });
    
    let transportExpense = 0;
    let packingExpense = 0;
    let loadingExpense = 0;
    let miscProcureExpense = 0;

    procurementAccounts.forEach(acc => {
      if (acc.accountName === 'Transportation Expense') transportExpense += acc.debit;
      if (acc.accountName === 'Packing Expense') packingExpense += acc.debit;
      if (acc.accountName === 'Loading Expense') loadingExpense += acc.debit;
      if (acc.accountName === 'Other Expense') miscProcureExpense += acc.debit;
    });

    const totalProcurementExpenses = transportExpense + packingExpense + loadingExpense + miscProcureExpense;
    const totalExpenses = businessExpenses + purchasesExpense + totalProcurementExpenses;
    const netProfit = salesRevenue - totalExpenses;

    // 2. Balance Sheet Liabilities & Cash Flow Aggregates
    // Accounts Payable (from Accounts Payable ledger: Credits - Debits)
    const payables = await FinancialAccount.find({ accountName: 'Accounts Payable' });
    const totalCreditsPayable = payables.reduce((sum, a) => sum + (a.credit || 0), 0);
    const totalDebitsPayable = payables.reduce((sum, a) => sum + (a.debit || 0), 0);
    const outstandingPayables = totalCreditsPayable - totalDebitsPayable;

    // Accounts Receivable (from Sales Invoices amountDue)
    const outstandingReceivables = salesInvoices.reduce((sum, s) => sum + (s.amountDue || 0), 0);

    // Cash/Bank ledger aggregate (debit balances minus credit outflows)
    const bankJournal = await FinancialAccount.find({ accountName: 'Cash/Bank' });
    const totalBankDebits = bankJournal.reduce((sum, a) => sum + (a.debit || 0), 0);
    const totalBankCredits = bankJournal.reduce((sum, a) => sum + (a.credit || 0), 0);
    const cashCollectedSales = salesInvoices.reduce((sum, s) => sum + (s.amountPaid || 0), 0);
    const cashOutflowPurchases = totalBankCredits;
    const cashOutflowExpenses = rawExpenses.reduce((sum, e) => sum + (e.amount || 0), 0);

    // Net operating cash balance derived from actual recorded inflows and outflows
    const netCashBalance = totalBankDebits + cashCollectedSales - cashOutflowPurchases - cashOutflowExpenses;

    res.json({
      revenue: {
        salesRevenue,
      },
      expenses: {
        purchasesExpense,
        businessExpenses,
        transportExpense,
        packingExpense,
        loadingExpense,
        miscProcureExpense,
        totalProcurementExpenses,
        totalExpenses,
      },
      netProfit,
      ledgerBalances: {
        outstandingPayables,
        outstandingReceivables,
        netCashBalance,
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get computed Dashboard KPIs, charts, and recent activity
// @route   GET /api/accounting/dashboard
// @access  Private
export const getDashboardSummary = async (req, res) => {
  try {
    const { companyId = '', timePeriod = 'All Time' } = req.query;
    const [invoices, expenses, purchaseEntries] = await Promise.all([
      SaleInvoice.find({}),
      Expense.find({}).populate('category', 'name'),
      PurchaseEntry.find({}).populate('vendor', 'name'),
    ]);
    res.json(computeDashboardData({ invoices, expenses, purchaseEntries, companyId, timePeriod }));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get computed Analytics KPIs, timelines, categories, and ledger feed
// @route   GET /api/accounting/analytics
// @access  Private
export const getAnalyticsSummary = async (req, res) => {
  try {
    const { companyId = '', timePeriod = 'All Time', txFilter = 'All', searchTerm = '' } = req.query;
    const [invoices, expenses, purchaseEntries, activeCompany] = await Promise.all([
      SaleInvoice.find({}).populate('companyId', 'companyName'),
      Expense.find({}).populate('category', 'name').populate('companyId', 'companyName'),
      PurchaseEntry.find({}).populate('companyId', 'companyName'),
      companyId ? CompanySetting.findById(companyId).select('companyName') : CompanySetting.findOne().select('companyName'),
    ]);
    res.json(
      computeAnalyticsData({
        invoices,
        expenses,
        purchaseEntries,
        companyId,
        activeCompanyName: activeCompany?.companyName || '—',
        timePeriod,
        txFilter,
        searchTerm,
      })
    );
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get filtered and aggregated Reports data
// @route   GET /api/accounting/reports
// @access  Private
export const getReportsSummary = async (req, res) => {
  try {
    const { companyId = '', searchTerm = '', fromDate = '', toDate = '' } = req.query;
    const [expenses, purchaseEntries, invoices] = await Promise.all([
      Expense.find({}).sort({ date: -1, createdAt: -1 }).populate('addedBy', 'name email').populate('category', 'name description').populate('companyId'),
      PurchaseEntry.find({}).populate('vendor', 'name email gstNumber phone address').populate('poRef', 'poNumber').populate('addedBy', 'name email').populate('companyId').sort({ purchaseDate: -1, createdAt: -1 }),
      SaleInvoice.find({}).sort({ invoiceDate: -1, createdAt: -1 }).populate('createdBy', 'name email').populate('companyId'),
    ]);
    res.json(computeReportsData({ expenses, purchaseEntries, invoices, companyId, searchTerm, fromDate, toDate }));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Calculate Quotation totals and GST server-side
// @route   POST /api/accounting/quotations/calculate
// @access  Private
export const calculateQuotation = (req, res) => {
  try {
    const { items = [], taxRate = 18, discountAmount = 0, isInterState = false } = req.body;
    res.json(computeQuotationTotals({ items, taxRate, discountAmount, isInterState }));
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// @desc    Get computed Purchase Dues summary for Purchases page KPI
// @route   GET /api/accounting/purchases-summary
// @access  Private
export const getPurchasesSummary = async (req, res) => {
  try {
    const { companyId = '', month = 'All', year = 'All' } = req.query;
    const entries = await PurchaseEntry.find({});
    const filtered = entries.filter((entry) => {
      if (companyId && String(entry.companyId?._id || entry.companyId || '') !== String(companyId)) {
        return false;
      }
      const entryDate = new Date(entry.purchaseDate || entry.createdAt);
      if (month !== 'All' && (entryDate.getMonth() + 1) !== parseInt(month, 10)) return false;
      if (year !== 'All' && entryDate.getFullYear() !== parseInt(year, 10)) return false;
      return true;
    });
    const totalDues = filtered.reduce((sum, item) => sum + (item.amountDue || 0), 0);
    res.json({ totalDues });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
