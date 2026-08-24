/**
 * Invoice AI Module
 * Extract data, validate GST, detect duplicates, fraud detection
 */

import aiService from './AiService.js';
import { PromptBuilder } from './prompts/PromptBuilder.js';
import { ResponseParser } from './ResponseParser.js';
import { AIValidator } from './validators/AIValidator.js';
import Invoice from '../models/Invoice.js';

class InvoiceAI {
  /**
   * Extract data from invoice text
   */
  async extractInvoiceData(invoiceText, options = {}) {
    try {
      // Sanitize input
      const sanitizedText = AIValidator.sanitize(invoiceText).slice(0, 50000);

      const { systemPrompt, userPrompt, schema } = 
        PromptBuilder.invoiceExtraction();

      const result = await aiService.generateJSON(userPrompt.replace('${invoiceText}', sanitizedText), {
        systemPrompt,
        jsonSchema: schema,
        maxTokens: 4096,
      });

      const parsed = ResponseParser.parseJSON(result.data);

      // Post-process parsed data
      if (parsed) {
        parsed.amount = ResponseParser.parseIndianAmount(parsed.amount || parsed.totalAmount);
        parsed.taxableAmount = ResponseParser.parseIndianAmount(parsed.taxableAmount);
        parsed.cgst = ResponseParser.parseIndianAmount(parsed.cgst || 0);
        parsed.sgst = ResponseParser.parseIndianAmount(parsed.sgst || 0);
        parsed.igst = ResponseParser.parseIndianAmount(parsed.igst || 0);
        parsed.totalAmount = ResponseParser.parseIndianAmount(parsed.totalAmount);

        if (parsed.lineItems) {
          parsed.lineItems = parsed.lineItems.map(item => ({
            ...item,
            quantity: parseFloat(item.quantity) || 1,
            rate: ResponseParser.parseIndianAmount(item.rate),
            amount: ResponseParser.parseIndianAmount(item.amount),
          }));
        }
      }

      // Validate result
      const validation = AIValidator.validateInvoice(parsed);

      return {
        success: validation.valid,
        data: parsed,
        warnings: validation.warnings,
        errors: validation.errors,
        confidence: result.usage ? 1 : 0,
      };
    } catch (error) {
      console.error('Invoice extraction error:', error);
      return {
        success: false,
        error: error.message,
        data: null,
      };
    }
  }

  /**
   * Validate extracted invoice data
   */
  async validateInvoice(invoiceData) {
    try {
      const { systemPrompt, userPrompt, schema } = 
        PromptBuilder.invoiceValidation(invoiceData);

      const result = await aiService.generateJSON(userPrompt, {
        systemPrompt,
        jsonSchema: schema,
      });

      const parsed = ResponseParser.parseJSON(result.data);

      // Additional manual validations
      const manualValidations = [
        {
          check: 'gstin_format',
          passed: !invoiceData.gstin || AIValidator.validateGSTIN(invoiceData.gstin),
          message: invoiceData.gstin ? 'Valid GSTIN' : 'GSTIN not provided',
        },
        {
          check: 'pan_format',
          passed: !invoiceData.pan || AIValidator.validatePAN(invoiceData.pan),
          message: invoiceData.pan ? 'Valid PAN' : 'PAN not provided',
        },
        {
          check: 'amount_positive',
          passed: invoiceData.totalAmount > 0,
          message: 'Total amount must be positive',
        },
        {
          check: 'date_valid',
          passed: !!invoiceData.invoiceDate,
          message: invoiceData.invoiceDate ? 'Valid date' : 'Invoice date missing',
        },
      ];

      const allValidations = [
        ...manualValidations,
        ...(parsed?.validations || []),
      ];

      const isValid = allValidations.every(v => v.passed);

      return {
        success: true,
        isValid,
        validations: allValidations,
        warnings: parsed?.warnings || [],
        fraudIndicators: parsed?.fraudIndicators || [],
        confidence: parsed?.confidence || 0.8,
      };
    } catch (error) {
      console.error('Invoice validation error:', error);
      return {
        success: false,
        error: error.message,
        isValid: false,
      };
    }
  }

  /**
   * Detect duplicate invoices
   */
  async detectDuplicate(invoiceData) {
    try {
      const duplicates = [];

      // Check by invoice number and vendor
      if (invoiceData.invoiceNumber && invoiceData.vendorName) {
        const exactMatch = await Invoice.findOne({
          invoiceNumber: invoiceData.invoiceNumber,
          'vendor.name': { $regex: new RegExp(invoiceData.vendorName, 'i') },
        });

        if (exactMatch) {
          duplicates.push({
            invoice: exactMatch,
            matchType: 'exact',
            similarity: 1.0,
          });
        }
      }

      // Check by amount and approximate date
      if (invoiceData.totalAmount) {
        const similarInvoices = await Invoice.find({
          totalAmount: {
            $gte: invoiceData.totalAmount * 0.95,
            $lte: invoiceData.totalAmount * 1.05,
          },
          invoiceDate: {
            $gte: new Date(new Date(invoiceData.invoiceDate).getTime() - 30 * 24 * 60 * 60 * 1000),
            $lte: new Date(new Date(invoiceData.invoiceDate).getTime() + 30 * 24 * 60 * 60 * 1000),
          },
        }).limit(5);

        for (const inv of similarInvoices) {
          if (!duplicates.find(d => d.invoice._id.equals(inv._id))) {
            duplicates.push({
              invoice: inv,
              matchType: 'similar_amount_date',
              similarity: 0.7,
            });
          }
        }
      }

      // AI-powered similarity check
      if (duplicates.length === 0 && invoiceData.lineItems?.length > 0) {
        const { systemPrompt, userPrompt, schema } = 
          PromptBuilder.fraudDetection(
            { description: invoiceData.lineItems.map(i => i.description).join(', '), ...invoiceData },
            ['Similar invoice pattern detected']
          );

        const result = await aiService.generateJSON(userPrompt, { systemPrompt, jsonSchema: schema });
        const parsed = ResponseParser.parseJSON(result.data);

        return {
          isDuplicate: false,
          confidence: parsed?.confidence || 0,
          duplicateScore: 0,
          duplicates: [],
          aiAnalysis: parsed,
        };
      }

      return {
        isDuplicate: duplicates.length > 0,
        confidence: duplicates.length > 0 ? 0.95 : 0,
        duplicateScore: duplicates.length > 0 ? 
          duplicates.reduce((max, d) => Math.max(max, d.similarity), 0) : 0,
        duplicates,
      };
    } catch (error) {
      console.error('Duplicate detection error:', error);
      return {
        isDuplicate: false,
        confidence: 0,
        duplicateScore: 0,
        duplicates: [],
      };
    }
  }

  /**
   * Detect fake invoice indicators
   */
  async detectFakeInvoice(invoiceData) {
    try {
      const fraudIndicators = [];

      // Check GSTIN validity
      if (invoiceData.gstin && !AIValidator.validateGSTIN(invoiceData.gstin)) {
        fraudIndicators.push({
          type: 'invalid_gstin',
          severity: 'high',
          description: 'GSTIN format is invalid',
        });
      }

      // Check for round amounts (suspicious)
      if (invoiceData.totalAmount && invoiceData.totalAmount % 100 === 0 && invoiceData.totalAmount > 10000) {
        fraudIndicators.push({
          type: 'round_amount',
          severity: 'medium',
          description: 'Suspicious round amount',
        });
      }

      // Check date validity
      if (invoiceData.invoiceDate) {
        const invoiceDate = new Date(invoiceData.invoiceDate);
        const today = new Date();
        if (invoiceDate > today) {
          fraudIndicators.push({
            type: 'future_date',
            severity: 'high',
            description: 'Invoice date is in the future',
          });
        }
        if (invoiceDate < new Date(today.getFullYear(), today.getMonth() - 6)) {
          fraudIndicators.push({
            type: 'old_date',
            severity: 'low',
            description: 'Invoice is older than 6 months',
          });
        }
      }

      // Check for missing critical fields
      if (!invoiceData.gstin) {
        fraudIndicators.push({
          type: 'missing_gstin',
          severity: 'medium',
          description: 'GSTIN not provided',
        });
      }

      if (!invoiceData.vendorName) {
        fraudIndicators.push({
          type: 'missing_vendor',
          severity: 'high',
          description: 'Vendor name missing',
        });
      }

      // Calculate fraud score
      const fraudScore = fraudIndicators.reduce((score, indicator) => {
        switch (indicator.severity) {
          case 'high': return score + 0.4;
          case 'medium': return score + 0.2;
          case 'low': return score + 0.1;
          default: return score;
        }
      }, 0);

      return {
        isSuspicious: fraudIndicators.some(i => i.severity === 'high'),
        fraudScore: Math.min(fraudScore, 1),
        riskLevel: fraudScore > 0.6 ? 'HIGH' : fraudScore > 0.3 ? 'MEDIUM' : 'LOW',
        fraudIndicators,
        requiresManualReview: fraudScore > 0.3,
      };
    } catch (error) {
      console.error('Fake invoice detection error:', error);
      return {
        isSuspicious: false,
        fraudScore: 0,
        riskLevel: 'LOW',
        fraudIndicators: [],
        requiresManualReview: false,
      };
    }
  }

  /**
   * Complete invoice processing
   */
  async processInvoice(invoiceText, options = {}) {
    try {
      // Extract data
      const extraction = await this.extractInvoiceData(invoiceText, options);
      
      if (!extraction.success || !extraction.data) {
        return {
          success: false,
          error: extraction.error || 'Failed to extract invoice data',
        };
      }

      // Run validations in parallel
      const [validation, duplicateCheck, fakeCheck] = await Promise.all([
        this.validateInvoice(extraction.data),
        this.detectDuplicate(extraction.data),
        this.detectFakeInvoice(extraction.data),
      ]);

      // Determine overall status
      const status = {
        extracted: true,
        isValid: validation.isValid,
        isDuplicate: duplicateCheck.isDuplicate,
        isSuspicious: fakeCheck.isSuspicious,
        requiresReview: !validation.isValid || duplicateCheck.isDuplicate || fakeCheck.requiresManualReview,
      };

      return {
        success: true,
        extraction: extraction.data,
        validation,
        duplicateCheck,
        fakeCheck,
        status,
        processingMetadata: {
          processedAt: new Date().toISOString(),
          confidence: extraction.confidence,
        },
      };
    } catch (error) {
      console.error('Invoice processing error:', error);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Calculate GST breakdown
   */
  calculateGST(amount, rate, type = 'sgst_cgst') {
    const totalTax = amount * (rate / 100);
    
    if (type === 'sgst_cgst') {
      return {
        cgst: totalTax / 2,
        sgst: totalTax / 2,
        igst: 0,
        totalTax,
      };
    } else {
      return {
        cgst: 0,
        sgst: 0,
        igst: totalTax,
        totalTax,
      };
    }
  }

  /**
   * Validate GST calculation
   */
  validateGSTCalculation(invoice) {
    const taxableAmount = invoice.taxableAmount || 0;
    const cgst = invoice.cgst || 0;
    const sgst = invoice.sgst || 0;
    const igst = invoice.igst || 0;
    const totalAmount = invoice.totalAmount || 0;

    const calculatedTotal = taxableAmount + cgst + sgst + igst;
    const difference = Math.abs(calculatedTotal - totalAmount);

    const isValid = difference <= 1; // Allow 1 rupee rounding

    return {
      isValid,
      difference,
      calculatedTotal,
      providedTotal: totalAmount,
      message: isValid ? 'GST calculation is correct' : `Mismatch of ₹${difference.toFixed(2)}`,
    };
  }
}

export default new InvoiceAI();
export { InvoiceAI };
