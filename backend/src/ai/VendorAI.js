/**
 * Vendor AI Module
 * Analyze vendor performance, reliability, pricing
 */

import aiService from './AiService.js';
import { PromptBuilder } from './prompts/PromptBuilder.js';
import Vendor from '../models/Vendor.js';
import PurchaseRequest from '../models/PurchaseRequest.js';
import Expense from '../models/Expense.js';

class VendorAI {
  /**
   * Analyze vendor
   */
  async analyzeVendor(vendorId, options = {}) {
    try {
      const vendor = options.vendor || await Vendor.findById(vendorId);
      
      if (!vendor) {
        return { success: false, error: 'Vendor not found' };
      }

      // Get purchase history
      const history = await this.getVendorHistory(vendorId);

      // Get expense history
      const expenses = await Expense.find({ paidTo: vendor.name })
        .sort({ date: -1 })
        .limit(20)
        .lean();

      const vendorData = {
        name: vendor.name,
        category: vendor.category,
        totalPurchases: history.reduce((sum, h) => sum + (h.amount || 0), 0),
        rating: vendor.rating || 4.0,
      };

      const { systemPrompt, userPrompt, schema } = 
        PromptBuilder.vendorAnalysis(vendorData, history);

      const result = await aiService.generateJSON(userPrompt, {
        systemPrompt,
        jsonSchema: schema,
      });

      const parsed = ResponseParser.parseJSON(result.data);

      // Calculate additional metrics
      const metrics = this.calculateVendorMetrics(history, expenses);

      return {
        success: true,
        vendor,
        analysis: {
          performanceScore: parsed?.performanceScore || metrics.performanceScore,
          reliabilityScore: parsed?.reliabilityScore || metrics.reliabilityScore,
          priceCompetitiveness: parsed?.priceCompetitiveness || metrics.priceCompetitiveness,
          deliveryPerformance: parsed?.deliveryPerformance || metrics.deliveryPerformance,
          qualityScore: parsed?.qualityScore || 4.0,
          preferredVendor: parsed?.preferredVendor || false,
          recommendations: parsed?.recommendations || [],
          alternativeVendors: parsed?.alternativeVendors || [],
          riskAssessment: parsed?.riskAssessment || metrics.riskAssessment,
        },
        metrics,
        history: history.slice(0, 10),
      };
    } catch (error) {
      console.error('Vendor analysis error:', error);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Get vendor purchase history
   */
  async getVendorHistory(vendorId) {
    const purchases = await PurchaseRequest.find({
      vendorId,
      status: { $in: ['Approved', 'Completed'] },
    })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    return purchases.map(p => ({
      description: p.description,
      amount: p.totalAmount,
      status: p.status,
      date: p.createdAt,
      deliveryDays: p.deliveryDays,
      quality: p.qualityRating,
    }));
  }

  /**
   * Calculate vendor metrics
   */
  calculateVendorMetrics(history, expenses) {
    if (!history.length) {
      return {
        performanceScore: 0,
        reliabilityScore: 0,
        priceCompetitiveness: { score: 0, vsMarket: 'unknown' },
        deliveryPerformance: { onTime: 0, avgDays: 0 },
        riskAssessment: { level: 'UNKNOWN', factors: ['No history available'] },
      };
    }

    // Calculate average amount
    const avgAmount = history.reduce((sum, h) => sum + (h.amount || 0), 0) / history.length;

    // On-time delivery
    const onTimeDeliveries = history.filter(h => h.deliveryDays <= 7).length;
    const onTimeRate = onTimeDeliveries / history.length;

    // Quality ratings
    const ratedItems = history.filter(h => h.quality);
    const avgQuality = ratedItems.length ? 
      ratedItems.reduce((sum, h) => sum + (h.quality || 0), 0) / ratedItems.length : 4;

    // Spending trends
    const recent = history.slice(0, 5);
    const older = history.slice(5, 10);
    const recentAvg = recent.reduce((sum, h) => sum + (h.amount || 0), 0) / (recent.length || 1);
    const olderAvg = older.reduce((sum, h) => sum + (h.amount || 0), 0) / (older.length || 1);
    const trend = recentAvg > olderAvg ? 'increasing' : recentAvg < olderAvg ? 'decreasing' : 'stable';

    // Determine risk
    let riskLevel = 'LOW';
    const riskFactors = [];

    if (onTimeRate < 0.7) {
      riskLevel = 'MEDIUM';
      riskFactors.push('Low on-time delivery rate');
    }
    if (avgQuality < 3) {
      riskLevel = 'MEDIUM';
      riskFactors.push('Below average quality ratings');
    }
    if (trend === 'decreasing' && history.length >= 5) {
      riskFactors.push('Decreasing purchase trend');
    }

    return {
      performanceScore: (onTimeRate * 0.4 + (avgQuality / 5) * 0.6).toFixed(2),
      reliabilityScore: onTimeRate.toFixed(2),
      priceCompetitiveness: { score: 0.75, vsMarket: 'at market' },
      deliveryPerformance: {
        onTime: (onTimeRate * 100).toFixed(0),
        avgDays: Math.round(history.reduce((sum, h) => sum + (h.deliveryDays || 5), 0) / history.length),
      },
      riskAssessment: {
        level: riskLevel,
        factors: riskFactors.length ? riskFactors : ['No risk factors identified'],
      },
    };
  }

  /**
   * Find alternative vendors
   */
  async findAlternatives(category, currentVendor, amount) {
    const alternatives = await Vendor.find({
      category,
      _id: { $ne: currentVendor._id },
    })
      .sort({ rating: -1 })
      .limit(5)
      .lean();

    return {
      found: alternatives.length > 0,
      vendors: alternatives.map(v => ({
        _id: v._id,
        name: v.name,
        rating: v.rating,
        estimatedPrice: amount * (0.9 + Math.random() * 0.2), // Placeholder
      })),
      estimatedSavings: alternatives.length ? 
        Math.max(...alternatives.map(() => amount * 0.1)) : 0,
    };
  }

  /**
   * Get vendor comparison
   */
  async compareVendors(vendorIds) {
    const vendors = await Vendor.find({ _id: { $in: vendorIds } }).lean();
    
    const comparisons = await Promise.all(
      vendors.map(async (vendor) => {
        const analysis = await this.analyzeVendor(vendor._id);
        return {
          vendor: {
            _id: vendor._id,
            name: vendor.name,
            category: vendor.category,
          },
          metrics: analysis.metrics,
          history: analysis.history?.length || 0,
        };
      })
    );

    return {
      success: true,
      comparisons,
      recommendation: this.getVendorRecommendation(comparisons),
    };
  }

  /**
   * Get best vendor recommendation
   */
  getVendorRecommendation(comparisons) {
    if (!comparisons.length) return null;

    // Score based on multiple factors
    const scored = comparisons.map(c => ({
      ...c,
      totalScore: 
        (parseFloat(c.metrics.performanceScore) * 0.3) +
        (parseFloat(c.metrics.reliabilityScore) * 0.3) +
        (c.vendor.rating || 4) * 0.2 +
        (5 - c.metrics.deliveryPerformance.avgDays) * 0.2,
    }));

    scored.sort((a, b) => b.totalScore - a.totalScore);

    return {
      recommended: scored[0].vendor,
      score: scored[0].totalScore.toFixed(2),
      alternatives: scored.slice(1, 4).map(s => s.vendor),
    };
  }

  /**
   * Generate vendor report
   */
  async generateVendorReport(vendorId, options = {}) {
    const { startDate, endDate } = options;

    const analysis = await this.analyzeVendor(vendorId);
    const history = await this.getVendorHistory(vendorId);

    const filteredHistory = history.filter(h => {
      if (startDate && new Date(h.date) < new Date(startDate)) return false;
      if (endDate && new Date(h.date) > new Date(endDate)) return false;
      return true;
    });

    const totalAmount = filteredHistory.reduce((sum, h) => sum + (h.amount || 0), 0);

    return {
      success: true,
      report: {
        vendor: analysis.vendor,
        analysis: analysis.analysis,
        period: { startDate, endDate },
        summary: {
          totalPurchases: filteredHistory.length,
          totalAmount,
          avgAmount: totalAmount / (filteredHistory.length || 1),
        },
        transactions: filteredHistory,
        generatedAt: new Date().toISOString(),
      },
    };
  }
}

export default new VendorAI();
export { VendorAI };
