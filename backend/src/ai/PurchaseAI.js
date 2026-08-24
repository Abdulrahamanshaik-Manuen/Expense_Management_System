/**
 * Purchase Request AI Module
 * Analyze purchase requests, suggest approvals, risk assessment
 */

import aiService from './AiService.js';
import { PromptBuilder } from './prompts/PromptBuilder.js';
import { ResponseParser } from './ResponseParser.js';
import { AIValidator } from './validators/AIValidator.js';
import PurchaseRequest from '../models/PurchaseRequest.js';
import Expense from '../models/Expense.js';

class PurchaseAI {
  /**
   * Analyze purchase request
   */
  async analyzePurchaseRequest(requestData, options = {}) {
    try {
      // Get budget info
      const budget = options.budget || await this.getBudgetInfo(requestData.department);

      // Get historical purchases
      const history = options.history || await this.getPurchaseHistory(requestData.category);

      const { systemPrompt, userPrompt, schema } = 
        PromptBuilder.purchaseAnalysis(requestData, budget, history);

      const result = await aiService.generateJSON(userPrompt, {
        systemPrompt,
        jsonSchema: schema,
      });

      const parsed = ResponseParser.parseJSON(result.data);
      const validation = AIValidator.validatePurchaseAnalysis(parsed);

      return {
        success: validation.valid,
        recommendation: parsed?.recommendation || 'REVIEW',
        confidence: parsed?.confidence || 0.5,
        riskLevel: parsed?.riskLevel || 'MEDIUM',
        budgetImpact: parsed?.budgetImpact || {},
        reasons: parsed?.reasons || [],
        alternativeVendors: parsed?.alternativeVendors || [],
        savingsOpportunity: parsed?.savingsOpportunity || {},
        approvalChain: parsed?.approvalChain || [],
        complianceChecks: parsed?.complianceChecks || [],
        warnings: validation.warnings,
      };
    } catch (error) {
      console.error('Purchase analysis error:', error);
      return {
        success: false,
        error: error.message,
        recommendation: 'REVIEW',
        confidence: 0,
        riskLevel: 'MEDIUM',
      };
    }
  }

  /**
   * Get budget info for department
   */
  async getBudgetInfo(department) {
    try {
      // Get total spent this month
      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      startOfMonth.setHours(0, 0, 0, 0);

      const expenses = await Expense.aggregate([
        { $match: { department, date: { $gte: startOfMonth } } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]);

      const spent = expenses[0]?.total || 0;
      const allocated = 100000; // Default, should come from settings

      return {
        allocated,
        spent,
        remaining: allocated - spent,
      };
    } catch (error) {
      return { allocated: 100000, spent: 0, remaining: 100000 };
    }
  }

  /**
   * Get purchase history
   */
  async getPurchaseHistory(category, limit = 10) {
    try {
      const purchases = await PurchaseRequest.find({
        status: { $in: ['Approved', 'Completed', 'Rejected'] },
        ...(category && { category }),
      })
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean();

      return purchases.map(p => ({
        description: p.description,
        amount: p.totalAmount,
        status: p.status,
        date: p.createdAt,
      }));
    } catch (error) {
      return [];
    }
  }

  /**
   * Find better vendor alternatives
   */
  async findAlternativeVendors(requestData) {
    try {
      // This would use vendor database to find alternatives
      const alternatives = [
        { name: 'Generic Supplier A', rating: 4.2, avgPrice: requestData.amount * 0.95 },
        { name: 'Bulk Vendor Co', rating: 4.5, avgPrice: requestData.amount * 0.92 },
      ];

      return {
        found: alternatives.length > 0,
        alternatives: alternatives.filter(a => a.avgPrice < requestData.amount),
        estimatedSavings: alternatives.length > 0 ? 
          Math.max(...alternatives.map(a => requestData.amount - a.avgPrice)) : 0,
      };
    } catch (error) {
      return { found: false, alternatives: [], estimatedSavings: 0 };
    }
  }

  /**
   * Process complete purchase request
   */
  async processPurchaseRequest(requestId, options = {}) {
    try {
      const purchaseRequest = options.request || 
        await PurchaseRequest.findById(requestId);

      if (!purchaseRequest) {
        return { success: false, error: 'Purchase request not found' };
      }

      const requestData = {
        description: purchaseRequest.description,
        amount: purchaseRequest.totalAmount,
        department: purchaseRequest.department,
        requestedBy: purchaseRequest.requestedBy?.name || 'Unknown',
        urgency: purchaseRequest.urgency || 'Normal',
        justification: purchaseRequest.justification,
      };

      // Run analysis and alternatives in parallel
      const [analysis, alternatives] = await Promise.all([
        this.analyzePurchaseRequest(requestData, options),
        this.findAlternativeVendors(requestData),
      ]);

      return {
        success: true,
        request: purchaseRequest,
        analysis,
        alternatives,
        nextSteps: this.determineNextSteps(analysis),
      };
    } catch (error) {
      console.error('Purchase request processing error:', error);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Determine next steps based on analysis
   */
  determineNextSteps(analysis) {
    const steps = [];

    if (analysis.recommendation === 'APPROVE') {
      steps.push({
        action: 'approve',
        description: 'Ready for approval',
        users: ['manager'],
      });
    } else if (analysis.recommendation === 'REJECT') {
      steps.push({
        action: 'reject',
        description: 'Review rejection reasons',
        users: ['requester'],
      });
    } else {
      steps.push({
        action: 'review',
        description: 'Manual review required',
        users: ['manager', 'finance'],
      });
    }

    if (analysis.alternativeVendors?.length > 0) {
      steps.push({
        action: 'compare_vendors',
        description: 'Compare vendor quotes',
        users: ['requester'],
      });
    }

    if (analysis.riskLevel === 'HIGH') {
      steps.push({
        action: 'escalate',
        description: 'Escalate to finance head',
        users: ['finance_head'],
      });
    }

    return steps;
  }

  /**
   * Generate approval workflow
   */
  async generateApprovalWorkflow(requestData, analysis) {
    const workflow = {
      levels: [],
    };

    // Based on amount and risk
    if (requestData.amount > 500000) { // > 5 Lakhs
      workflow.levels.push(
        { level: 1, role: 'Manager', limit: 100000 },
        { level: 2, role: 'Finance Manager', limit: 500000 },
        { level: 3, role: 'CFO', limit: null }
      );
    } else if (requestData.amount > 100000) { // > 1 Lakh
      workflow.levels.push(
        { level: 1, role: 'Manager', limit: 100000 },
        { level: 2, role: 'Finance Manager', limit: null }
      );
    } else {
      workflow.levels.push(
        { level: 1, role: 'Manager', limit: null }
      );
    }

    if (analysis.riskLevel === 'HIGH') {
      workflow.levels.push({
        level: workflow.levels.length + 1,
        role: 'Internal Audit',
        reason: 'High risk flagged',
      });
    }

    return workflow;
  }
}

export default new PurchaseAI();
export { PurchaseAI };
