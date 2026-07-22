/**
 * Fraud Detection AI Module
 * Detect anomalies, suspicious patterns, policy violations
 */

import aiService from './AiService.js';
import { PromptBuilder } from './prompts/PromptBuilder.js';
import Expense from '../models/Expense.js';

class FraudAI {
  /**
   * Detect fraud in expense
   */
  async detectFraud(expenseData, options = {}) {
    try {
      // Get known fraud patterns
      const patterns = await this.getFraudPatterns();

      const { systemPrompt, userPrompt, schema } = 
        PromptBuilder.fraudDetection(expenseData, patterns);

      const result = await aiService.generateJSON(userPrompt, {
        systemPrompt,
        jsonSchema: schema,
      });

      const parsed = ResponseParser.parseJSON(result.data);
      const validation = AIValidator.validateFraudDetection(parsed);

      // Additional rule-based checks
      const ruleBasedChecks = await this.runRuleBasedChecks(expenseData);

      // Combine results
      const allIndicators = [
        ...(parsed?.fraudIndicators || []),
        ...ruleBasedChecks,
      ];

      const fraudScore = this.calculateFraudScore(parsed, ruleBasedChecks);

      return {
        success: true,
        fraudScore: fraudScore.combined,
        riskLevel: fraudScore.level,
        fraudIndicators: allIndicators,
        anomalies: parsed?.anomalies || [],
        recommendations: parsed?.recommendations || this.generateRecommendations(fraudScore),
        requiresReview: parsed?.requiresReview || fraudScore.level !== 'LOW',
        aiAnalysis: parsed,
        ruleBasedChecks,
        confidence: parsed?.confidence || 0.7,
      };
    } catch (error) {
      console.error('Fraud detection error:', error);
      return {
        success: false,
        error: error.message,
        fraudScore: 0,
        riskLevel: 'UNKNOWN',
      };
    }
  }

  /**
   * Get known fraud patterns
   */
  async getFraudPatterns() {
    return [
      'Duplicate invoice numbers',
      'Round number amounts',
      'Weekend transactions',
      'After-hours submissions',
      'New vendor high value',
      'Unusual vendor combinations',
      'Same approver and submitter',
    ];
  }

  /**
   * Run rule-based fraud checks
   */
  async runRuleBasedChecks(expense) {
    const checks = [];

    // Check 1: Duplicate amount within 7 days
    const duplicates = await Expense.find({
      _id: { $ne: expense._id },
      amount: { $gte: expense.amount * 0.95, $lte: expense.amount * 1.05 },
      date: {
        $gte: new Date(new Date(expense.date).getTime() - 7 * 24 * 60 * 60 * 1000),
        $lte: new Date(new Date(expense.date).getTime() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    if (duplicates.length > 0) {
      checks.push({
        type: 'duplicate_amount',
        severity: 'high',
        description: `Found ${duplicates.length} similar expenses within 7 days`,
        weight: 0.3,
      });
    }

    // Check 2: Weekend expense
    const expenseDate = new Date(expense.date);
    const dayOfWeek = expenseDate.getDay();
    if (dayOfWeek === 0 || dayOfWeek === 6) {
      checks.push({
        type: 'weekend_expense',
        severity: 'medium',
        description: 'Expense submitted on weekend',
        weight: 0.1,
      });
    }

    // Check 3: After hours
    const hour = expenseDate.getHours();
    if (hour < 8 || hour > 20) {
      checks.push({
        type: 'after_hours',
        severity: 'low',
        description: 'Expense submitted outside business hours',
        weight: 0.05,
      });
    }

    // Check 4: Round number (suspicious)
    if (expense.amount % 100 === 0 && expense.amount > 5000) {
      checks.push({
        type: 'round_number',
        severity: 'low',
        description: 'Suspicious round number amount',
        weight: 0.05,
      });
    }

    // Check 5: High value new vendor
    if (expense.amount > 50000 && !expense.isTrustedVendor) {
      checks.push({
        type: 'high_value_new_vendor',
        severity: 'medium',
        description: 'High value expense from new/unverified vendor',
        weight: 0.2,
      });
    }

    // Check 6: Unusual category-amount combo
    const categoryThresholds = {
      'Office Maintenance': 50000,
      'Staff Welfare': 10000,
      'Miscellaneous': 5000,
    };

    if (categoryThresholds[expense.category] && expense.amount > categoryThresholds[expense.category]) {
      checks.push({
        type: 'unusual_category_amount',
        severity: 'medium',
        description: `Amount unusually high for ${expense.category}`,
        weight: 0.15,
      });
    }

    return checks;
  }

  /**
   * Calculate combined fraud score
   */
  calculateFraudScore(aiResult, ruleChecks) {
    // AI fraud score
    let aiScore = aiResult?.fraudScore || 0;

    // Rule-based score
    const ruleScore = ruleChecks.reduce((sum, check) => sum + (check.weight || 0), 0);

    // Weighted average
    const combined = (aiScore * 0.6) + (ruleScore * 0.4);

    // Determine risk level
    let level = 'LOW';
    if (combined > 0.7) level = 'CRITICAL';
    else if (combined > 0.5) level = 'HIGH';
    else if (combined > 0.3) level = 'MEDIUM';

    return { combined: Math.min(combined, 1), level, aiScore, ruleScore };
  }

  /**
   * Generate recommendations
   */
  generateRecommendations(fraudScore) {
    const recommendations = [];

    if (fraudScore.level === 'CRITICAL') {
      recommendations.push('Immediate review by finance head required');
      recommendations.push('Consider placing vendor on hold');
      recommendations.push('Verify with multiple approvers');
    } else if (fraudScore.level === 'HIGH') {
      recommendations.push('Review by manager and finance');
      recommendations.push('Request additional documentation');
      recommendations.push('Verify vendor credentials');
    } else if (fraudScore.level === 'MEDIUM') {
      recommendations.push('Standard approval process');
      recommendations.push('Cross-check with budget');
    } else {
      recommendations.push('Proceed with normal workflow');
    }

    return recommendations;
  }

  /**
   * Batch fraud scan
   */
  async batchScan(expenses, options = {}) {
    const results = [];
    let flaggedCount = 0;

    for (const expense of expenses) {
      const result = await this.detectFraud(expense, options);
      results.push({
        expenseId: expense._id,
        ...result,
      });

      if (result.requiresReview) flaggedCount++;
    }

    return {
      success: true,
      totalScanned: expenses.length,
      flaggedCount,
      flaggedPercentage: ((flaggedCount / expenses.length) * 100).toFixed(1),
      results,
      summary: {
        critical: results.filter(r => r.riskLevel === 'CRITICAL').length,
        high: results.filter(r => r.riskLevel === 'HIGH').length,
        medium: results.filter(r => r.riskLevel === 'MEDIUM').length,
        low: results.filter(r => r.riskLevel === 'LOW').length,
      },
    };
  }

  /**
   * Get fraud trends
   */
  async getFraudTrends(months = 6) {
    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - months);

    const trends = await Expense.aggregate([
      { $match: { date: { $gte: startDate }, fraudScore: { $exists: true } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$date' } },
          avgFraudScore: { $avg: '$fraudScore' },
          count: { $sum: 1 },
          flagged: { $sum: { $cond: [{ $gt: ['$fraudScore', 0.3] }, 1, 0] } },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    return {
      success: true,
      trends,
      summary: {
        avgFraudScore: trends.length ? 
          trends.reduce((sum, t) => sum + t.avgFraudScore, 0) / trends.length : 0,
        totalFlagged: trends.reduce((sum, t) => sum + t.flagged, 0),
      },
    };
  }
}

export default new FraudAI();
export { FraudAI };
