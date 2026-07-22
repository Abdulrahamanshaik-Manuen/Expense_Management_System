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
};

export default aiApi;
