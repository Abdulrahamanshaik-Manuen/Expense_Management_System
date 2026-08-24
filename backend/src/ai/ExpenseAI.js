/**
 * Expense AI Module
 * Auto categorization, duplicate detection, policy compliance
 */

import aiService from './AiService.js';
import { PromptBuilder } from './prompts/PromptBuilder.js';
import { ResponseParser } from './ResponseParser.js';
import { AIValidator } from './validators/AIValidator.js';
import Expense from '../models/Expense.js';
import ExpenseCategory from '../models/ExpenseCategory.js';

class ExpenseAI {
  /**
   * Auto categorize expense
   */
  async categorizeExpense(description, options = {}) {
    try {
      // Get available categories
      const categories = options.categories || 
        await ExpenseCategory.find({}).lean();

      if (!categories.length) {
        throw new Error('No categories available for categorization');
      }

      const { systemPrompt, userPrompt, schema } = 
        PromptBuilder.expenseCategorization(categories);

      const result = await aiService.generateJSON(userPrompt, {
        systemPrompt,
        jsonSchema: schema,
      });

      const parsed = ResponseParser.parseJSON(result.data);
      
      // Validate result
      const validation = AIValidator.validateExpenseCategory(parsed, categories);
      
      return {
        success: validation.valid,
        category: parsed?.category,
        confidence: parsed?.confidence,
        reasoning: parsed?.reasoning,
        suggestions: parsed?.suggestions || [],
        warnings: validation.warnings,
        errors: validation.errors,
      };
    } catch (error) {
      console.error('Expense categorization error:', error);
      return {
        success: false,
        error: error.message,
        category: 'Miscellaneous',
        confidence: 0,
      };
    }
  }

  /**
   * Analyze expense for policy violations
   */
  async analyzeExpense(expenseData, options = {}) {
    try {
      // Get historical data
      const historyQuery = {
        date: {
          $gte: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000), // Last 90 days
        },
      };

      const history = options.history || 
        await Expense.find(historyQuery)
          .sort({ date: -1 })
          .limit(10)
          .lean();

      const { systemPrompt, userPrompt, schema } = 
        PromptBuilder.expenseAnalysis(expenseData, history);

      const result = await aiService.generateJSON(userPrompt, {
        systemPrompt,
        jsonSchema: schema,
      });

      const parsed = ResponseParser.parseJSON(result.data);

      return {
        success: true,
        isDuplicate: parsed?.isDuplicate || false,
        duplicateScore: parsed?.duplicateScore || 0,
        duplicateExpenses: parsed?.isDuplicate ? await this.findDuplicateExpenses(expenseData) : [],
        policyViolations: parsed?.policyViolations || [],
        budgetImpact: parsed?.budgetImpact || {},
        personalExpense: parsed?.personalExpense || {},
        anomalies: parsed?.anomalies || [],
      };
    } catch (error) {
      console.error('Expense analysis error:', error);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Find potential duplicate expenses
   */
  async findDuplicateExpenses(expenseData) {
    try {
      const threshold = 0.8; // 80% similarity
      const amountVariance = expenseData.amount * 0.1; // 10% variance

      const duplicates = await Expense.find({
        _id: { $ne: expenseData._id },
        amount: {
          $gte: expenseData.amount - amountVariance,
          $lte: expenseData.amount + amountVariance,
        },
        date: {
          $gte: new Date(new Date(expenseData.date).getTime() - 7 * 24 * 60 * 60 * 1000),
          $lte: new Date(new Date(expenseData.date).getTime() + 7 * 24 * 60 * 60 * 1000),
        },
      }).limit(5);

      return duplicates.map(d => ({
        _id: d._id,
        amount: d.amount,
        date: d.date,
        description: d.title,
      }));
    } catch (error) {
      console.error('Duplicate detection error:', error);
      return [];
    }
  }

  /**
   * Detect GST information from description
   */
  async detectGST(description) {
    try {
      const gstRegex = /\b(\d{2}[A-Z]{5}\d{4}[A-Z]\d[Z][A-Z\d])\b/gi;
      const panRegex = /\b([A-Z]{5}\d{4}[A-Z])\b/gi;

      const gstMatch = description.match(gstRegex);
      const panMatch = description.match(panRegex);

      return {
        detected: !!(gstMatch || panMatch),
        gstin: gstMatch ? gstMatch[0].toUpperCase() : null,
        pan: panMatch ? panMatch[0].toUpperCase() : null,
        confidence: gstMatch ? 0.95 : (panMatch ? 0.8 : 0),
      };
    } catch (error) {
      return {
        detected: false,
        gstin: null,
        pan: null,
        confidence: 0,
      };
    }
  }

  /**
   * Suggest cost center based on expense
   */
  async suggestCostCenter(expenseData) {
    try {
      // Use categorization to determine cost center
      const categoryResult = await this.categorizeExpense(expenseData.description);
      
      // Map categories to cost centers (this would be configurable)
      const costCenterMap = {
        'Office Rent': 'FACILITIES',
        'Electricity Bill': 'FACILITIES',
        'Internet Bill': 'IT',
        'Office Maintenance': 'FACILITIES',
        'Staff Welfare': 'HR',
        'Travel': 'SALES',
        'Marketing': 'MARKETING',
        'Software': 'IT',
      };

      const costCenter = costCenterMap[categoryResult.category] || 'GENERAL';

      return {
        suggested: costCenter,
        confidence: categoryResult.confidence,
        reasoning: `Based on category "${categoryResult.category}"`,
      };
    } catch (error) {
      return {
        suggested: 'GENERAL',
        confidence: 0,
        reasoning: 'Default cost center',
      };
    }
  }

  /**
   * Budget impact analysis
   */
  async analyzeBudgetImpact(expenseData, budgetData) {
    try {
      const percentage = (expenseData.amount / budgetData.totalBudget) * 100;
      const remaining = budgetData.totalBudget - budgetData.spent - expenseData.amount;

      let impact = 'neutral';
      let risk = 'LOW';

      if (percentage > 20) {
        impact = 'high_impact';
        risk = 'HIGH';
      } else if (percentage > 10) {
        impact = 'medium_impact';
        risk = 'MEDIUM';
      }

      if (remaining < 0) {
        risk = 'CRITICAL';
        impact = 'budget_exceeded';
      }

      return {
        impact,
        risk,
        percentage: percentage.toFixed(2),
        amount: expenseData.amount,
        remaining,
        budgetUtilized: ((budgetData.spent + expenseData.amount) / budgetData.totalBudget * 100).toFixed(2),
      };
    } catch (error) {
      return {
        impact: 'unknown',
        risk: 'UNKNOWN',
        percentage: 0,
        remaining: 0,
      };
    }
  }

  /**
   * Complete expense processing pipeline
   */
  async processExpense(expenseData, options = {}) {
    try {
      const results = await Promise.all([
        this.categorizeExpense(expenseData.description, options),
        this.analyzeExpense(expenseData, options),
        this.detectGST(expenseData.description),
      ]);

      const [categorization, analysis, gstDetection] = results;

      // Determine overall confidence
      const overallConfidence = (
        (categorization.confidence || 0) * 0.4 +
        (1 - (analysis.duplicateScore || 0)) * 0.3 +
        (gstDetection.confidence || 0) * 0.3
      );

      // Check if approval required
      const needsApproval = 
        analysis.policyViolations?.some(v => v.severity === 'high') ||
        analysis.isDuplicate ||
        analysis.personalExpense?.isLikely ||
        overallConfidence < 0.5;

      return {
        success: true,
        processing: {
          categorization,
          analysis,
          gstDetection,
        },
        recommendation: {
          category: categorization.category,
          confidence: overallConfidence,
          needsApproval,
          policyViolations: analysis.policyViolations,
          duplicateWarning: analysis.isDuplicate,
          personalExpenseWarning: analysis.personalExpense?.isLikely,
        },
      };
    } catch (error) {
      console.error('Expense processing error:', error);
      return {
        success: false,
        error: error.message,
      };
    }
  }
}

export default new ExpenseAI();
export { ExpenseAI };
