/**
 * Report AI Module
 * Generate professional financial reports
 */

import aiService from './AiService.js';
import { PromptBuilder } from './prompts/PromptBuilder.js';
import Expense from '../models/Expense.js';
import PurchaseRequest from '../models/PurchaseRequest.js';
import Invoice from '../models/Invoice.js';

class ReportAI {
  /**
   * Generate report
   */
  async generateReport(reportType, options = {}) {
    try {
      const data = await this.gatherReportData(reportType, options);

      const { systemPrompt, userPrompt, schema } = 
        PromptBuilder.reportGeneration(reportType, data);

      const result = await aiService.generateJSON(userPrompt, {
        systemPrompt,
        jsonSchema: schema,
        maxTokens: 4096,
      });

      const parsed = ResponseParser.parseJSON(result.data);

      return {
        success: true,
        report: {
          ...parsed,
          type: reportType,
          generatedAt: new Date().toISOString(),
          data,
        },
      };
    } catch (error) {
      console.error('Report generation error:', error);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Gather data for report
   */
  async gatherReportData(reportType, options = {}) {
    const { startDate, endDate, companyId, department } = options;

    const dateFilter = {};
    if (startDate) dateFilter.$gte = new Date(startDate);
    if (endDate) dateFilter.$lte = new Date(endDate);

    const query = { ...dateFilter };
    if (companyId) query.companyId = companyId;
    if (department) query.department = department;

    switch (reportType) {
      case 'expense':
        return await this.getExpenseReportData(query);
      case 'purchase':
        return await this.getPurchaseReportData(query);
      case 'gst':
        return await this.getGSTReportData(query);
      case 'cashflow':
        return await this.getCashFlowReportData(query);
      case 'vendor':
        return await this.getVendorReportData(query);
      case 'executive':
        return await this.getExecutiveReportData(query);
      default:
        return await this.getExpenseReportData(query);
    }
  }

  /**
   * Get expense report data
   */
  async getExpenseReportData(query) {
    const expenses = await Expense.find(query)
      .populate('category', 'name')
      .sort({ date: -1 })
      .lean();

    const byCategory = await Expense.aggregate([
      { $match: query },
      { $group: { _id: '$category', total: { $sum: '$amount' }, count: { $sum: 1 } } },
      { $lookup: { from: 'expensecategories', localField: '_id', foreignField: '_id', as: 'cat' } },
      { $unwind: '$cat' },
      { $project: { name: '$cat.name', total: 1, count: 1 } },
      { $sort: { total: -1 } },
    ]);

    const byMonth = await Expense.aggregate([
      { $match: query },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$date' } },
          total: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    return {
      expenses,
      summary: {
        total: expenses.reduce((sum, e) => sum + e.amount, 0),
        count: expenses.length,
        avgAmount: expenses.length ? expenses.reduce((sum, e) => sum + e.amount, 0) / expenses.length : 0,
      },
      byCategory,
      byMonth,
    };
  }

  /**
   * Get purchase report data
   */
  async getPurchaseReportData(query) {
    const purchases = await PurchaseRequest.find(query)
      .populate('requestedBy', 'name')
      .populate('vendorId', 'name')
      .sort({ createdAt: -1 })
      .lean();

    const byStatus = await PurchaseRequest.aggregate([
      { $match: query },
      { $group: { _id: '$status', total: { $sum: '$totalAmount' }, count: { $sum: 1 } } },
    ]);

    const byDepartment = await PurchaseRequest.aggregate([
      { $match: query },
      { $group: { _id: '$department', total: { $sum: '$totalAmount' }, count: { $sum: 1 } } },
      { $sort: { total: -1 } },
    ]);

    return {
      purchases,
      summary: {
        total: purchases.reduce((sum, p) => sum + (p.totalAmount || 0), 0),
        count: purchases.length,
        avgAmount: purchases.length ? purchases.reduce((sum, p) => sum + (p.totalAmount || 0), 0) / purchases.length : 0,
      },
      byStatus,
      byDepartment,
    };
  }

  /**
   * Get GST report data
   */
  async getGSTReportData(query) {
    const expenses = await Expense.find({ ...query, gstRate: { $exists: true } })
      .lean();

    const byRate = await Expense.aggregate([
      { $match: { ...query, gstRate: { $exists: true } } },
      { $group: { _id: '$gstRate', taxableAmount: { $sum: '$amount' }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);

    const totalTaxable = expenses.reduce((sum, e) => sum + e.amount, 0);
    const totalGST = expenses.reduce((sum, e) => sum + (e.amount * (e.gstRate / 100)), 0);

    return {
      expenses,
      summary: {
        totalTaxable,
        totalGST,
        totalWithGST: totalTaxable + totalGST,
        count: expenses.length,
      },
      byRate,
    };
  }

  /**
   * Get cash flow report data
   */
  async getCashFlowReportData(query) {
    const expenses = await Expense.aggregate([
      { $match: query },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$date' } },
          outflow: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    return {
      cashFlow: expenses.map(e => ({
        month: e._id,
        inflow: 0, // Would come from income/sales
        outflow: e.outflow,
        net: -e.outflow,
        count: e.count,
      })),
      summary: {
        totalOutflow: expenses.reduce((sum, e) => sum + e.outflow, 0),
        avgMonthlyOutflow: expenses.length ? expenses.reduce((sum, e) => sum + e.outflow, 0) / expenses.length : 0,
      },
    };
  }

  /**
   * Get vendor report data
   */
  async getVendorReportData(query) {
    const expenses = await Expense.find(query)
      .select('paidTo amount date')
      .lean();

    const byVendor = await Expense.aggregate([
      { $match: query },
      { $group: { _id: '$paidTo', total: { $sum: '$amount' }, count: { $sum: 1 } } },
      { $sort: { total: -1 } },
      { $limit: 20 },
    ]);

    return {
      expenses,
      summary: {
        totalVendors: byVendor.length,
        topVendor: byVendor[0]?._id || 'N/A',
        topVendorAmount: byVendor[0]?.total || 0,
      },
      byVendor,
    };
  }

  /**
   * Get executive report data
   */
  async getExecutiveReportData(query) {
    const expenseData = await this.getExpenseReportData(query);
    const purchaseData = await this.getPurchaseReportData(query);

    return {
      expenses: expenseData,
      purchases: purchaseData,
      kpis: {
        totalExpenses: expenseData.summary.total,
        totalPurchases: purchaseData.summary.total,
        pendingApprovals: purchaseData.byStatus.find(s => s._id === 'Pending')?.count || 0,
        vendorCount: expenseData.byCategory.length,
      },
    };
  }

  /**
   * Export report to PDF-ready format
   */
  async exportToPDF(reportData) {
    return {
      success: true,
      format: 'pdf-ready',
      data: reportData,
      template: this.getReportTemplate(reportData.type),
    };
  }

  /**
   * Get report template
   */
  getReportTemplate(reportType) {
    const templates = {
      expense: {
        title: 'Expense Report',
        sections: ['summary', 'byCategory', 'byMonth', 'expenses'],
        charts: ['pie', 'bar'],
      },
      purchase: {
        title: 'Purchase Report',
        sections: ['summary', 'byStatus', 'byDepartment', 'purchases'],
        charts: ['bar', 'doughnut'],
      },
      gst: {
        title: 'GST Report',
        sections: ['summary', 'byRate', 'expenses'],
        charts: ['bar'],
      },
    };

    return templates[reportType] || templates.expense;
  }
}

export default new ReportAI();
export { ReportAI };
