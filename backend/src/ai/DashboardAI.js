/**
 * Dashboard AI Module
 * Generate daily insights, KPIs, executive summaries
 */

import aiService from './AiService.js';
import { PromptBuilder } from './prompts/PromptBuilder.js';
import Expense from '../models/Expense.js';
import PurchaseRequest from '../models/PurchaseRequest.js';
import Invoice from '../models/Invoice.js';

class DashboardAI {
  /**
   * Generate daily insights
   */
  async generateDailyInsights(options = {}) {
    try {
      const data = await this.gatherDashboardData(options);

      const { systemPrompt, userPrompt, schema } = 
        PromptBuilder.dashboardInsights(data);

      const result = await aiService.generateJSON(userPrompt, {
        systemPrompt,
        jsonSchema: schema,
      });

      const parsed = ResponseParser.parseJSON(result.data);

      return {
        success: true,
        insights: parsed?.insights || [],
        kpis: parsed?.kpis || data.kpis,
        executiveSummary: parsed?.executiveSummary || this.generateDefaultSummary(data),
        riskAlerts: parsed?.riskAlerts || [],
        recommendations: parsed?.recommendations || [],
        generatedAt: new Date().toISOString(),
      };
    } catch (error) {
      console.error('Daily insights error:', error);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Gather all dashboard data
   */
  async gatherDashboardData(options = {}) {
    const { companyId, department } = options;

    const query = {};
    if (companyId) query.companyId = companyId;
    if (department) query.department = department;

    // Today's date range
    const today = new Date();
    const startOfDay = new Date(today.setHours(0, 0, 0, 0));
    const endOfDay = new Date(today.setHours(23, 59, 59, 999));

    // This month's range
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const endOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);

    // Last month for comparison
    const startOfLastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    const endOfLastMonth = new Date(today.getFullYear(), today.getMonth(), 0);

    // Run queries in parallel
    const [
      todayExpenses,
      monthExpenses,
      lastMonthExpenses,
      pendingApprovals,
      pendingInvoices,
      topCategories,
      recentTransactions,
      budgetAlerts,
    ] = await Promise.all([
      // Today's expenses
      Expense.aggregate([
        { $match: { ...query, date: { $gte: startOfDay, $lte: endOfDay } } },
        { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
      ]),

      // This month's expenses
      Expense.aggregate([
        { $match: { ...query, date: { $gte: startOfMonth, $lte: endOfMonth } } },
        { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
      ]),

      // Last month's expenses
      Expense.aggregate([
        { $match: { ...query, date: { $gte: startOfLastMonth, $lte: endOfLastMonth } } },
        { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
      ]),

      // Pending approvals count
      PurchaseRequest.countDocuments({ status: 'Pending' }),

      // Pending invoices
      Invoice.countDocuments({ status: { $ne: 'Paid' } }),

      // Top categories this month
      Expense.aggregate([
        { $match: { ...query, date: { $gte: startOfMonth, $lte: endOfMonth } } },
        { $group: { _id: '$category', amount: { $sum: '$amount' } } },
        { $sort: { amount: -1 } },
        { $limit: 5 },
        { $lookup: { from: 'expensecategories', localField: '_id', foreignField: '_id', as: 'category' } },
        { $unwind: '$category' },
        { $project: { name: '$category.name', amount: 1 } },
      ]),

      // Recent transactions
      Expense.find(query)
        .sort({ date: -1 })
        .limit(5)
        .populate('category', 'name')
        .lean(),

      // Budget alerts
      this.generateBudgetAlerts(query, startOfMonth),
    ]);

    const monthTotal = monthExpenses[0]?.total || 0;
    const lastMonthTotal = lastMonthExpenses[0]?.total || 0;
    const budgetUtilization = (monthTotal / 100000) * 100; // Assuming 1 lakh budget

    return {
      todayTotal: todayExpenses[0]?.total || 0,
      todayCount: todayExpenses[0]?.count || 0,
      totalExpenses: monthTotal,
      expenseCount: monthExpenses[0]?.count || 0,
      previousMonthTotal: lastMonthTotal,
      monthOverMonthChange: lastMonthTotal ? ((monthTotal - lastMonthTotal) / lastMonthTotal * 100).toFixed(1) : 0,
      pendingApprovals,
      pendingInvoices,
      topCategories,
      recentTransactions: recentTransactions.map(t => ({
        description: t.title,
        amount: t.amount,
        date: t.date,
        category: t.category?.name,
      })),
      budgetUtilization: budgetUtilization.toFixed(1),
      budgetAlerts,
      kpis: {
        totalExpenses: monthTotal,
        expenseCount: monthExpenses[0]?.count || 0,
        avgExpense: monthTotal / (monthExpenses[0]?.count || 1),
        budgetUtilization,
        pendingApprovals,
        pendingInvoices,
      },
    };
  }

  /**
   * Generate budget alerts
   */
  async generateBudgetAlerts(query, startOfMonth) {
    const alerts = [];
    const budget = 100000; // Should come from settings

    const spent = await Expense.aggregate([
      { $match: { ...query, date: { $gte: startOfMonth } } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]);

    const totalSpent = spent[0]?.total || 0;
    const utilization = (totalSpent / budget) * 100;

    if (utilization >= 100) {
      alerts.push(`⚠️ Budget EXCEEDED by ₹${(totalSpent - budget).toFixed(2)}`);
    } else if (utilization >= 90) {
      alerts.push(`🔴 Budget at ${utilization.toFixed(0)}% - Critical`);
    } else if (utilization >= 75) {
      alerts.push(`🟡 Budget at ${utilization.toFixed(0)}% - Warning`);
    }

    return alerts;
  }

  /**
   * Generate default summary
   */
  generateDefaultSummary(data) {
    const change = parseFloat(data.monthOverMonthChange);
    const trend = change > 0 ? 'increased' : 'decreased';
    const absChange = Math.abs(change);

    return `This month you've spent ₹${data.totalExpenses.toFixed(2)} across ${data.expenseCount} expenses. ` +
      `Compared to last month, spending ${trend} by ${absChange}%. ` +
      `Budget utilization is at ${data.budgetUtilization}%. ` +
      `You have ${data.pendingApprovals} pending approvals and ${data.pendingInvoices} pending invoices.`;
  }

  /**
   * Generate executive summary
   */
  async generateExecutiveSummary(options = {}) {
    try {
      const data = await this.gatherDashboardData(options);

      const summary = this.generateDefaultSummary(data);

      return {
        success: true,
        summary,
        keyMetrics: data.kpis,
        topCategories: data.topCategories,
        recentTransactions: data.recentTransactions,
        alerts: data.budgetAlerts,
        generatedAt: new Date().toISOString(),
      };
    } catch (error) {
      console.error('Executive summary error:', error);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Get KPI cards data
   */
  async getKPIData(options = {}) {
    const data = await this.gatherDashboardData(options);

    return {
      success: true,
      kpis: [
        {
          id: 'total_expenses',
          label: 'Total Expenses',
          value: `₹${data.totalExpenses.toFixed(2)}`,
          change: data.monthOverMonthChange,
          trend: data.monthOverMonthChange > 0 ? 'up' : 'down',
        },
        {
          id: 'expense_count',
          label: 'Total Transactions',
          value: data.expenseCount.toString(),
          change: null,
        },
        {
          id: 'budget_utilization',
          label: 'Budget Used',
          value: `${data.budgetUtilization}%`,
          change: null,
          alert: parseFloat(data.budgetUtilization) > 90,
        },
        {
          id: 'pending_approvals',
          label: 'Pending Approvals',
          value: data.pendingApprovals.toString(),
          change: null,
        },
      ],
    };
  }
}

export default new DashboardAI();
export { DashboardAI };
