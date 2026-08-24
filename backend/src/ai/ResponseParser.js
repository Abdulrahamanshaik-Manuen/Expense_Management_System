/**
 * Response Parser for AI Outputs
 * Handles JSON extraction, cleaning, and formatting
 */

export class ResponseParser {
  /**
   * Parse JSON from AI response string
   */
  static parseJSON(response) {
    if (!response) return null;

    // Try direct parse
    try {
      return JSON.parse(response);
    } catch {
      // Continue to fallback methods
    }

    // Extract from markdown code blocks
    const jsonMatch = response.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[1].trim());
      } catch {
        // Continue
      }
    }

    // Find first JSON object
    const objectMatch = response.match(/\{[\s\S]*\}/);
    if (objectMatch) {
      try {
        return JSON.parse(objectMatch[0]);
      } catch {
        // Continue
      }
    }

    // Find first JSON array
    const arrayMatch = response.match(/\[[\s\S]*\]/);
    if (arrayMatch) {
      try {
        return JSON.parse(arrayMatch[0]);
      } catch {
        // Continue
      }
    }

    return null;
  }

  /**
   * Clean response text
   */
  static cleanText(text) {
    if (!text) return '';
    
    return text
      .replace(/```json\n?/g, '')
      .replace(/```\n?/g, '')
      .replace(/\\\n/g, '\n')
      .replace(/\\"/g, '"')
      .replace(/\\'/g, "'")
      .trim();
  }

  /**
   * Extract structured data from response
   */
  static extractData(response, schema) {
    const parsed = this.parseJSON(response);
    
    if (!parsed) {
      return {
        success: false,
        data: null,
        error: 'Failed to parse JSON from response',
      };
    }

    // Validate against schema if provided
    if (schema) {
      const validation = this.validateSchema(parsed, schema);
      if (!validation.valid) {
        return {
          success: false,
          data: parsed,
          warnings: validation.errors,
        };
      }
    }

    return {
      success: true,
      data: parsed,
    };
  }

  /**
   * Validate data against schema
   */
  static validateSchema(data, schema) {
    const errors = [];

    if (schema.type && typeof data !== schema.type) {
      errors.push(`Expected type ${schema.type}, got ${typeof data}`);
    }

    if (schema.properties) {
      for (const [key, prop] of Object.entries(schema.properties)) {
        if (data[key] === undefined && schema.required?.includes(key)) {
          errors.push(`Missing required field: ${key}`);
          continue;
        }

        if (data[key] !== undefined) {
          const typeValid = this.validateType(data[key], prop);
          if (!typeValid) {
            errors.push(`Invalid type for ${key}: expected ${prop.type}`);
          }
        }
      }
    }

    if (schema.enum && !schema.enum.includes(data)) {
      errors.push(`Value must be one of: ${schema.enum.join(', ')}`);
    }

    if (schema.minimum !== undefined && data < schema.minimum) {
      errors.push(`Value must be >= ${schema.minimum}`);
    }

    if (schema.maximum !== undefined && data > schema.maximum) {
      errors.push(`Value must be <= ${schema.maximum}`);
    }

    if (schema.items && Array.isArray(data)) {
      data.forEach((item, i) => {
        const itemValid = this.validateType(item, schema.items);
        if (!itemValid) {
          errors.push(`Array item ${i} has invalid type`);
        }
      });
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Validate individual value type
   */
  static validateType(value, schema) {
    const type = typeof value;
    
    switch (schema.type) {
      case 'string':
        return type === 'string' || value === null;
      case 'number':
        return type === 'number' || (type === 'string' && !isNaN(parseFloat(value)));
      case 'boolean':
        return type === 'boolean' || value === 'true' || value === 'false';
      case 'object':
        return type === 'object' && value !== null && !Array.isArray(value);
      case 'array':
        return Array.isArray(value);
      default:
        return true;
    }
  }

  /**
   * Parse amount with Indian currency format
   */
  static parseIndianAmount(text) {
    if (typeof text === 'number') return text;
    if (!text) return 0;

    // Remove currency symbols and spaces
    let cleaned = text
      .replace(/[₹$,\s]/g, '')
      .replace(/Crore|crore|CRORE/g, 'e7')
      .replace(/Lakh|lakh|LAKH/g, 'e5')
      .replace(/cr/g, 'e7')
      .replace(/lk/g, 'e5');

    // Handle Indian numbering (e.g., 1,23,45,678)
    if (cleaned.includes(',')) {
      // Check if it's Indian format (groups: 3,2,2)
      const parts = cleaned.split(',');
      if (parts.length >= 3) {
        const lastPart = parts[parts.length - 1].replace(/[e\d]/g, '');
        const middlePart = parts[parts.length - 2];
        const firstParts = parts.slice(0, -2).join('');
        cleaned = (firstParts + middlePart + lastPart).replace(/[^\de.-]/g, '');
      }
    }

    const amount = parseFloat(cleaned);
    return isNaN(amount) ? 0 : amount;
  }

  /**
   * Parse Indian date format
   */
  static parseIndianDate(text) {
    if (!text) return null;

    // DD/MM/YYYY or DD-MM-YYYY
    const formats = [
      /(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/,
      /(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/,
    ];

    for (const format of formats) {
      const match = text.match(format);
      if (match) {
        let day, month, year;
        
        if (match[1].length === 4) {
          // YYYY-MM-DD format
          [, year, month, day] = match;
        } else {
          // DD-MM-YYYY or DD/MM/YYYY
          [, day, month, year] = match;
        }

        const date = new Date(`${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`);
        if (!isNaN(date.getTime())) {
          return date.toISOString();
        }
      }
    }

    return null;
  }

  /**
   * Format number to Indian currency
   */
  static formatIndianCurrency(amount) {
    if (typeof amount !== 'number') amount = parseFloat(amount) || 0;
    
    const formatter = new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    
    return formatter.format(amount);
  }

  /**
   * Format amount in Indian numbering (Lakhs/Crores)
   */
  static formatIndianNumber(amount) {
    if (typeof amount !== 'number') amount = parseFloat(amount) || 0;
    
    if (amount >= 10000000) {
      return `₹${(amount / 10000000).toFixed(2)} Cr`;
    } else if (amount >= 100000) {
      return `₹${(amount / 100000).toFixed(2)} L`;
    } else if (amount >= 1000) {
      return `₹${(amount / 1000).toFixed(2)} K`;
    }
    
    return `₹${amount.toFixed(2)}`;
  }

  /**
   * Sanitize text for safe display
   */
  static sanitize(text) {
    if (!text) return '';
    
    return String(text)
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#x27;')
      .replace(/\//g, '&#x2F;');
  }

  /**
   * Parse GSTIN
   */
  static parseGSTIN(text) {
    if (!text) return null;
    
    // GSTIN format: 2 digits + 10 chars + 1 char + 1 char + 1 char + 1 char + 1 char = 15 chars
    const gstinRegex = /\b([0-9]{2}[A-Z]{10}[0-9][A-Z])\b/gi;
    const match = text.match(gstinRegex);
    
    return match ? match[0].toUpperCase() : null;
  }

  /**
   * Parse PAN
   */
  static parsePAN(text) {
    if (!text) return null;
    
    // PAN format: 5 letters + 4 digits + 1 letter
    const panRegex = /\b([A-Z]{5}[0-9]{4}[A-Z])\b/gi;
    const match = text.match(panRegex);
    
    return match ? match[0].toUpperCase() : null;
  }
}

export default ResponseParser;
