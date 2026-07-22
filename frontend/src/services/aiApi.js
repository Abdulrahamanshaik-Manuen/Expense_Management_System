import API from './api';

export const aiApi = {
  // Smart Expense Categorization
  categorizeExpense: async (description) => {
    const response = await API.post('/ai/categorize', { description });
    return response.data;
  },

  // Invoice Data Extraction
  analyzeInvoice: async (invoiceText) => {
    const response = await API.post('/ai/analyze-invoice', { invoiceText });
    return response.data;
  },

  // Financial Insights
  getFinancialInsights: async (question, options = {}) => {
    const response = await API.post('/ai/insights', {
      question,
      startDate: options.startDate,
      endDate: options.endDate,
      companyId: options.companyId,
    });
    return response.data;
  },

  // Purchase Request Evaluation
  evaluatePurchaseRequest: async (requestId = null, customDetails = null) => {
    const response = await API.post('/ai/evaluate-purchase-request', {
      requestId,
      customDetails,
    });
    return response.data;
  },

  // ==================== Document AI (Quotation & Invoice) ====================
  
  // Generate document from natural language
  generateDocument: async (prompt, documentType, options = {}) => {
    const response = await API.post('/ai/document/generate', { prompt, documentType, options });
    return response.data;
  },

  // Edit document with natural language
  editDocument: async (documentId, editPrompt, documentType) => {
    const response = await API.post('/ai/document/edit', { documentId, editPrompt, documentType });
    return response.data;
  },

  // Match products from search terms
  matchProducts: async (searchTerms) => {
    const response = await API.post('/ai/document/match-products', { searchTerms });
    return response.data;
  },

  // Search customers
  searchCustomers: async (query) => {
    const response = await API.get('/ai/document/search-customers', { params: { q: query } });
    return response.data;
  },

  // Get document suggestions
  getDocumentSuggestions: async () => {
    const response = await API.get('/ai/document/suggestions');
    return response.data;
  },

  // Generate cover email for document
  generateDocumentEmail: async (documentId, documentType, options = {}) => {
    const response = await API.post('/ai/document/email', { documentId, documentType, options });
    return response.data;
  },

  // ==================== Dashboard AI ====================
  
  getDailyInsights: async (options = {}) => {
    const response = await API.get('/ai/dashboard/insights', { params: options });
    return response.data;
  },

  getKPIs: async (options = {}) => {
    const response = await API.get('/ai/dashboard/kpis', { params: options });
    return response.data;
  },

  // ==================== Forecast AI ====================
  
  forecastExpenses: async (options = {}) => {
    const response = await API.get('/ai/forecast/expenses', { params: options });
    return response.data;
  },

  forecastCashFlow: async (options = {}) => {
    const response = await API.get('/ai/forecast/cashflow', { params: options });
    return response.data;
  },

  // ==================== Fraud AI ====================
  
  detectFraud: async (expenseData) => {
    const response = await API.post('/ai/fraud/detect', { expenseData });
    return response.data;
  },

  // ==================== Report AI ====================
  
  generateReport: async (type, options = {}) => {
    const response = await API.post('/ai/report', { type, options });
    return response.data;
  },

  // ==================== AI Service Status ====================
  
  getAIStatus: async () => {
    const response = await API.get('/ai/status');
    return response.data;
  },
};

export default aiApi;
