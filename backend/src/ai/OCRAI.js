/**
 * OCR AI Module
 * Extract structured data from images, PDFs, scanned documents
 */

import aiService from './AiService.js';
import { PromptBuilder } from './prompts/PromptBuilder.js';

class OCRAI {
  /**
   * Extract data from OCR text
   */
  async extractFromOCR(ocrText, options = {}) {
    try {
      // Clean OCR text
      const cleanedText = this.cleanOCRText(ocrText);

      const { systemPrompt, userPrompt, schema } = 
        PromptBuilder.ocrExtraction(cleanedText);

      const result = await aiService.generateJSON(userPrompt, {
        systemPrompt,
        jsonSchema: schema,
        maxTokens: 4096,
      });

      const parsed = ResponseParser.parseJSON(result.data);

      // Process extracted data based on document type
      let processedData = parsed;
      if (parsed?.extractedData) {
        processedData = {
          ...parsed.extractedData,
          _meta: {
            confidence: parsed.confidence,
            warnings: parsed.warnings,
            rawText: cleanedText,
          },
        };
      }

      return {
        success: true,
        documentType: parsed?.documentType || 'unknown',
        data: processedData,
        confidence: parsed?.confidence || 0.5,
        warnings: parsed?.warnings || [],
        rawText: cleanedText,
      };
    } catch (error) {
      console.error('OCR extraction error:', error);
      return {
        success: false,
        error: error.message,
        documentType: 'unknown',
        data: null,
        confidence: 0,
      };
    }
  }

  /**
   * Clean OCR text
   */
  cleanOCRText(text) {
    if (!text) return '';

    return text
      // Remove excessive whitespace
      .replace(/\s+/g, ' ')
      // Fix common OCR errors
      .replace(/\|/g, 'l')
      .replace(/0(?=[A-Z])/g, 'O')
      .replace(/[^\x00-\x7F\n]/g, ' ')
      // Fix line breaks in amounts
      .replace(/(\d+)\s*\n\s*(\d+)/g, '$1$2')
      // Remove control characters
      .replace(/[\x00-\x1F\x7F]/g, '')
      .trim();
  }

  /**
   * Process uploaded file (base64)
   */
  async processUploadedFile(base64Data, mimeType) {
    // In production, this would use a dedicated OCR service like Google Vision, AWS Textract, or Tesseract
    // For now, we'll simulate processing

    return {
      success: true,
      message: 'File received - in production, would be processed by OCR service',
      format: mimeType,
      suggestedProcessing: this.getProcessingMethod(mimeType),
    };
  }

  /**
   * Get suggested processing method
   */
  getProcessingMethod(mimeType) {
    const methods = {
      'image/jpeg': 'Computer Vision OCR',
      'image/png': 'Computer Vision OCR',
      'application/pdf': 'PDF Text Extraction + OCR',
      'image/tiff': 'High-resolution OCR',
    };

    return methods[mimeType] || 'Standard OCR';
  }

  /**
   * Batch process documents
   */
  async batchProcess(documents) {
    const results = [];

    for (const doc of documents) {
      const result = await this.extractFromOCR(doc.text, doc.options);
      results.push({
        documentId: doc.id,
        ...result,
      });
    }

    const successful = results.filter(r => r.success).length;

    return {
      success: true,
      total: documents.length,
      successful,
      failed: documents.length - successful,
      results,
    };
  }

  /**
   * Pre-process image for better OCR
   */
  async preprocessImage(imageData) {
    // In production, would apply image preprocessing:
    // - Contrast enhancement
    // - Noise reduction
    // - Rotation correction
    // - Binarization

    return {
      success: true,
      message: 'Preprocessing recommended for better results',
      suggestions: [
        'Increase contrast',
        'Deskew if tilted',
        'Remove background noise',
        'Ensure good lighting',
      ],
    };
  }

  /**
   * Validate OCR quality
   */
  validateOCRQuality(text) {
    const issues = [];

    // Check for common OCR errors
    if (text.match(/[|]/)) {
      issues.push('Possible character recognition errors (|)');
    }

    // Check text density
    if (text.length < 50) {
      issues.push('Very little text extracted');
    }

    // Check for garbled text
    const words = text.split(/\s+/);
    const shortWords = words.filter(w => w.length <= 2).length;
    if (shortWords / words.length > 0.5) {
      issues.push('High proportion of very short words');
    }

    // Check for required fields
    const hasAmount = /\d+/.test(text);
    const hasDate = /\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}/.test(text);
    const hasVendor = /[A-Z]{3,}/.test(text);

    return {
      isReadable: issues.length === 0,
      confidence: Math.max(0, 1 - issues.length * 0.2),
      issues,
      detectedFields: {
        amount: hasAmount,
        date: hasDate,
        vendor: hasVendor,
      },
    };
  }
}

export default new OCRAI();
export { OCRAI };
