/**
 * AI Module Index
 * Export all AI services
 */

export { default as aiService } from './AiService.js';
export { default as ExpenseAI } from './ExpenseAI.js';
export { default as InvoiceAI } from './InvoiceAI.js';
export { default as PurchaseAI } from './PurchaseAI.js';
export { default as FinanceChatAI } from './FinanceChatAI.js';
export { default as DashboardAI } from './DashboardAI.js';
export { default as ForecastAI } from './ForecastAI.js';
export { default as FraudAI } from './FraudAI.js';
export { default as VendorAI } from './VendorAI.js';
export { default as ReportAI } from './ReportAI.js';
export { default as NotificationAI } from './NotificationAI.js';
export { default as EmailAI } from './EmailAI.js';
export { default as OCRAI } from './OCRAI.js';
export { PromptBuilder } from './prompts/PromptBuilder.js';
export { ResponseParser } from './ResponseParser.js';
export { AIValidator } from './validators/AIValidator.js';

// Convenience export for all modules
export const AIModules = {
  aiService,
  expense: ExpenseAI,
  invoice: InvoiceAI,
  purchase: PurchaseAI,
  financeChat: FinanceChatAI,
  dashboard: DashboardAI,
  forecast: ForecastAI,
  fraud: FraudAI,
  vendor: VendorAI,
  report: ReportAI,
  notification: NotificationAI,
  email: EmailAI,
  ocr: OCRAI,
};

export default AIModules;
