import OpenAI from 'openai';
import dotenv from 'dotenv';

dotenv.config();

const openai = new OpenAI({
  apiKey: process.env.OPENROUTER_API_KEY,
  baseURL: 'https://openrouter.ai/api/v1',
});

const DEFAULT_MODEL = 'anthropic/claude-3-haiku';

export const generateText = async (prompt, systemPrompt = null) => {
  const messages = [];
  
  if (systemPrompt) {
    messages.push({ role: 'system', content: systemPrompt });
  }
  
  messages.push({ role: 'user', content: prompt });

  const completion = await openai.chat.completions.create({
    model: DEFAULT_MODEL,
    messages,
  });

  return completion.choices[0]?.message?.content || '';
};

export const categorizeExpense = async (description, availableCategories = []) => {
  const categoriesList = availableCategories.length > 0 
    ? availableCategories.map(c => `- ${c.name}: ${c.description}`).join('\n')
    : 'Office Rent, Electricity Bill, Water Bill, Internet Bill, Fuel Charges, Office Maintenance, Staff Welfare, Miscellaneous';

  const systemPrompt = `You are an expense categorization assistant. Your task is to analyze expense descriptions and suggest the most appropriate category.`;

  const prompt = `Given the following expense description, suggest the most appropriate expense category from this list:
${categoriesList}

Expense description: "${description}"

Return your response as a JSON object with the following structure:
{
  "category": "the name of the most appropriate category",
  "confidence": 0.0 to 1.0,
  "reasoning": "brief explanation of why this category was chosen"
}`;

  const response = await generateText(prompt, systemPrompt);
  
  try {
    const cleanedResponse = response.replace(/```json\n?|```\n?/g, '').trim();
    return JSON.parse(cleanedResponse);
  } catch (error) {
    return {
      category: 'Miscellaneous',
      confidence: 0.5,
      reasoning: 'Could not parse AI response, defaulting to Miscellaneous'
    };
  }
};

export const extractInvoiceData = async (invoiceText) => {
  const systemPrompt = `You are an invoice data extraction assistant. Extract structured information from invoice text. Always use Indian Rupees (INR/₹) as the currency.`;

  const prompt = `Extract the following information from this invoice text:
${invoiceText}

Return your response as a JSON object with the following structure:
{
  "vendorName": "the name of the vendor/supplier",
  "invoiceNumber": "the invoice number if found",
  "date": "the invoice date if found",
  "amount": the total amount as a number,
  "currency": "INR",
  "items": [
    {
      "description": "item description",
      "quantity": number,
      "unitPrice": number,
      "total": number
    }
  ],
  "rawData": "any other relevant extracted data"
}`;

  const response = await generateText(prompt, systemPrompt);
  
  try {
    const cleanedResponse = response.replace(/```json\n?|```\n?/g, '').trim();
    return JSON.parse(cleanedResponse);
  } catch (error) {
    return {
      vendorName: 'Unknown',
      invoiceNumber: null,
      date: null,
      amount: 0,
      currency: 'INR',
      items: [],
      rawData: invoiceText,
      error: 'Could not parse AI response'
    };
  }
};

export const generateFinancialInsights = async (question, financialData = {}) => {
  const dataSummary = financialData.totalExpenses 
    ? `Total expenses: ₹${financialData.totalExpenses.toFixed(2)}\n`
    : '';
  
  const categoryBreakdown = financialData.byCategory 
    ? `Expenses by category:\n${financialData.byCategory.map(c => `- ${c.name}: ₹${c.amount.toFixed(2)}`).join('\n')}`
    : '';

  const systemPrompt = `You are a financial insights assistant for an Indian expense management system. Answer questions based on the provided financial data. Be concise and informative. Use Indian Rupees (₹) for all currency amounts.`;

  const prompt = `Based on the following financial data, answer the user's question:

${dataSummary}${categoryBreakdown}

User question: ${question}

Provide a clear, concise answer with any relevant statistics or insights from the data. Use Indian Rupees (₹) for all currency amounts.`;

  return await generateText(prompt, systemPrompt);
};

export const evaluatePurchaseRequest = async (requestDetails, budgetInfo = {}, historicalData = []) => {
  const budgetSummary = budgetInfo.allocated 
    ? `Budget allocated: ₹${budgetInfo.allocated.toFixed(2)}\nBudget remaining: ₹${(budgetInfo.allocated - (budgetInfo.spent || 0)).toFixed(2)}`
    : 'No budget information available';

  const historySummary = historicalData.length > 0 
    ? `Historical purchase requests (last ${historicalData.length}):\n${historicalData.slice(0, 5).map(h => `- ${h.description}: ₹${h.amount?.toFixed(2) || 'N/A'} (${h.status || 'unknown'})`).join('\n')}`
    : 'No historical data available';

  const systemPrompt = `You are a purchase request evaluation assistant. Analyze purchase requests against budget and historical data to provide approval recommendations. Use Indian Rupees (₹) for all currency amounts.`;

  const prompt = `Analyze this purchase request:

Request details:
- Description: ${requestDetails.description || 'N/A'}
- Amount: ₹${(requestDetails.amount || 0).toFixed(2)}
- Requested by: ${requestDetails.requestedBy || 'N/A'}
- Department: ${requestDetails.department || 'N/A'}
- Urgency: ${requestDetails.urgency || 'Normal'}

Budget information:
${budgetSummary}

Historical data:
${historySummary}

Return your response as a JSON object:
{
  "recommendation": "APPROVE" or "REJECT" or "REVIEW",
  "confidence": 0.0 to 1.0,
  "reasons": ["reason 1", "reason 2"],
  "riskLevel": "LOW" or "MEDIUM" or "HIGH",
  "alternativeSuggestions": ["suggestion 1", "suggestion 2"]
}`;

  const response = await generateText(prompt, systemPrompt);
  
  try {
    const cleanedResponse = response.replace(/```json\n?|```\n?/g, '').trim();
    return JSON.parse(cleanedResponse);
  } catch (error) {
    return {
      recommendation: 'REVIEW',
      confidence: 0.5,
      reasons: ['Could not parse AI response, manual review required'],
      riskLevel: 'MEDIUM',
      alternativeSuggestions: []
    };
  }
};

export default {
  generateText,
  categorizeExpense,
  extractInvoiceData,
  generateFinancialInsights,
  evaluatePurchaseRequest,
};
