/**
 * Finance Chat AI Module
 * ChatGPT-like assistant for financial queries
 */

import aiService from './AiService.js';
import { PromptBuilder } from './prompts/PromptBuilder.js';
import Expense from '../models/Expense.js';
import PurchaseRequest from '../models/PurchaseRequest.js';
import Invoice from '../models/Invoice.js';
import Vendor from '../models/Vendor.js';

class FinanceChatAI {
  /**
   * Process chat message
   */
  async chat(message, options = {}) {
    try {
      // Build context from database
      const context = await this.buildContext(options);

      const { systemPrompt, userPrompt } = 
        PromptBuilder.financialChat(message, context);

      const result = await aiService.generateText(userPrompt, {
        systemPrompt,
        temperature: 0.5,
        maxTokens: 1000,
      });

      return {
        success: true,
        response: result.data,
        context: {
          hasData: context.hasData,
          dataSummary: context.summary,
        },
      };
    } catch (error) {
      console.error('Finance chat error:', error);
      return {
        success: false,
        error: error.message,
        response: 'Sorry, I encountered an error processing your request.',
      };
    }
  }

  /**
   * Build context from MongoDB data
   */
  async buildContext(options = {}) {
    const {
      startDate,
      endDate,
      department,
      companyId,
    } = options;

    const dateFilter = {};
    if (startDate) dateFilter.$gte = new Date(startDate);
    if (endDate) dateFilter.$lte = new Date(endDate);

    const query = {};
    if (Object.keys(dateFilter).length) query.date = dateFilter;
    if (companyId) query.companyId = companyId;
    if (department) query.department = department;

    // Fetch expenses
    const expenses = await Expense.find(query)
      .populate('category', 'name')
      .sort({ date: -1 })
      .limit(100)
      .lean();

    // Calculate summaries
    const summary = this.calculateSummary(expenses);

    // Get category breakdown
    const byCategory = await Expense.aggregate([
      { $match: query },
      { $group: { _id: '$category', total: { $sum: '$amount' }, count: { $sum: 1 } } },
      { $sort: { total: -1 } },
      { $limit: 10 },
    ]);

    // Get monthly trends
    const monthlyTrend = await Expense.aggregate([
      { $match: query },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$date' } },
          total: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      { $limit: 12 },
    ]);

    // Get vendor breakdown
    const byVendor = await Expense.aggregate([
      { $match: query },
      { $group: { _id: '$paidTo', total: { $sum: '$amount' }, count: { $sum: 1 } } },
      { $sort: { total: -1 } },
      { $limit: 10 },
    ]);

    // Get pending approvals
    const pendingApprovals = await PurchaseRequest.countDocuments({ status: 'Pending' });

    // Get pending invoices
    const pendingInvoices = await Invoice.countDocuments({ status: { $ne: 'Paid' } });

    const context = `
=== FINANCIAL DATA SUMMARY ===
Period: ${startDate || 'All time'} to ${endDate || 'Now'}

Overall Statistics:
- Total Expenses: ₹${summary.total.toFixed(2)}
- Total Transactions: ${summary.count}
- Average Expense: ₹${summary.average.toFixed(2)}
- Largest Expense: ₹${summary.largest.toFixed(2)}
- Smallest Expense: ₹${summary.smallest.toFixed(2)}

=== EXPENSES BY CATEGORY ===
${byCategory.map(c => `- ${c._id?.name || 'Unknown'}: ₹${c.total.toFixed(2)} (${c.count} transactions)`).join('\n') || 'No data'}

=== MONTHLY TRENDS ===
${monthlyTrend.map(m => `- ${m._id}: ₹${m.total.toFixed(2)} (${m.count} expenses)`).join('\n') || 'No data'}

=== TOP VENDORS ===
${byVendor.map(v => `- ${v._id || 'Unknown'}: ₹${v.total.toFixed(2)} (${v.count} transactions)`).join('\n') || 'No data'}

=== PENDING ACTIONS ===
- Pending Approvals: ${pendingApprovals}
- Pending Invoices: ${pendingInvoices}

=== RECENT TRANSACTIONS ===
${expenses.slice(0, 5).map(e => `- ${new Date(e.date).toLocaleDateString('en-IN')}: ₹${e.amount} - ${e.title} (${e.category?.name || 'Uncategorized'})`).join('\n') || 'No recent transactions'}
`;

    return {
      hasData: expenses.length > 0,
      summary,
      byCategory,
      monthlyTrend,
      byVendor,
      pendingApprovals,
      pendingInvoices,
      rawContext: context,
    };
  }

  /**
   * Calculate expense summary
   */
  calculateSummary(expenses) {
    if (!expenses.length) {
      return { total: 0, count: 0, average: 0, largest: 0, smallest: 0 };
    }

    const amounts = expenses.map(e => e.amount);
    return {
      total: amounts.reduce((a, b) => a + b, 0),
      count: expenses.length,
      average: amounts.reduce((a, b) => a + b, 0) / amounts.length,
      largest: Math.max(...amounts),
      smallest: Math.min(...amounts),
    };
  }

  /**
   * Generate suggested questions
   */
  async getSuggestedQuestions() {
    return [
      'What were our expenses this month?',
      'Which category had the highest spending?',
      'Show me spending trends for the last 3 months',
      'Compare this month vs last month',
      'Who are our top vendors?',
      'Are there any budget overruns?',
      'What expenses are pending approval?',
      'Show me GST liability summary',
      'Any duplicate expenses detected?',
      'Give me an executive summary',
    ];
  }

  /**
   * Process structured query
   */
  async processStructuredQuery(queryType, options = {}) {
    const handlers = {
      monthly_expenses: this.getMonthlyExpenses.bind(this),
      category_breakdown: this.getCategoryBreakdown.bind(this),
      vendor_summary: this.getVendorSummary.bind(this),
      budget_status: this.getBudgetStatus.bind(this),
      pending_items: this.getPendingItems.bind(this),
    };

    const handler = handlers[queryType];
    if (!handler) {
      return { success: false, error: 'Unknown query type' };
    }

    return await handler(options);
  }

  async getMonthlyExpenses(options = {}) {
    const { months = 6 } = options;
    const data = await Expense.aggregate([
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$date' } },
          total: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: -1 } },
      { $limit: months },
    ]);

    return {
      success: true,
      data,
      format: 'monthly',
    };
  }

  async getCategoryBreakdown(options = {}) {
    const data = await Expense.aggregate([
      { $group: { _id: '$category', total: { $sum: '$amount' }, count: { $sum: 1 } } },
      { $sort: { total: -1 } },
    ]);

    return {
      success: true,
      data,
      format: 'category',
    };
  }

  async getVendorSummary(options = {}) {
    const data = await Expense.aggregate([
      { $group: { _id: '$paidTo', total: { $sum: '$amount' }, count: { $sum: 1 } } },
      { $sort: { total: -1 } },
      { $limit: 20 },
    ]);

    return {
      success: true,
      data,
      format: 'vendor',
    };
  }

  async getBudgetStatus(options = {}) {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const spent = await Expense.aggregate([
      { $match: { date: { $gte: startOfMonth } } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]);

    const allocated = 100000; // Should come from settings

    return {
      success: true,
      data: {
        allocated,
        spent: spent[0]?.total || 0,
        remaining: allocated - (spent[0]?.total || 0),
        utilizationPercent: ((spent[0]?.total || 0) / allocated * 100).toFixed(2),
      },
      format: 'budget',
    };
  }

  async getPendingItems(options = {}) {
    const [pendingApprovals, pendingInvoices] = await Promise.all([
      PurchaseRequest.find({ status: 'Pending' })
        .populate('requestedBy', 'name')
        .lean(),
      Invoice.find({ status: { $ne: 'Paid' } }).lean(),
    ]);

    return {
      success: true,
      data: {
        pendingApprovals,
        pendingInvoices,
        totalPendingAmount: 
          (pendingApprovals.reduce((sum, p) => sum + (p.totalAmount || 0), 0)) +
          (pendingInvoices.reduce((sum, i) => sum + (i.totalAmount || 0), 0)),
      },
      format: 'pending',
    };
  }
}

export default new FinanceChatAI();
export { FinanceChatAI };
