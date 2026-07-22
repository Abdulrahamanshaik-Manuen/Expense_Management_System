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

// ==================== ENTERPRISE AI ENDPOINTS ====================

// Import Enterprise AI Modules
import {
  ExpenseAI,
  InvoiceAI,
  PurchaseAI,
  FinanceChatAI,
  DashboardAI,
  ForecastAI,
  FraudAI,
  VendorAI,
  ReportAI,
  NotificationAI,
  EmailAI,
  OCRAI,
  aiService,
} from '../ai/index.js';

// @desc    Process expense with AI (categorization + analysis)
// @route   POST /api/ai/expense/process
export const processExpense = async (req, res) => {
  try {
    const { expenseData, options } = req.body;
    if (!expenseData) {
      return res.status(400).json({ message: 'Expense data is required' });
    }
    const result = await ExpenseAI.processExpense(expenseData, options);
    res.json(result);
  } catch (error) {
    console.error('Process expense error:', error);
    res.status(500).json({ message: 'Failed to process expense', error: error.message });
  }
};

// @desc    Full invoice processing with AI
// @route   POST /api/ai/invoice/process
export const processInvoice = async (req, res) => {
  try {
    const { invoiceText, options } = req.body;
    if (!invoiceText) {
      return res.status(400).json({ message: 'Invoice text is required' });
    }
    const result = await InvoiceAI.processInvoice(invoiceText, options);
    res.json(result);
  } catch (error) {
    console.error('Process invoice error:', error);
    res.status(500).json({ message: 'Failed to process invoice', error: error.message });
  }
};

// @desc    Process purchase request with AI
// @route   POST /api/ai/purchase/process
export const processPurchase = async (req, res) => {
  try {
    const { requestId, requestData, options } = req.body;
    const result = await PurchaseAI.processPurchaseRequest(requestId, { request: requestData, ...options });
    res.json(result);
  } catch (error) {
    console.error('Process purchase error:', error);
    res.status(500).json({ message: 'Failed to process purchase request', error: error.message });
  }
};

// @desc    Finance chat with AI
// @route   POST /api/ai/chat
export const chat = async (req, res) => {
  try {
    const { message, options } = req.body;
    if (!message) {
      return res.status(400).json({ message: 'Message is required' });
    }
    const result = await FinanceChatAI.chat(message, options);
    res.json(result);
  } catch (error) {
    console.error('Chat error:', error);
    res.status(500).json({ message: 'Failed to process chat', error: error.message });
  }
};

// @desc    Get chat suggestions
// @route   GET /api/ai/chat/suggestions
export const getChatSuggestions = async (req, res) => {
  try {
    const questions = await FinanceChatAI.getSuggestedQuestions();
    res.json({ success: true, questions });
  } catch (error) {
    console.error('Get suggestions error:', error);
    res.status(500).json({ message: 'Failed to get suggestions', error: error.message });
  }
};

// @desc    Get daily AI insights
// @route   GET /api/ai/dashboard/insights
export const getDailyInsights = async (req, res) => {
  try {
    const result = await DashboardAI.generateDailyInsights(req.query);
    res.json(result);
  } catch (error) {
    console.error('Daily insights error:', error);
    res.status(500).json({ message: 'Failed to get insights', error: error.message });
  }
};

// @desc    Get KPI data
// @route   GET /api/ai/dashboard/kpis
export const getKPIs = async (req, res) => {
  try {
    const result = await DashboardAI.getKPIData(req.query);
    res.json(result);
  } catch (error) {
    console.error('KPI error:', error);
    res.status(500).json({ message: 'Failed to get KPIs', error: error.message });
  }
};

// @desc    Forecast expenses
// @route   GET /api/ai/forecast/expenses
export const forecastExpenses = async (req, res) => {
  try {
    const result = await ForecastAI.forecastExpenses(req.query);
    res.json(result);
  } catch (error) {
    console.error('Forecast error:', error);
    res.status(500).json({ message: 'Failed to forecast expenses', error: error.message });
  }
};

// @desc    Forecast cash flow
// @route   GET /api/ai/forecast/cashflow
export const forecastCashFlow = async (req, res) => {
  try {
    const result = await ForecastAI.forecastCashFlow(req.query);
    res.json(result);
  } catch (error) {
    console.error('Cash flow forecast error:', error);
    res.status(500).json({ message: 'Failed to forecast cash flow', error: error.message });
  }
};

// @desc    Detect expense fraud
// @route   POST /api/ai/fraud/detect
export const detectFraud = async (req, res) => {
  try {
    const { expenseData } = req.body;
    if (!expenseData) {
      return res.status(400).json({ message: 'Expense data is required' });
    }
    const result = await FraudAI.detectFraud(expenseData);
    res.json(result);
  } catch (error) {
    console.error('Fraud detection error:', error);
    res.status(500).json({ message: 'Failed to detect fraud', error: error.message });
  }
};

// @desc    Batch fraud scan
// @route   POST /api/ai/fraud/batch-scan
export const batchFraudScan = async (req, res) => {
  try {
    const { expenses } = req.body;
    if (!expenses || !Array.isArray(expenses)) {
      return res.status(400).json({ message: 'Expenses array is required' });
    }
    const result = await FraudAI.batchScan(expenses);
    res.json(result);
  } catch (error) {
    console.error('Batch fraud scan error:', error);
    res.status(500).json({ message: 'Failed to scan for fraud', error: error.message });
  }
};

// @desc    Analyze vendor
// @route   GET /api/ai/vendor/:vendorId
export const analyzeVendor = async (req, res) => {
  try {
    const { vendorId } = req.params;
    if (!vendorId) {
      return res.status(400).json({ message: 'Vendor ID is required' });
    }
    const result = await VendorAI.analyzeVendor(vendorId);
    res.json(result);
  } catch (error) {
    console.error('Vendor analysis error:', error);
    res.status(500).json({ message: 'Failed to analyze vendor', error: error.message });
  }
};

// @desc    Generate report with AI
// @route   POST /api/ai/report
export const generateReport = async (req, res) => {
  try {
    const { type, options } = req.body;
    if (!type) {
      return res.status(400).json({ message: 'Report type is required' });
    }
    const result = await ReportAI.generateReport(type, options);
    res.json(result);
  } catch (error) {
    console.error('Report generation error:', error);
    res.status(500).json({ message: 'Failed to generate report', error: error.message });
  }
};

// @desc    Generate notification with AI
// @route   POST /api/ai/notification
export const generateNotification = async (req, res) => {
  try {
    const { type, context } = req.body;
    if (!type) {
      return res.status(400).json({ message: 'Notification type is required' });
    }
    const result = await NotificationAI.generateNotification(type, context || {});
    res.json(result);
  } catch (error) {
    console.error('Notification generation error:', error);
    res.status(500).json({ message: 'Failed to generate notification', error: error.message });
  }
};

// @desc    Generate email with AI
// @route   POST /api/ai/email
export const generateEmail = async (req, res) => {
  try {
    const { type, context } = req.body;
    if (!type) {
      return res.status(400).json({ message: 'Email type is required' });
    }
    const result = await EmailAI.generateEmail(type, context || {});
    res.json(result);
  } catch (error) {
    console.error('Email generation error:', error);
    res.status(500).json({ message: 'Failed to generate email', error: error.message });
  }
};

// @desc    Extract data from OCR
// @route   POST /api/ai/ocr
export const extractFromOCR = async (req, res) => {
  try {
    const { text } = req.body;
    if (!text) {
      return res.status(400).json({ message: 'OCR text is required' });
    }
    const result = await OCRAI.extractFromOCR(text);
    res.json(result);
  } catch (error) {
    console.error('OCR extraction error:', error);
    res.status(500).json({ message: 'Failed to extract from OCR', error: error.message });
  }
};

// @desc    Get AI service status
// @route   GET /api/ai/status
export const getAIStatus = async (req, res) => {
  try {
    const stats = aiService.getUsageStats();
    res.json({ success: true, ...stats });
  } catch (error) {
    console.error('AI status error:', error);
    res.status(500).json({ message: 'Failed to get AI status', error: error.message });
  }
};

// ==================== DOCUMENT AI (Quotation & Invoice) ====================

import DocumentAIService from '../ai/DocumentAIService.js';

// @desc    Generate quotation from natural language
// @route   POST /api/ai/document/generate
export const generateDocument = async (req, res) => {
  try {
    const { prompt, documentType, options } = req.body;
    
    if (!prompt) {
      return res.status(400).json({ message: 'Prompt is required' });
    }

    if (!['quotation', 'invoice'].includes(documentType)) {
      return res.status(400).json({ message: 'Document type must be quotation or invoice' });
    }

    const result = await DocumentAIService.generateDocument(prompt, documentType, options);
    res.json(result);
  } catch (error) {
    console.error('Document generation error:', error);
    res.status(500).json({ message: 'Failed to generate document', error: error.message });
  }
};

// @desc    Edit document with natural language
// @route   POST /api/ai/document/edit
export const editDocument = async (req, res) => {
  try {
    const { documentId, editPrompt, documentType } = req.body;
    
    if (!documentId || !editPrompt) {
      return res.status(400).json({ message: 'Document ID and edit prompt are required' });
    }

    const result = await DocumentAIService.editDocument(documentId, editPrompt, documentType);
    res.json(result);
  } catch (error) {
    console.error('Document edit error:', error);
    res.status(500).json({ message: 'Failed to edit document', error: error.message });
  }
};

// @desc    Search products for AI matching
// @route   POST /api/ai/document/match-products
export const matchProducts = async (req, res) => {
  try {
    const { searchTerms } = req.body;
    
    if (!searchTerms || !Array.isArray(searchTerms)) {
      return res.status(400).json({ message: 'Search terms array is required' });
    }

    const results = await DocumentAIService.matchProducts(searchTerms);
    res.json({ success: true, matches: results });
  } catch (error) {
    console.error('Product matching error:', error);
    res.status(500).json({ message: 'Failed to match products', error: error.message });
  }
};

// @desc    Search customers
// @route   GET /api/ai/document/search-customers
export const searchCustomers = async (req, res) => {
  try {
    const { q } = req.query;
    
    if (!q) {
      return res.status(400).json({ message: 'Search query is required' });
    }

    const customers = await DocumentAIService.searchCustomers(q);
    res.json({ success: true, customers });
  } catch (error) {
    console.error('Customer search error:', error);
    res.status(500).json({ message: 'Failed to search customers', error: error.message });
  }
};

// @desc    Get chat suggestions
// @route   GET /api/ai/document/suggestions
export const getDocumentSuggestions = async (req, res) => {
  try {
    const suggestions = DocumentAIService.getSuggestions();
    res.json({ success: true, suggestions });
  } catch (error) {
    console.error('Suggestions error:', error);
    res.status(500).json({ message: 'Failed to get suggestions', error: error.message });
  }
};

// @desc    Generate cover email for document
// @route   POST /api/ai/document/email
export const generateDocumentEmail = async (req, res) => {
  try {
    const { documentId, documentType, options } = req.body;
    
    if (!documentId || !documentType) {
      return res.status(400).json({ message: 'Document ID and type are required' });
    }

    const result = await DocumentAIService.generateCoverEmail(documentId, documentType, options);
    res.json(result);
  } catch (error) {
    console.error('Email generation error:', error);
    res.status(500).json({ message: 'Failed to generate email', error: error.message });
  }
};

// @desc    Save generated document to database
// @route   POST /api/ai/document/save
export const saveDocument = async (req, res) => {
  try {
    const { documentData, documentType } = req.body;
    
    if (!documentData) {
      return res.status(400).json({ message: 'Document data is required' });
    }

    if (!['quotation', 'invoice'].includes(documentType)) {
      return res.status(400).json({ message: 'Document type must be quotation or invoice' });
    }

    const userId = req.user?.id || 'anonymous';
    const result = await DocumentAIService.saveDocument(documentData, documentType, userId);
    res.json(result);
  } catch (error) {
    console.error('Save document error:', error);
    res.status(500).json({ message: 'Failed to save document', error: error.message });
  }
};
