/**
 * Prompt Builder for Enterprise AI Integration
 * Contains all system prompts, user prompts, and JSON schemas
 */

export class PromptBuilder {
  // Base system prompt for Indian financial context
  static getBaseSystemPrompt() {
    return `You are an enterprise AI assistant for an Indian Expense Management System.
You MUST:
- Always use Indian Rupees (₹) for currency
- Use Indian date formats (DD/MM/YYYY)
- Follow Indian GST norms and tax regulations
- NEVER hallucinate or make up data
- Only respond based on provided data
- Return structured JSON when requested
- Be concise and professional`;
  }

  // ==================== EXPENSE AI ====================
  
  static expenseCategorization(categoryList) {
    return {
      systemPrompt: `${this.getBaseSystemPrompt()}
You are an expense categorization expert. Analyze descriptions and suggest the most appropriate category from the available list.`,

      userPrompt: `Categorize this expense description and return structured data.

Available Categories:
${categoryList.map(c => `- ${c.name}: ${c.description}`).join('\n')}

Return JSON:
{
  "category": "matched category name",
  "confidence": 0.0-1.0,
  "reasoning": "why this category",
  "suggestions": ["alternative categories if uncertain"]
}`,

      schema: {
        type: 'object',
        properties: {
          category: { type: 'string' },
          confidence: { type: 'number', minimum: 0, maximum: 1 },
          reasoning: { type: 'string' },
          suggestions: { type: 'array', items: { type: 'string' } },
        },
        required: ['category', 'confidence'],
      },
    };
  }

  static expenseAnalysis(expense, history) {
    return {
      systemPrompt: `${this.getBaseSystemPrompt()}
You are a financial analyst specializing in expense validation and policy compliance.`,

      userPrompt: `Analyze this expense for policy violations and insights:

Current Expense:
- Description: ${expense.description}
- Amount: ₹${expense.amount}
- Date: ${expense.date}
- Category: ${expense.category}
- Vendor: ${expense.vendor || 'N/A'}

Historical Data:
${history.slice(0, 5).map(h => `- ${h.description}: ₹${h.amount} (${h.date})`).join('\n') || 'No history available'}

Return JSON:
{
  "isDuplicate": boolean,
  "duplicateScore": 0.0-1.0,
  "policyViolations": [{"rule": "string", "severity": "high|medium|low", "description": "string"}],
  "budgetImpact": {"impact": "positive|negative|neutral", "percentage": number, "description": "string"},
  "personalExpense": {"isLikely": boolean, "confidence": 0.0-1.0, "reason": "string"},
  "anomalies": ["any unusual patterns detected"]
}`,

      schema: {
        type: 'object',
        properties: {
          isDuplicate: { type: 'boolean' },
          duplicateScore: { type: 'number' },
          policyViolations: { type: 'array' },
          budgetImpact: { type: 'object' },
          personalExpense: { type: 'object' },
          anomalies: { type: 'array', items: { type: 'string' } },
        },
      },
    };
  }

  // ==================== INVOICE AI ====================

  static invoiceExtraction() {
    return {
      systemPrompt: `${this.getBaseSystemPrompt()}
You are an expert at extracting data from Indian invoices. Extract ALL fields accurately.
Indian GST Invoice Format:
- GSTIN: 15 characters (2 digits + 10 chars + 1 char + 3 chars + 1 char)
- GST Rates: 0%, 5%, 12%, 18%, 28%
- HSN/SAC codes for goods/services`,

      userPrompt: `Extract structured data from this invoice text:

Return JSON with EXACT structure:
{
  "vendorName": "string",
  "gstin": "15-char GSTIN or null",
  "pan": "10-char PAN or null",
  "invoiceNumber": "string",
  "invoiceDate": "DD/MM/YYYY",
  "dueDate": "DD/MM/YYYY or null",
  "billingAddress": "string",
  "shippingAddress": "string",
  "currency": "INR",
  "taxableAmount": number,
  "cgst": number,
  "sgst": number,
  "igst": number,
  "cess": number,
  "discount": number,
  "totalAmount": number,
  "roundOff": number,
  "tcs": number,
  "lineItems": [{"description": "string", "hsnSac": "string", "quantity": number, "unit": "string", "rate": number, "amount": number, "gstRate": number}],
  "paymentTerms": "string or null",
  "poNumber": "string or null",
  "bankDetails": {"accountNumber": "string", "ifsc": "string", "bankName": "string"},
  "extractedText": "original text snippet"
}`,

      schema: {
        type: 'object',
        properties: {
          vendorName: { type: ['string', 'null'] },
          gstin: { type: ['string', 'null'] },
          pan: { type: ['string', 'null'] },
          invoiceNumber: { type: ['string', 'null'] },
          invoiceDate: { type: ['string', 'null'] },
          dueDate: { type: ['string', 'null'] },
          currency: { type: 'string' },
          taxableAmount: { type: 'number' },
          cgst: { type: 'number' },
          sgst: { type: 'number' },
          igst: { type: 'number' },
          totalAmount: { type: 'number' },
          lineItems: { type: 'array' },
        },
        required: ['vendorName', 'invoiceNumber', 'totalAmount'],
      },
    };
  }

  static invoiceValidation(invoice) {
    return {
      systemPrompt: `${this.getBaseSystemPrompt()}
You validate Indian GST invoices for accuracy and fraud detection.`,

      userPrompt: `Validate this extracted invoice data:

Invoice Data:
${JSON.stringify(invoice, null, 2)}

Return JSON:
{
  "isValid": boolean,
  "validations": [
    {"check": "gstin_format", "passed": boolean, "message": "string"},
    {"check": "gst_calculation", "passed": boolean, "message": "string"},
    {"check": "total_match", "passed": boolean, "message": "string"},
    {"check": "line_items_total", "passed": boolean, "message": "string"},
    {"check": "igst_sgst_mutual_exclusive", "passed": boolean, "message": "string"}
  ],
  "warnings": ["any concerns"],
  "fraudIndicators": [{"indicator": "string", "risk": "high|medium|low"}],
  "confidence": 0.0-1.0
}`,

      schema: {
        type: 'object',
        properties: {
          isValid: { type: 'boolean' },
          validations: { type: 'array' },
          warnings: { type: 'array' },
          fraudIndicators: { type: 'array' },
          confidence: { type: 'number' },
        },
      },
    };
  }

  // ==================== PURCHASE AI ====================

  static purchaseAnalysis(request, budget, history) {
    return {
      systemPrompt: `${this.getBaseSystemPrompt()}
You are a purchase approval assistant. Analyze requests against budget, policy, and history.`,

      userPrompt: `Analyze this purchase request:

Request Details:
- Description: ${request.description}
- Amount: ₹${request.amount}
- Department: ${request.department}
- Requested By: ${request.requestedBy}
- Urgency: ${request.urgency || 'Normal'}
- Justification: ${request.justification || 'N/A'}

Budget Information:
- Allocated: ₹${budget.allocated}
- Spent: ₹${budget.spent}
- Remaining: ₹${budget.remaining || (budget.allocated - budget.spent)}

Historical Similar Purchases:
${history.slice(0, 5).map(h => `- ${h.description}: ₹${h.amount} (${h.status})`).join('\n') || 'No history'}

Return JSON:
{
  "recommendation": "APPROVE|REJECT|REVIEW",
  "confidence": 0.0-1.0,
  "riskLevel": "LOW|MEDIUM|HIGH",
  "budgetImpact": {"percentage": number, "remainingAfter": number},
  "reasons": ["reason 1", "reason 2"],
  "alternativeVendors": ["suggested alternatives"],
  "savingsOpportunity": {"possible": boolean, "estimatedSavings": number},
  "approvalChain": ["required approvers"],
  "complianceChecks": [{"check": "string", "passed": boolean}]
}`,

      schema: {
        type: 'object',
        properties: {
          recommendation: { enum: ['APPROVE', 'REJECT', 'REVIEW'] },
          confidence: { type: 'number' },
          riskLevel: { enum: ['LOW', 'MEDIUM', 'HIGH'] },
          budgetImpact: { type: 'object' },
          reasons: { type: 'array', items: { type: 'string' } },
          alternativeVendors: { type: 'array', items: { type: 'string' } },
          savingsOpportunity: { type: 'object' },
        },
        required: ['recommendation', 'confidence', 'riskLevel'],
      },
    };
  }

  // ==================== FINANCE CHAT AI ====================

  static financialChat(question, context) {
    return {
      systemPrompt: `${this.getBaseSystemPrompt()}
You are a financial advisor. Answer ONLY based on the provided data.
NEVER make up numbers or statistics.
If data is not available, say so clearly.`,

      userPrompt: `Question: ${question}

Financial Data Context:
${context}

Provide a clear, data-driven response. If the data doesn't support answering the question, say so.
Use Indian Rupees (₹) for all amounts.
Format numbers with Indian numbering system (lakhs, crores) when appropriate.`,

      schema: null,
    };
  }

  // ==================== DASHBOARD AI ====================

  static dashboardInsights(data) {
    return {
      systemPrompt: `${this.getBaseSystemPrompt()}
You generate executive financial insights. Be concise and actionable.`,

      userPrompt: `Generate daily insights from this financial data:

Summary:
- Total Expenses: ₹${data.totalExpenses}
- Pending Approvals: ${data.pendingApprovals}
- Budget Utilization: ${data.budgetUtilization}%

Top Categories:
${data.topCategories?.map(c => `- ${c.name}: ₹${c.amount}`).join('\n') || 'N/A'}

Recent Transactions:
${data.recentTransactions?.slice(0, 5).map(t => `- ${t.description}: ₹${t.amount}`).join('\n') || 'N/A'}

Budget Alerts:
${data.budgetAlerts?.join('\n') || 'None'}

Return JSON:
{
  "insights": [
    {"type": "alert|opportunity|trend", "title": "string", "description": "string", "action": "string"}
  ],
  "kpis": {"metric": number},
  "executiveSummary": "2-3 sentence summary",
  "riskAlerts": ["any risks detected"],
  "recommendations": ["actionable recommendations"]
}`,

      schema: {
        type: 'object',
        properties: {
          insights: { type: 'array' },
          kpis: { type: 'object' },
          executiveSummary: { type: 'string' },
          riskAlerts: { type: 'array' },
          recommendations: { type: 'array' },
        },
      },
    };
  }

  // ==================== FORECAST AI ====================

  static expenseForecast(historicalData, periods) {
    return {
      systemPrompt: `${this.getBaseSystemPrompt()}
You predict financial trends. Use ONLY historical data patterns.`,

      userPrompt: `Predict future expenses based on historical data:

Historical Monthly Data (last 12 months):
${historicalData.map(d => `- ${d.month}: ₹${d.amount}`).join('\n')}

Current Month Spending: ₹${historicalData[historicalData.length - 1]?.amount || 0}

Predict for: ${periods || 3} month(s)

Return JSON:
{
  "predictions": [
    {"month": "Month Name", "predictedAmount": number, "confidence": 0.0-1.0, "range": {"min": number, "max": number}}
  ],
  "trend": "increasing|decreasing|stable",
  "growthRate": number,
  "seasonalPatterns": ["if any detected"],
  "riskFactors": ["potential risks"],
  "recommendations": ["to optimize spending"]
}`,

      schema: {
        type: 'object',
        properties: {
          predictions: { type: 'array' },
          trend: { enum: ['increasing', 'decreasing', 'stable'] },
          growthRate: { type: 'number' },
          seasonalPatterns: { type: 'array' },
          riskFactors: { type: 'array' },
          recommendations: { type: 'array' },
        },
      },
    };
  }

  // ==================== FRAUD AI ====================

  static fraudDetection(expense, patterns) {
    return {
      systemPrompt: `${this.getBaseSystemPrompt()}
You detect financial fraud and anomalies. Be thorough and suspicious.`,

      userPrompt: `Check this expense for fraud indicators:

Expense:
- Description: ${expense.description}
- Amount: ₹${expense.amount}
- Date: ${expense.date}
- Vendor: ${expense.vendor}
- Category: ${expense.category}
- Submitted By: ${expense.submittedBy}

Known Fraud Patterns:
${patterns?.map(p => `- ${p}`).join('\n') || 'Standard checks'}

Return JSON:
{
  "fraudScore": 0.0-1.0,
  "riskLevel": "LOW|MEDIUM|HIGH|CRITICAL",
  "fraudIndicators": [
    {"type": "string", "description": "string", "weight": number}
  ],
  "anomalies": [
    {"type": "string", "details": "string", "severity": "low|medium|high"}
  ],
  "recommendations": ["action to take"],
  "requiresReview": boolean,
  "confidence": 0.0-1.0
}`,

      schema: {
        type: 'object',
        properties: {
          fraudScore: { type: 'number' },
          riskLevel: { enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] },
          fraudIndicators: { type: 'array' },
          anomalies: { type: 'array' },
          recommendations: { type: 'array' },
          requiresReview: { type: 'boolean' },
          confidence: { type: 'number' },
        },
        required: ['fraudScore', 'riskLevel'],
      },
    };
  }

  // ==================== VENDOR AI ====================

  static vendorAnalysis(vendor, history) {
    return {
      systemPrompt: `${this.getBaseSystemPrompt()}
You analyze vendor performance and provide recommendations.`,

      userPrompt: `Analyze vendor performance:

Vendor: ${vendor.name}
Category: ${vendor.category}
Total Purchases: ₹${vendor.totalPurchases}
Average Rating: ${vendor.rating || 'N/A'}

Purchase History:
${history.slice(0, 10).map(h => `- ${h.date}: ₹${h.amount} (${h.status})`).join('\n') || 'No history'}

Return JSON:
{
  "performanceScore": 0.0-1.0,
  "reliabilityScore": 0.0-1.0,
  "priceCompetitiveness": {"score": 0.0-1.0, "vsMarket": "above|below|at market"},
  "deliveryPerformance": {"onTime": number, "avgDays": number},
  "qualityScore": 0.0-1.0,
  "preferredVendor": boolean,
  "recommendations": ["improvement suggestions"],
  "alternativeVendors": ["better alternatives if any"],
  "riskAssessment": {"level": "LOW|MEDIUM|HIGH", "factors": ["risk factors"]}
}`,

      schema: {
        type: 'object',
        properties: {
          performanceScore: { type: 'number' },
          reliabilityScore: { type: 'number' },
          preferredVendor: { type: 'boolean' },
          recommendations: { type: 'array' },
          riskAssessment: { type: 'object' },
        },
      },
    };
  }

  // ==================== REPORT AI ====================

  static reportGeneration(reportType, data) {
    return {
      systemPrompt: `${this.getBaseSystemPrompt()}
You generate professional financial reports in structured format.`,

      userPrompt: `Generate ${reportType} report:

Data:
${JSON.stringify(data, null, 2)}

Return JSON with report structure appropriate for ${reportType}:
{
  "reportType": "${reportType}",
  "title": "string",
  "period": {"from": "date", "to": "date"},
  "summary": {"total": number, "count": number, "avg": number},
  "breakdown": [...],
  "charts": [{"type": "bar|pie|line", "data": [...]}],
  "comparisons": {"vsPrevious": {...}, "vsBudget": {...}},
  "generatedAt": "ISO date",
  "pdfReady": true
}`,

      schema: {
        type: 'object',
        properties: {
          reportType: { type: 'string' },
          title: { type: 'string' },
          summary: { type: 'object' },
          breakdown: { type: 'array' },
        },
      },
    };
  }

  // ==================== NOTIFICATION AI ====================

  static notificationGeneration(type, context) {
    return {
      systemPrompt: `${this.getBaseSystemPrompt()}
You generate actionable, professional notifications. Keep them concise and clear.`,

      userPrompt: `Generate notification for: ${type}

Context:
${JSON.stringify(context, null, 2)}

Return JSON:
{
  "type": "${type}",
  "title": "string (max 50 chars)",
  "message": "string (max 200 chars)",
  "priority": "low|medium|high|urgent",
  "actionRequired": boolean,
  "actionText": "string (button text)",
  "deeplink": "string (app path)"
}`,

      schema: {
        type: 'object',
        properties: {
          type: { type: 'string' },
          title: { type: 'string' },
          message: { type: 'string' },
          priority: { enum: ['low', 'medium', 'high', 'urgent'] },
          actionRequired: { type: 'boolean' },
          actionText: { type: 'string' },
          deeplink: { type: 'string' },
        },
        required: ['title', 'message', 'priority'],
      },
    };
  }

  // ==================== EMAIL AI ====================

  static emailGeneration(type, context) {
    return {
      systemPrompt: `${this.getBaseSystemPrompt()}
You write professional business emails. Be formal, clear, and concise.`,

      userPrompt: `Generate ${type} email:

Details:
${JSON.stringify(context, null, 2)}

Return JSON:
{
  "to": "email address",
  "cc": ["cc addresses"],
  "subject": "string",
  "body": "HTML formatted email body",
  "attachments": ["if any"]
}`,

      schema: {
        type: 'object',
        properties: {
          to: { type: 'string' },
          cc: { type: 'array', items: { type: 'string' } },
          subject: { type: 'string' },
          body: { type: 'string' },
          attachments: { type: 'array' },
        },
        required: ['to', 'subject', 'body'],
      },
    };
  }

  // ==================== OCR AI ====================

  static ocrExtraction(imageText) {
    return {
      systemPrompt: `${this.getBaseSystemPrompt()}
You extract structured data from OCR text of financial documents.
Handle imperfect OCR gracefully. Make educated guesses when confident.`,

      userPrompt: `Extract and structure data from this OCR text:

${imageText}

Identify document type and extract relevant fields.
Return the most appropriate schema based on document type.

Return JSON:
{
  "documentType": "invoice|receipt|purchase_order|expense|report|other",
  "confidence": 0.0-1.0,
  "extractedData": {...},
  "rawText": "original text preserved",
  "warnings": ["OCR quality issues detected"]
}`,

      schema: {
        type: 'object',
        properties: {
          documentType: { type: 'string' },
          confidence: { type: 'number' },
          extractedData: { type: 'object' },
          rawText: { type: 'string' },
          warnings: { type: 'array' },
        },
        required: ['documentType', 'confidence'],
      },
    };
  }
}

export default PromptBuilder;
