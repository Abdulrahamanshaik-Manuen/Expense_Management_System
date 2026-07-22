/**
 * AI Module Index
 * Export all AI services
 */

import aiService from './AiService.js';
import ExpenseAI from './ExpenseAI.js';
import InvoiceAI from './InvoiceAI.js';
import PurchaseAI from './PurchaseAI.js';
import FinanceChatAI from './FinanceChatAI.js';
import DashboardAI from './DashboardAI.js';
import ForecastAI from './ForecastAI.js';
import FraudAI from './FraudAI.js';
import VendorAI from './VendorAI.js';
import ReportAI from './ReportAI.js';
import NotificationAI from './NotificationAI.js';
import EmailAI from './EmailAI.js';
import OCRAI from './OCRAI.js';
import { PromptBuilder } from './prompts/PromptBuilder.js';
import { ResponseParser } from './ResponseParser.js';
import { AIValidator } from './validators/AIValidator.js';

export {
  aiService,
  ExpenseAI,
  InvoiceAI,
  PurchaseAI,
  FinanceChatAI,
  DashboardAI,
  ForecastAI,
  FraudAI,
  VendorAI,
  ReportAI,
  NotificationAI,
  EmailAI,
  OCRAI,
  PromptBuilder,
  ResponseParser,
  AIValidator
};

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
