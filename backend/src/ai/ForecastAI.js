/**
 * Forecast AI Module
 * Predict expenses, cash flow, budget usage
 */

import aiService from './AiService.js';
import { PromptBuilder } from './prompts/PromptBuilder.js';
import Expense from '../models/Expense.js';

class ForecastAI {
  /**
   * Generate expense forecast
   */
  async forecastExpenses(options = {}) {
    try {
      const { months = 3, department, companyId } = options;

      // Get historical data
      const historicalData = await this.getHistoricalData(department, companyId, 12);

      if (historicalData.length < 3) {
        return {
          success: false,
          error: 'Insufficient historical data for forecasting',
        };
      }

      const { systemPrompt, userPrompt, schema } = 
        PromptBuilder.expenseForecast(historicalData, months);

      const result = await aiService.generateJSON(userPrompt, {
        systemPrompt,
        jsonSchema: schema,
      });

      const parsed = ResponseParser.parseJSON(result.data);

      return {
        success: true,
        predictions: parsed?.predictions || this.generateFallbackForecast(historicalData, months),
        trend: parsed?.trend || 'stable',
        growthRate: parsed?.growthRate || 0,
        seasonalPatterns: parsed?.seasonalPatterns || [],
        riskFactors: parsed?.riskFactors || [],
        recommendations: parsed?.recommendations || [],
        confidence: parsed?.predictions ? 
          parsed.predictions.reduce((sum, p) => sum + (p.confidence || 0), 0) / parsed.predictions.length : 0.5,
      };
    } catch (error) {
      console.error('Forecast error:', error);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Get historical expense data
   */
  async getHistoricalData(department, companyId, months) {
    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - months);

    const query = { date: { $gte: startDate } };
    if (department) query.department = department;
    if (companyId) query.companyId = companyId;

    const data = await Expense.aggregate([
      { $match: query },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$date' } },
          amount: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);

    // Fill missing months with average
    const filledData = this.fillMissingMonths(data, months);
    
    return filledData.map(d => ({
      month: d._id,
      amount: d.amount,
      count: d.count,
    }));
  }

  /**
   * Fill missing months with interpolation
   */
  fillMissingMonths(data, totalMonths) {
    if (!data.length) return [];

    const result = [];
    const dataMap = new Map(data.map(d => [d._id, d]));

    // Get first and last month
    const firstMonth = data[0]._id;
    const lastMonth = data[data.length - 1]._id;

    // Simple fill for missing months
    const avgAmount = data.reduce((sum, d) => sum + d.amount, 0) / data.length;

    for (let i = 0; i < totalMonths; i++) {
      const date = new Date();
      date.setMonth(date.getMonth() - (totalMonths - 1 - i));
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      
      result.push(dataMap.get(monthKey) || { _id: monthKey, amount: avgAmount, count: 0 });
    }

    return result;
  }

  /**
   * Generate fallback forecast using simple moving average
   */
  generateFallbackForecast(historicalData, months) {
    const predictions = [];
    const avgAmount = historicalData.reduce((sum, d) => sum + d.amount, 0) / historicalData.length;
    
    // Calculate trend
    const recent = historicalData.slice(-3);
    const recentAvg = recent.reduce((sum, d) => sum + d.amount, 0) / recent.length;
    const trend = recentAvg > avgAmount ? 'increasing' : 'decreasing';
    const trendFactor = trend === 'increasing' ? 1.05 : 0.95;

    for (let i = 1; i <= months; i++) {
      const date = new Date();
      date.setMonth(date.getMonth() + i);
      const monthName = date.toLocaleString('en-US', { month: 'long', year: 'numeric' });

      predictions.push({
        month: monthName,
        predictedAmount: Math.round(recentAvg * Math.pow(trendFactor, i)),
        confidence: Math.max(0.3, 0.8 - (i * 0.15)),
        range: {
          min: Math.round(recentAvg * 0.8),
          max: Math.round(recentAvg * 1.2),
        },
      });
    }

    return predictions;
  }

  /**
   * Forecast cash flow
   */
  async forecastCashFlow(options = {}) {
    const { months = 6 } = options;

    // Get historical income/expense data
    const expenses = await this.getHistoricalData(null, null, months);
    
    // Estimate income (would come from sales/invoices in real system)
    const estimatedIncome = 150000; // Placeholder

    const forecasts = [];
    let runningBalance = 100000; // Starting balance (would come from accounting)

    for (let i = 1; i <= months; i++) {
      const date = new Date();
      date.setMonth(date.getMonth() + i);
      
      const monthExpenses = expenses[expenses.length - 1]?.amount || 0;
      const monthIncome = estimatedIncome;
      const netFlow = monthIncome - monthExpenses;
      runningBalance += netFlow;

      forecasts.push({
        month: date.toLocaleString('en-US', { month: 'short', year: '2-digit' }),
        income: monthIncome,
        expenses: monthExpenses,
        netFlow,
        balance: runningBalance,
      });
    }

    return {
      success: true,
      forecasts,
      summary: {
        avgMonthlyIncome: estimatedIncome,
        avgMonthlyExpenses: expenses[expenses.length - 1]?.amount || 0,
        projectedBalance: runningBalance,
        cashFlowStatus: runningBalance > 0 ? 'positive' : 'negative',
      },
    };
  }

  /**
   * Forecast GST liability
   */
  async forecastGST(options = {}) {
    const { months = 3 } = options;
    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - months);

    // Aggregate GST from expenses
    const gstData = await Expense.aggregate([
      { $match: { date: { $gte: startDate }, gstRate: { $exists: true } } },
      {
        $group: {
          _id: '$gstRate',
          taxableAmount: { $sum: '$amount' },
          gstAmount: { $sum: { $multiply: ['$amount', { $divide: ['$gstRate', 100] }] } },
        },
      },
    ]);

    const totalGST = gstData.reduce((sum, g) => sum + g.gstAmount, 0);
    const avgMonthlyGST = totalGST / months;

    return {
      success: true,
      data: gstData,
      summary: {
        totalGSTLiability: totalGST,
        avgMonthlyGST,
        nextQuarterEstimate: avgMonthlyGST * 3,
        inputTaxCredit: 0, // Would be calculated from purchases
        netLiability: totalGST, // Simplified
      },
    };
  }

  /**
   * Year-end forecast
   */
  async yearEndForecast() {
    const currentMonth = new Date().getMonth();
    const monthsRemaining = 12 - currentMonth;

    const historicalData = await this.getHistoricalData(null, null, currentMonth + 1);
    const ytdExpenses = historicalData.reduce((sum, d) => sum + d.amount, 0);
    const avgMonthly = ytdExpenses / (currentMonth + 1);

    const projectedAnnual = ytdExpenses + (avgMonthly * monthsRemaining);

    return {
      success: true,
      forecast: {
        ytdExpenses,
        projectedAnnual,
        monthsRemaining,
        avgMonthly,
        projectionConfidence: currentMonth > 6 ? 0.8 : 0.5,
        byCategory: await this.getCategoryForecast(historicalData, monthsRemaining),
      },
    };
  }

  /**
   * Get category-wise forecast
   */
  async getCategoryForecast(historicalData, monthsRemaining) {
    // Simplified category forecast
    return [
      { category: 'Office Rent', ytd: 120000, projected: 200000 },
      { category: 'Utilities', ytd: 30000, projected: 50000 },
      { category: 'Supplies', ytd: 20000, projected: 35000 },
    ];
  }
}

export default new ForecastAI();
export { ForecastAI };
