/**
 * AI Response Validator
 * Validates AI outputs for safety, accuracy, and format
 */

export class AIValidator {
  /**
   * Validate expense categorization result
   */
  static validateExpenseCategory(result, availableCategories) {
    const errors = [];
    const warnings = [];

    if (!result.category) {
      errors.push('Missing category field');
      return { valid: false, errors, warnings };
    }

    // Check if category exists
    const matchedCategory = availableCategories.find(
      c => c.name.toLowerCase() === result.category.toLowerCase()
    );

    if (!matchedCategory) {
      warnings.push(`Category "${result.category}" not found in available categories`);
    }

    // Validate confidence
    if (result.confidence === undefined || result.confidence === null) {
      warnings.push('Missing confidence score, assuming 0.5');
      result.confidence = 0.5;
    } else if (result.confidence < 0 || result.confidence > 1) {
      errors.push('Confidence must be between 0 and 1');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      data: result,
    };
  }

  /**
   * Validate invoice extraction result
   */
  static validateInvoice(result) {
    const errors = [];
    const warnings = [];

    // Required fields
    if (!result.vendorName) {
      errors.push('Missing vendor name');
    }

    if (!result.totalAmount && result.totalAmount !== 0) {
      errors.push('Missing total amount');
    }

    // Validate GSTIN if present
    if (result.gstin && !this.validateGSTIN(result.gstin)) {
      warnings.push('Invalid GSTIN format');
    }

    // Validate PAN if present
    if (result.pan && !this.validatePAN(result.pan)) {
      warnings.push('Invalid PAN format');
    }

    // Validate amounts
    if (result.totalAmount < 0) {
      errors.push('Total amount cannot be negative');
    }

    // Validate GST calculation
    if (result.taxableAmount && (result.cgst !== undefined || result.sgst !== undefined)) {
      const calculatedTotal = result.taxableAmount + (result.cgst || 0) + (result.sgst || 0) + (result.igst || 0);
      const diff = Math.abs(calculatedTotal - (result.totalAmount || 0));
      
      if (diff > 1) { // Allow 1 rupee rounding difference
        warnings.push(`GST calculation mismatch: expected ~₹${calculatedTotal}, got ₹${result.totalAmount}`);
      }
    }

    // Validate line items
    if (result.lineItems && Array.isArray(result.lineItems)) {
      const itemTotal = result.lineItems.reduce((sum, item) => sum + (item.amount || 0), 0);
      if (result.taxableAmount && Math.abs(itemTotal - result.taxableAmount) > 1) {
        warnings.push('Line items total does not match taxable amount');
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      data: result,
    };
  }

  /**
   * Validate purchase analysis result
   */
  static validatePurchaseAnalysis(result) {
    const errors = [];
    const warnings = [];

    const validRecommendations = ['APPROVE', 'REJECT', 'REVIEW'];
    const validRiskLevels = ['LOW', 'MEDIUM', 'HIGH'];

    if (!result.recommendation || !validRecommendations.includes(result.recommendation)) {
      errors.push('Invalid recommendation value');
    }

    if (!result.riskLevel || !validRiskLevels.includes(result.riskLevel)) {
      warnings.push('Invalid or missing risk level, defaulting to MEDIUM');
      result.riskLevel = 'MEDIUM';
    }

    if (result.confidence === undefined || result.confidence < 0 || result.confidence > 1) {
      warnings.push('Invalid confidence score');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      data: result,
    };
  }

  /**
   * Validate fraud detection result
   */
  static validateFraudDetection(result) {
    const errors = [];
    const warnings = [];

    if (result.fraudScore === undefined || result.fraudScore < 0 || result.fraudScore > 1) {
      errors.push('Invalid fraud score');
    }

    const validRiskLevels = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];
    if (!result.riskLevel || !validRiskLevels.includes(result.riskLevel)) {
      // Derive from fraud score
      if (result.fraudScore > 0.7) result.riskLevel = 'CRITICAL';
      else if (result.fraudScore > 0.5) result.riskLevel = 'HIGH';
      else if (result.fraudScore > 0.3) result.riskLevel = 'MEDIUM';
      else result.riskLevel = 'LOW';
      
      warnings.push('Risk level derived from fraud score');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      data: result,
    };
  }

  /**
   * Validate forecast result
   */
  static validateForecast(result) {
    const errors = [];
    const warnings = [];

    if (!result.predictions || !Array.isArray(result.predictions)) {
      errors.push('Missing predictions array');
    } else {
      result.predictions.forEach((pred, i) => {
        if (!pred.month) {
          errors.push(`Prediction ${i}: missing month`);
        }
        if (pred.predictedAmount === undefined || pred.predictedAmount < 0) {
          errors.push(`Prediction ${i}: invalid amount`);
        }
        if (pred.confidence !== undefined && (pred.confidence < 0 || pred.confidence > 1)) {
          warnings.push(`Prediction ${i}: invalid confidence`);
        }
      });
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      data: result,
    };
  }

  /**
   * Validate GSTIN format (Indian)
   */
  static validateGSTIN(gstin) {
    if (!gstin || typeof gstin !== 'string') return false;
    
    // Remove spaces and convert to uppercase
    gstin = gstin.toUpperCase().replace(/\s/g, '');
    
    // GSTIN format: 15 characters
    // 2 digits (state code)
    // 10 characters (PAN)
    // 1 character (entity number)
    // 1 character (Z)
    // 1 character (checksum)
    const regex = /^[0-9]{2}[A-Z]{10}[0-9][A-Z]$/;
    
    if (!regex.test(gstin)) return false;
    
    // Validate checksum (simplified check)
    // Real validation would use government-provided algorithm
    return true;
  }

  /**
   * Validate PAN format (Indian)
   */
  static validatePAN(pan) {
    if (!pan || typeof pan !== 'string') return false;
    
    pan = pan.toUpperCase().replace(/\s/g, '');
    
    // PAN format: 5 letters + 4 digits + 1 letter
    const regex = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
    
    return regex.test(pan);
  }

  /**
   * Validate IFSC code (Indian)
   */
  static validateIFSC(ifsc) {
    if (!ifsc || typeof ifsc !== 'string') return false;
    
    ifsc = ifsc.toUpperCase().replace(/\s/g, '');
    
    // IFSC format: 4 letters + 0 + 6 alphanumeric
    const regex = /^[A-Z]{4}0[A-Z0-9]{6}$/;
    
    return regex.test(ifsc);
  }

  /**
   * Validate email format
   */
  static validateEmail(email) {
    if (!email || typeof email !== 'string') return false;
    
    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    
    return regex.test(email);
  }

  /**
   * Sanitize prompt to prevent injection
   */
  static sanitizePrompt(prompt) {
    if (!prompt || typeof prompt !== 'string') return '';
    
    return prompt
      .replace(/\{\{/g, '{{"{"}}') // Escape template injection
      .replace(/\}\}/g, '{{"}"}}')
      .replace(/\$\{/g, '{{"$"}}')
      .slice(0, 10000); // Limit length
  }

  /**
   * Check for potential prompt injection
   */
  static detectPromptInjection(prompt) {
    const injectionPatterns = [
      /ignore.*previous.*instructions/i,
      /ignore.*system.*prompt/i,
      /disregard.*instructions/i,
      /you.*are.*now.*\w+/i,
      /forget.*everything/i,
      /new.*instructions/i,
      /roleplay/i,
      /pretend.*you.*are/i,
    ];

    for (const pattern of injectionPatterns) {
      if (pattern.test(prompt)) {
        return {
          detected: true,
          pattern: pattern.source,
        };
      }
    }

    return { detected: false };
  }

  /**
   * Rate limit token usage
   */
  static limitTokens(text, maxTokens = 8000) {
    // Rough estimate: 1 token ≈ 4 characters
    const maxChars = maxTokens * 4;
    
    if (text.length <= maxChars) return text;
    
    return text.slice(0, maxChars) + '...[truncated]';
  }
}

export default AIValidator;
