/**
 * Notification AI Module
 * Generate intelligent, actionable notifications
 */

import aiService from './AiService.js';
import { PromptBuilder } from './prompts/PromptBuilder.js';

class NotificationAI {
  /**
   * Generate notification
   */
  async generateNotification(type, context) {
    try {
      const { systemPrompt, userPrompt, schema } = 
        PromptBuilder.notificationGeneration(type, context);

      const result = await aiService.generateJSON(userPrompt, {
        systemPrompt,
        jsonSchema: schema,
      });

      const parsed = ResponseParser.parseJSON(result.data);

      return {
        success: true,
        notification: {
          type: parsed?.type || type,
          title: parsed?.title || 'Notification',
          message: parsed?.message || '',
          priority: parsed?.priority || 'medium',
          actionRequired: parsed?.actionRequired || false,
          actionText: parsed?.actionText,
          deeplink: parsed?.deeplink,
        },
      };
    } catch (error) {
      console.error('Notification generation error:', error);
      return this.getFallbackNotification(type, context);
    }
  }

  /**
   * Fallback notification generator
   */
  getFallbackNotification(type, context) {
    const templates = {
      budget_exceeded: {
        title: 'Budget Alert',
        message: `Budget exceeded by ₹${context.amount || 0}`,
        priority: 'high',
        actionRequired: true,
      },
      pending_approval: {
        title: 'Pending Approval',
        message: `${context.count || 1} items awaiting your approval`,
        priority: 'medium',
        actionRequired: true,
      },
      invoice_due: {
        title: 'Invoice Due',
        message: `Invoice of ₹${context.amount || 0} due on ${context.dueDate || 'soon'}`,
        priority: 'high',
        actionRequired: true,
      },
      duplicate_invoice: {
        title: 'Duplicate Detected',
        message: 'Potential duplicate invoice detected',
        priority: 'high',
        actionRequired: true,
      },
      suspicious_expense: {
        title: 'Expense Flagged',
        message: 'An expense requires your review',
        priority: 'medium',
        actionRequired: true,
      },
      payment_reminder: {
        title: 'Payment Reminder',
        message: `Payment of ₹${context.amount || 0} due to ${context.vendor || 'vendor'}`,
        priority: 'medium',
        actionRequired: true,
      },
      cash_shortage: {
        title: 'Cash Shortage Alert',
        message: `Cash balance low: ₹${context.balance || 0}`,
        priority: 'urgent',
        actionRequired: true,
      },
      tax_deadline: {
        title: 'Tax Deadline',
        message: `GST filing due on ${context.dueDate || 'the deadline'}`,
        priority: 'high',
        actionRequired: true,
      },
    };

    const template = templates[type] || templates.pending_approval;

    return {
      success: true,
      notification: {
        type,
        title: template.title,
        message: template.message,
        priority: template.priority,
        actionRequired: template.actionRequired,
        actionText: 'View Details',
        deeplink: `/notifications`,
      },
    };
  }

  /**
   * Generate batch notifications
   */
  async generateBatchNotifications(items) {
    const notifications = [];

    for (const item of items) {
      const notification = await this.generateNotification(item.type, item.context);
      notifications.push({
        ...notification.notification,
        userId: item.userId,
        relatedId: item.relatedId,
        generatedAt: new Date().toISOString(),
      });
    }

    return {
      success: true,
      count: notifications.length,
      notifications,
    };
  }

  /**
   * Generate daily digest
   */
  async generateDailyDigest(summary) {
    const sections = [];

    if (summary.expenses > 0) {
      sections.push(`${summary.expenses} new expenses submitted`);
    }
    if (summary.pendingApprovals > 0) {
      sections.push(`${summary.pendingApprovals} items pending approval`);
    }
    if (summary.budgetAlerts > 0) {
      sections.push(`${summary.budgetAlerts} budget alerts`);
    }
    if (summary.pendingInvoices > 0) {
      sections.push(`${summary.pendingInvoices} invoices pending payment`);
    }

    return {
      success: true,
      digest: {
        title: 'Daily Summary',
        message: sections.length ? sections.join('. ') : 'No significant updates today.',
        priority: summary.urgentCount > 0 ? 'high' : 'medium',
        sections: sections.map(s => ({ text: s })),
        summary: {
          totalExpenses: summary.totalExpenses,
          pendingApprovals: summary.pendingApprovals,
          budgetUtilization: summary.budgetUtilization,
        },
        generatedAt: new Date().toISOString(),
      },
    };
  }

  /**
   * Generate escalation notification
   */
  async generateEscalationNotification(item) {
    return {
      success: true,
      notification: {
        type: 'escalation',
        title: `Escalated: ${item.title || 'Item'}`,
        message: `This item has been escalated due to: ${item.reason || 'pending action'}`,
        priority: 'urgent',
        actionRequired: true,
        actionText: 'Review Now',
        deeplink: item.deeplink || '/approvals',
        metadata: {
          escalatedBy: item.escalatedBy,
          escalatedAt: new Date().toISOString(),
          originalDeadline: item.deadline,
        },
      },
    };
  }
}

export default new NotificationAI();
export { NotificationAI };
