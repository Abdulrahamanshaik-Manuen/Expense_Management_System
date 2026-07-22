/**
 * Email AI Module
 * Generate professional business emails
 */

import aiService from './AiService.js';
import { PromptBuilder } from './prompts/PromptBuilder.js';

class EmailAI {
  /**
   * Generate email
   */
  async generateEmail(type, context) {
    try {
      const { systemPrompt, userPrompt, schema } = 
        PromptBuilder.emailGeneration(type, context);

      const result = await aiService.generateJSON(userPrompt, {
        systemPrompt,
        jsonSchema: schema,
        maxTokens: 2048,
      });

      const parsed = ResponseParser.parseJSON(result.data);

      return {
        success: true,
        email: {
          to: parsed?.to || context.to,
          cc: parsed?.cc || [],
          subject: parsed?.subject || this.getDefaultSubject(type),
          body: parsed?.body || this.getDefaultBody(type, context),
          attachments: parsed?.attachments || [],
        },
      };
    } catch (error) {
      console.error('Email generation error:', error);
      return this.getFallbackEmail(type, context);
    }
  }

  /**
   * Get default subject
   */
  getDefaultSubject(type) {
    const subjects = {
      approval_request: 'Approval Request',
      approval_reminder: 'Reminder: Approval Required',
      expense_rejection: 'Expense Report - Action Required',
      vendor_payment: 'Payment Update',
      purchase_confirmation: 'Purchase Order Confirmation',
      general: 'Regarding Your Request',
    };
    return subjects[type] || subjects.general;
  }

  /**
   * Get default email body
   */
  getDefaultBody(type, context) {
    const templates = {
      approval_request: `
Dear ${context.recipientName || 'Sir/Madam'},

We request your approval for the following:

${context.itemDetails || 'Item details'}

Amount: ₹${context.amount || 0}
Submitted by: ${context.submittedBy || 'N/A'}
Date: ${context.date || new Date().toLocaleDateString('en-IN')}

Please review and provide your decision at your earliest convenience.

Thank you,
${context.senderName || 'Expense Management System'}
      `.trim(),

      expense_rejection: `
Dear ${context.employeeName || 'Employee'},

We regret to inform you that your expense report has been rejected.

Reason: ${context.reason || 'Please contact finance for details'}

Expense Details:
- Description: ${context.description || 'N/A'}
- Amount: ₹${context.amount || 0}
- Submitted on: ${context.submittedDate || 'N/A'}

Please resubmit with the necessary corrections or contact us for clarification.

Best regards,
Finance Department
      `.trim(),

      vendor_payment: `
Dear ${context.vendorName || 'Vendor'},

This is to inform you that a payment has been processed:

Invoice Number: ${context.invoiceNumber || 'N/A'}
Amount: ₹${context.amount || 0}
Payment Date: ${context.paymentDate || new Date().toLocaleDateString('en-IN')}
Reference: ${context.reference || 'N/A'}

Thank you for your business.

Best regards,
Accounts Department
      `.trim(),
    };

    return templates[type] || templates.general;
  }

  /**
   * Fallback email generator
   */
  getFallbackEmail(type, context) {
    return {
      success: true,
      email: {
        to: context.to || '',
        cc: [],
        subject: this.getDefaultSubject(type),
        body: this.getDefaultBody(type, context),
        attachments: [],
      },
    };
  }

  /**
   * Generate bulk emails
   */
  async generateBulkEmails(emailConfigs) {
    const emails = [];

    for (const config of emailConfigs) {
      const email = await this.generateEmail(config.type, config.context);
      emails.push({
        ...email.email,
        batchId: config.batchId,
      });
    }

    return {
      success: true,
      count: emails.length,
      emails,
    };
  }

  /**
   * Generate follow-up email
   */
  async generateFollowUp(originalEmail, daysSince) {
    const context = {
      recipientName: originalEmail.recipientName,
      originalSubject: originalEmail.subject,
      daysSince: daysSince || 3,
    };

    return {
      success: true,
      email: {
        to: originalEmail.to,
        cc: [],
        subject: `Follow-up: ${originalEmail.subject}`,
        body: `
Dear ${context.recipientName},

I hope this email finds you well.

I wanted to follow up on my previous email regarding "${context.originalSubject}" sent ${context.daysSince} days ago.

Kindly let me know if you need any additional information.

Thank you for your time.

Best regards,
${originalEmail.senderName || 'Expense Management System'}
        `.trim(),
        attachments: [],
      },
    };
  }
}

export default new EmailAI();
export { EmailAI };
