import {
  categorizeExpense,
  extractInvoiceData,
  generateFinancialInsights,
  evaluatePurchaseRequest,
} from '../Services/AiService.js';
import ExpenseCategory from '../models/ExpenseCategory.js';
import Expense from '../models/Expense.js';
import PurchaseRequest from '../models/PurchaseRequest.js';

// @desc    Categorize an expense description
// @route   POST /api/ai/categorize
// @access  Private
export const categorizeExpenseDescription = async (req, res) => {
  try {
    const { description } = req.body;

    if (!description) {
      return res.status(400).json({ message: 'Description is required' });
    }

    const categories = await ExpenseCategory.find({});
    const result = await categorizeExpense(description, categories);

    res.json(result);
  } catch (error) {
    console.error('AI categorization error:', error);
    res.status(500).json({ message: 'Failed to categorize expense', error: error.message });
  }
};

// @desc    Extract data from invoice text
// @route   POST /api/ai/analyze-invoice
// @access  Private
export const analyzeInvoice = async (req, res) => {
  try {
    const { invoiceText } = req.body;

    if (!invoiceText) {
      return res.status(400).json({ message: 'Invoice text is required' });
    }

    const result = await extractInvoiceData(invoiceText);

    res.json(result);
  } catch (error) {
    console.error('AI invoice analysis error:', error);
    res.status(500).json({ message: 'Failed to analyze invoice', error: error.message });
  }
};

// @desc    Get financial insights
// @route   POST /api/ai/insights
// @access  Private
export const getFinancialInsights = async (req, res) => {
  try {
    const { question, startDate, endDate, companyId } = req.body;

    if (!question) {
      return res.status(400).json({ message: 'Question is required' });
    }

    const dateFilter = {};
    if (startDate) dateFilter.$gte = new Date(startDate);
    if (endDate) dateFilter.$lte = new Date(endDate);
    if (companyId) dateFilter.companyId = companyId;

    const expenses = await Expense.find(dateFilter.companyId ? { companyId } : {})
      .populate('category', 'name')
      .sort({ date: -1 });

    const filteredExpenses = startDate || endDate
      ? expenses.filter(e => {
          const expenseDate = new Date(e.date);
          if (startDate && expenseDate < new Date(startDate)) return false;
          if (endDate && expenseDate > new Date(endDate)) return false;
          return true;
        })
      : expenses;

    const totalExpenses = filteredExpenses.reduce((sum, e) => sum + e.amount, 0);

    const byCategory = Object.values(
      filteredExpenses.reduce((acc, e) => {
        const categoryName = e.category?.name || 'Uncategorized';
        if (!acc[categoryName]) {
          acc[categoryName] = { name: categoryName, amount: 0, count: 0 };
        }
        acc[categoryName].amount += e.amount;
        acc[categoryName].count += 1;
        return acc;
      }, {})
    ).sort((a, b) => b.amount - a.amount);

    const financialData = { totalExpenses, byCategory };
    const insight = await generateFinancialInsights(question, financialData);

    res.json({
      insight,
      summary: {
        totalExpenses,
        expenseCount: filteredExpenses.length,
        byCategory,
      },
    });
  } catch (error) {
    console.error('AI insights error:', error);
    res.status(500).json({ message: 'Failed to generate insights', error: error.message });
  }
};

// @desc    Evaluate a purchase request
// @route   POST /api/ai/evaluate-purchase-request
// @access  Private (Admin/Manager)
export const evaluatePR = async (req, res) => {
  try {
    const { requestId, customDetails } = req.body;

    let requestDetails = customDetails;

    if (requestId && !customDetails) {
      const purchaseRequest = await PurchaseRequest.findById(requestId);
      if (!purchaseRequest) {
        return res.status(404).json({ message: 'Purchase request not found' });
      }
      requestDetails = {
        description: purchaseRequest.description,
        amount: purchaseRequest.totalAmount,
        requestedBy: purchaseRequest.requestedBy,
        department: purchaseRequest.department,
        urgency: purchaseRequest.urgency,
      };
    }

    if (!requestDetails) {
      return res.status(400).json({ message: 'Request details or requestId is required' });
    }

    const historicalData = await PurchaseRequest.find({ status: { $ne: 'Pending' } })
      .select('description totalAmount status')
      .sort({ createdAt: -1 })
      .limit(10);

    const budgetInfo = {
      allocated: 100000,
      spent: historicalData
        .filter(r => r.status === 'Approved')
        .reduce((sum, r) => sum + (r.totalAmount || 0), 0),
    };

    const result = await evaluatePurchaseRequest(requestDetails, budgetInfo, historicalData);

    res.json(result);
  } catch (error) {
    console.error('AI purchase request evaluation error:', error);
    res.status(500).json({ message: 'Failed to evaluate purchase request', error: error.message });
  }
};
