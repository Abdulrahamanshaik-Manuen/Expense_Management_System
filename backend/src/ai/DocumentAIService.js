/**
 * Document AI Service
 * Generate quotations and invoices from natural language
 */

import aiService from './AiService.js';
import Product from '../models/Product.js';
import SaleInvoice from '../models/SaleInvoice.js';
import Quotation from '../models/Quotation.js';
import User from '../models/User.js';
import CompanySetting from '../models/CompanySetting.js';

class DocumentAIService {
  /**
   * Generate quotation number
   */
  async generateQuotationNumber() {
    const year = new Date().getFullYear();
    const count = await Quotation.countDocuments({
      createdAt: { $gte: new Date(`${year}-01-01`) }
    });
    return `Q-${year}-${String(count + 1).padStart(4, '0')}`;
  }

  /**
   * Generate invoice number
   */
  async generateInvoiceNumber() {
    const year = new Date().getFullYear();
    const count = await SaleInvoice.countDocuments({
      createdAt: { $gte: new Date(`${year}-01-01`) }
    });
    return `INV-${year}-${String(count + 1).padStart(4, '0')}`;
  }

  /**
   * Save document to database
   */
  async saveDocument(documentData, documentType, userId) {
    try {
      if (documentType === 'quotation') {
        const quotation = new Quotation({
          ...documentData,
          quotationNumber: documentData.quotationNumber || await this.generateQuotationNumber(),
          createdBy: userId,
        });
        await quotation.save();
        return { success: true, document: quotation, id: quotation._id };
      } else {
        const invoice = new SaleInvoice({
          ...documentData,
          invoiceNumber: documentData.invoiceNumber || await this.generateInvoiceNumber(),
          createdBy: userId,
        });
        await invoice.save();
        return { success: true, document: invoice, id: invoice._id };
      }
    } catch (error) {
      console.error('Save document error:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Get document by ID
   */
  async getDocument(documentId, documentType) {
    try {
      const Model = documentType === 'quotation' ? Quotation : SaleInvoice;
      const doc = await Model.findById(documentId);
      if (!doc) {
        return { success: false, error: 'Document not found' };
      }
      return { success: true, document: doc };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  /**
   * Update document
   */
  async updateDocument(documentId, updateData, documentType) {
    try {
      const Model = documentType === 'quotation' ? Quotation : SaleInvoice;
      const doc = await Model.findByIdAndUpdate(
        documentId,
        { $set: updateData },
        { new: true, runValidators: true }
      );
      if (!doc) {
        return { success: false, error: 'Document not found' };
      }
      return { success: true, document: doc };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
  /**
   * Generate document from natural language prompt
   */
  async generateDocument(userPrompt, documentType, options = {}) {
    try {
      // Get products and customer context
      const products = await this.getProductsContext();
      const customerContext = await this.getCustomerContext(options.customerName);
      const recentDocuments = await this.getRecentDocuments(documentType, options.referenceQuotation);
      
      // Build the prompt
      const { systemPrompt, userPrompt: builtPrompt, schema } = 
        this.buildDocumentPrompt(userPrompt, documentType, { products, customerContext, recentDocuments, options });

      // Call AI
      const result = await aiService.generateJSON(builtPrompt, {
        systemPrompt,
        jsonSchema: schema,
        maxTokens: 4096,
      });

      const parsed = this.parseDocumentResponse(result.data, documentType);

      if (!parsed) {
        return { success: false, error: 'Failed to parse AI response' };
      }

      // Validate and enrich with product data
      const enrichedDocument = await this.enrichWithProductData(parsed, documentType);

      // Calculate totals
      const calculatedDocument = this.calculateTotals(enrichedDocument, documentType);

      // Determine template
      calculatedDocument.template = this.determineTemplate(options.template, parsed.template);

      // Add metadata
      calculatedDocument.documentType = documentType;
      calculatedDocument.generatedAt = new Date().toISOString();
      calculatedDocument.aiConfidence = result.usage ? 0.9 : 0.7;

      return {
        success: true,
        document: calculatedDocument,
        metadata: {
          productsMatched: calculatedDocument.items.filter(i => i.productId).length,
          customerFound: !!customerContext,
          calculations: this.validateCalculations(calculatedDocument),
        },
      };
    } catch (error) {
      console.error('Document generation error:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Edit existing document with natural language
   */
  async editDocument(documentId, editPrompt, documentType) {
    try {
      const document = documentType === 'invoice' 
        ? await SaleInvoice.findById(documentId)
        : await Quotation.findById(documentId);

      if (!document) {
        return { success: false, error: 'Document not found' };
      }

      const documentData = this.convertToEditableFormat(document, documentType);
      
      const { systemPrompt, userPrompt } = this.buildEditPrompt(editPrompt, documentData, documentType);

      const result = await aiService.generateJSON(userPrompt, {
        systemPrompt,
        jsonSchema: {
          type: 'object',
          properties: {
            changes: {
              type: 'object',
              description: 'Fields to change'
            },
            clarifications: {
              type: 'array',
              items: { type: 'string' },
              description: 'Questions to ask user'
            },
          },
        },
      });

      const parsed = this.parseDocumentResponse(result.data, documentType);
      
      if (!parsed || !parsed.changes) {
        return { success: false, error: 'Failed to parse edit response' };
      }

      // Apply changes to document
      const updatedDocument = { ...documentData, ...parsed.changes };
      const calculatedDocument = this.calculateTotals(updatedDocument, documentType);

      return {
        success: true,
        document: calculatedDocument,
        clarifications: parsed.clarifications || [],
      };
    } catch (error) {
      console.error('Document edit error:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Get products context for AI
   */
  async getProductsContext() {
    const products = await Product.find({}).lean();
    return products.map(p => ({
      name: p.name,
      category: p.category,
      price: p.price,
      hsn: p.hsn,
      gstRate: p.gstRate,
    }));
  }

  /**
   * Get customer context
   */
  async getCustomerContext(customerName) {
    if (!customerName) return null;

    // Search in sale invoices for customer history
    const customerInvoices = await SaleInvoice.find({
      $or: [
        { customerName: { $regex: customerName, $options: 'i' } },
        { customerCompany: { $regex: customerName, $options: 'i' } },
      ],
    })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();

    if (!customerInvoices.length) return null;

    const latestCustomer = customerInvoices[0];
    return {
      name: latestCustomer.customerName,
      company: latestCustomer.customerCompany,
      phone: latestCustomer.customerPhone,
      email: latestCustomer.customerEmail,
      address: latestCustomer.customerAddress,
      gst: latestCustomer.customerGst,
      previousOrders: customerInvoices.length,
      averageOrderValue: customerInvoices.reduce((sum, i) => sum + i.totalAmount, 0) / customerInvoices.length,
    };
  }

  /**
   * Get recent documents
   */
  async getRecentDocuments(documentType, referenceId) {
    const Model = documentType === 'invoice' ? SaleInvoice : Quotation;
    
    let query = {};
    if (referenceId) {
      query._id = { $ne: referenceId };
    }

    const recent = await Model.find(query)
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();

    return recent.map(d => ({
      _id: d._id,
      invoiceNumber: d.invoiceNumber,
      customerName: d.customerName,
      totalAmount: d.totalAmount,
      date: d.createdAt,
      items: d.items,
    }));
  }

  /**
   * Match products from text
   */
  async matchProducts(searchTerms) {
    const products = await Product.find({}).lean();
    const matched = [];

    for (const term of searchTerms) {
      const lowerTerm = term.toLowerCase();
      
      // Exact match
      let exact = products.find(p => 
        p.name.toLowerCase() === lowerTerm ||
        p.name.toLowerCase().includes(lowerTerm)
      );

      if (exact) {
        matched.push({
          product: exact,
          confidence: 1.0,
          matchedTerm: term,
        });
      } else {
        // Fuzzy match
        const fuzzy = products.find(p => 
          p.name.toLowerCase().includes(lowerTerm.split(' ')[0])
        );
        
        if (fuzzy) {
          matched.push({
            product: fuzzy,
            confidence: 0.7,
            matchedTerm: term,
          });
        }
      }
    }

    return matched;
  }

  /**
   * Search customers
   */
  async searchCustomers(searchTerm) {
    const customers = await SaleInvoice.find({
      $or: [
        { customerName: { $regex: searchTerm, $options: 'i' } },
        { customerCompany: { $regex: searchTerm, $options: 'i' } },
        { customerEmail: { $regex: searchTerm, $options: 'i' } },
        { customerGst: { $regex: searchTerm, $options: 'i' } },
      ],
    })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

    // Get unique customers
    const uniqueCustomers = [];
    const seen = new Set();

    for (const c of customers) {
      const key = c.customerEmail || c.customerName;
      if (!seen.has(key)) {
        seen.add(key);
        uniqueCustomers.push({
          name: c.customerName,
          company: c.customerCompany,
          email: c.customerEmail,
          phone: c.customerPhone,
          address: c.customerAddress,
          gst: c.customerGst,
          previousOrders: customers.filter(x => x.customerEmail === c.customerEmail).length,
        });
      }
    }

    return uniqueCustomers;
  }

  /**
   * Build document prompt
   */
  buildDocumentPrompt(userPrompt, documentType, context) {
    const { products, customerContext, recentDocuments, options } = context;

    const systemPrompt = `You are an expert business document generator for an Indian company.
You MUST:
- Always use Indian Rupees (₹) for currency
- Use Indian GST norms (5%, 12%, 18%, 28%)
- Follow Indian business document standards
- Return ONLY valid JSON matching the schema
- NEVER hallucinate data
- Use product names exactly as provided
- Be precise with calculations`;

    const userPromptText = `Generate a ${documentType} from this request:

"${userPrompt}"

${customerContext ? `
CUSTOMER HISTORY:
- Previous customer: ${customerContext.name}
- Company: ${customerContext.company || 'N/A'}
- Phone: ${customerContext.phone || 'N/A'}
- Email: ${customerContext.email}
- GST: ${customerContext.gst || 'N/A'}
- Address: ${customerContext.address || 'N/A'}
- Previous orders: ${customerContext.previousOrders}
- Average order: ₹${customerContext.averageOrderValue?.toFixed(2) || 0}
Use this info if the customer matches!` : ''}

${options.referenceQuotation ? `
REFERENCE DOCUMENT:
Use this quotation as reference:
${JSON.stringify(options.referenceQuotation, null, 2)}
` : ''}

AVAILABLE PRODUCTS:
${products.map(p => `- ${p.name}: ₹${p.price} (HSN: ${p.hsn || 'N/A'}, GST: ${p.gstRate || 18}%)`).join('\n')}

Return JSON matching this EXACT schema:
{
  "documentType": "${documentType}",
  "customer": {
    "name": "string",
    "company": "string or null",
    "phone": "string or null",
    "email": "required string",
    "address": "string or null",
    "gst": "string or null"
  },
  "items": [
    {
      "name": "exact product/service name",
      "quantity": number,
      "price": number,
      "discount": number (0-100 percentage, default 0),
      "taxRate": number (GST rate: 0, 5, 12, 18, or 28)
    }
  ],
  "subtotal": number,
  "discountAmount": number,
  "taxAmount": number,
  "totalAmount": number,
  "taxBreakdown": {
    "cgst": number,
    "sgst": number,
    "igst": number
  },
  "paymentTerms": "string (e.g., '50% advance, 50% on delivery')",
  "deliveryTerms": "string or null",
  "validUntil": "date string (YYYY-MM-DD, 30 days from now if not specified)",
  "notes": "string or null",
  "template": "string (default/modern/premium/blue)",
  "additionalCharges": {
    "delivery": number,
    "packing": number,
    "other": number
  }
}`;

    const schema = {
      type: 'object',
      properties: {
        documentType: { type: 'string' },
        customer: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            company: { type: ['string', 'null'] },
            phone: { type: ['string', 'null'] },
            email: { type: 'string' },
            address: { type: ['string', 'null'] },
            gst: { type: ['string', 'null'] },
          },
          required: ['email', 'name'],
        },
        items: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              quantity: { type: 'number' },
              price: { type: 'number' },
              discount: { type: 'number' },
              taxRate: { type: 'number' },
            },
            required: ['name', 'quantity', 'price'],
          },
        },
        subtotal: { type: 'number' },
        discountAmount: { type: 'number' },
        taxAmount: { type: 'number' },
        totalAmount: { type: 'number' },
        taxBreakdown: { type: 'object' },
        paymentTerms: { type: 'string' },
        deliveryTerms: { type: ['string', 'null'] },
        validUntil: { type: 'string' },
        notes: { type: ['string', 'null'] },
        template: { type: 'string' },
        additionalCharges: { type: 'object' },
      },
      required: ['customer', 'items', 'totalAmount'],
    };

    return { systemPrompt, userPrompt: userPromptText, schema };
  }

  /**
   * Build edit prompt
   */
  buildEditPrompt(editPrompt, currentDocument, documentType) {
    const systemPrompt = `You are a document editor. Apply the user's requested changes to the document.
Return JSON with changes object containing only the fields that should be updated.
If clarification is needed, return clarifications array.`;

    const userPrompt = `Edit this ${documentType}:

EDIT REQUEST: "${editPrompt}"

CURRENT DOCUMENT:
${JSON.stringify(currentDocument, null, 2)}

Return JSON:
{
  "changes": {
    // Only fields to change
  },
  "clarifications": ["question if needed"]
}`;

    return { systemPrompt, userPrompt };
  }

  /**
   * Parse document response
   */
  parseDocumentResponse(data, documentType) {
    if (!data) return null;
    
    try {
      if (typeof data === 'string') {
        const jsonMatch = data.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          return JSON.parse(jsonMatch[0]);
        }
      }
      return typeof data === 'object' ? data : null;
    } catch {
      return null;
    }
  }

  /**
   * Enrich with product data
   */
  async enrichWithProductData(document, documentType) {
    const enrichedItems = [];

    for (const item of (document.items || [])) {
      const matched = await this.matchProducts([item.name]);
      
      if (matched.length > 0 && matched[0].confidence > 0.5) {
        const product = matched[0].product;
        enrichedItems.push({
          ...item,
          productId: product._id,
          hsn: product.hsn,
          gstRate: item.taxRate || product.gstRate || 18,
        });
      } else {
        enrichedItems.push({
          ...item,
          gstRate: item.taxRate || 18,
        });
      }
    }

    return { ...document, items: enrichedItems };
  }

  /**
   * Calculate totals
   */
  calculateTotals(document, documentType) {
    let subtotal = 0;
    let totalDiscount = 0;
    let totalTax = 0;
    const additionalCharges = document.additionalCharges || { delivery: 0, packing: 0, other: 0 };

    const calculatedItems = document.items.map(item => {
      const quantity = item.quantity || 1;
      const price = item.price || 0;
      const discountPercent = item.discount || 0;
      
      const baseAmount = quantity * price;
      const discountAmount = baseAmount * (discountPercent / 100);
      const afterDiscount = baseAmount - discountAmount;
      const taxAmount = afterDiscount * ((item.gstRate || 18) / 100);
      const itemTotal = afterDiscount + taxAmount;

      subtotal += baseAmount;
      totalDiscount += discountAmount;
      totalTax += taxAmount;

      return {
        ...item,
        baseAmount,
        discountAmount,
        taxAmount,
        itemTotal,
      };
    });

    const taxableAmount = subtotal - totalDiscount;
    const cgst = totalTax / 2;
    const sgst = totalTax / 2;
    const additionalTotal = additionalCharges.delivery + additionalCharges.packing + additionalCharges.other;
    const grandTotal = taxableAmount + totalTax + additionalTotal;

    return {
      ...document,
      items: calculatedItems,
      subtotal: subtotal.toFixed(2),
      discountAmount: totalDiscount.toFixed(2),
      taxableAmount: taxableAmount.toFixed(2),
      taxAmount: totalTax.toFixed(2),
      taxBreakdown: {
        cgst: cgst.toFixed(2),
        sgst: sgst.toFixed(2),
        igst: '0.00',
      },
      totalAmount: grandTotal.toFixed(2),
      amountDue: grandTotal.toFixed(2),
    };
  }

  /**
   * Determine template
   */
  determineTemplate(requested, suggested) {
    const templates = ['default', 'modern', 'premium', 'blue', 'corporate'];
    const requestedLower = requested?.toLowerCase() || '';
    const suggestedLower = suggested?.toLowerCase() || '';

    for (const t of templates) {
      if (requestedLower.includes(t) || suggestedLower.includes(t)) {
        return t;
      }
    }

    return 'default';
  }

  /**
   * Validate calculations
   */
  validateCalculations(document) {
    const errors = [];
    const warnings = [];

    const expectedTotal = parseFloat(document.subtotal) - parseFloat(document.discountAmount) + parseFloat(document.taxAmount);
    const actualTotal = parseFloat(document.totalAmount);
    const diff = Math.abs(expectedTotal - actualTotal);

    if (diff > 1) {
      errors.push(`Total mismatch: expected ₹${expectedTotal.toFixed(2)}, got ₹${actualTotal.toFixed(2)}`);
    }

    for (const item of document.items) {
      if (item.discount > 50) {
        warnings.push(`High discount on ${item.name}: ${item.discount}%`);
      }
      if (!item.gstRate) {
        warnings.push(`Missing GST rate for ${item.name}`);
      }
    }

    return { errors, warnings, valid: errors.length === 0 };
  }

  /**
   * Convert document to editable format
   */
  convertToEditableFormat(document, documentType) {
    return {
      documentType,
      customer: {
        name: document.customerName || document.customer?.name,
        company: document.customerCompany || document.customer?.company,
        phone: document.customerPhone || document.customer?.phone,
        email: document.customerEmail || document.customer?.email,
        address: document.customerAddress || document.customer?.address,
        gst: document.customerGst || document.customer?.gst,
      },
      items: document.items.map(item => ({
        name: item.name || item.description,
        quantity: item.quantity || item.quantity,
        price: item.price || item.unitPrice,
        discount: item.discount || 0,
        taxRate: item.taxRate || 18,
      })),
      paymentTerms: document.paymentTerms || 'Net 30',
      notes: document.notes,
      template: document.template || 'default',
    };
  }

  /**
   * Get chat suggestions
   */
  getSuggestions() {
    return [
      'Create quotation for ABC Constructions with 50 bags cement at ₹420',
      'Generate invoice for XYZ Traders',
      'Add transport charges of ₹2000',
      'Apply 10% discount on this quotation',
      'Change payment terms to 50% advance',
      'Use premium template for this invoice',
    ];
  }

  /**
   * Generate cover email
   */
  async generateCoverEmail(documentId, documentType, options = {}) {
    const Model = documentType === 'invoice' ? SaleInvoice : Quotation;
    const document = await Model.findById(documentId).lean();

    if (!document) {
      return { success: false, error: 'Document not found' };
    }

    const { systemPrompt, userPrompt } = this.buildEmailPrompt(document, documentType, options);

    const result = await aiService.generateJSON(userPrompt, {
      systemPrompt,
      jsonSchema: {
        type: 'object',
        properties: {
          subject: { type: 'string' },
          body: { type: 'string' },
          cc: { type: 'array', items: { type: 'string' } },
        },
        required: ['subject', 'body'],
      },
      maxTokens: 2048,
    });

    return {
      success: true,
      email: this.parseDocumentResponse(result.data, 'email'),
    };
  }

  /**
   * Build email prompt
   */
  buildEmailPrompt(document, documentType, options) {
    const systemPrompt = `You write professional business emails for Indian companies.
Be formal, clear, and concise.
Use ₹ for currency.
Return ONLY valid JSON.`;

    const userPrompt = `Generate ${documentType === 'invoice' ? 'invoice' : 'quotation'} email for:
- Customer: ${document.customerName}
- Amount: ₹${document.totalAmount}
- Number: ${document.invoiceNumber || document.quotationNumber}
${options.customMessage ? `- Custom message: ${options.customMessage}` : ''}

Return JSON:
{
  "subject": "email subject",
  "body": "HTML email body",
  "cc": ["optional@email.com"]
}`;

    return { systemPrompt, userPrompt };
  }
}

export default new DocumentAIService();
export { DocumentAIService };
