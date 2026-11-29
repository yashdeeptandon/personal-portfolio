/**
 * Email Service Index
 * 
 * Main entry point for the email service.
 * Provides a clean, unified interface for all email functionality.
 */

// Export the main service functions
export {
  sendContactNotification,
  sendContactConfirmation,
  sendNewsletterWelcome,
  sendNewsletterConfirmation,
  sendBlogNotification,
  sendGenericEmail,
  sendTwoFactorCode,
  sendEmail,
  emailService
} from './service';

// Export types for external use
export type {
  EmailData,
  EmailResponse,
  EmailServiceError,
  ContactFormData,
  ContactNotificationParams,
  ContactConfirmationParams,
  NewsletterWelcomeParams,
  NewsletterConfirmParams,
  BlogNotificationParams,
  GenericEmailParams,
  TwoFactorCodeParams,
  EmailTemplateType,
  EmailTemplate,
  EmailConfig,
  EmailValidationResult
} from './types';

// Export configuration utilities
export {
  EMAIL_TEMPLATES,
  RESEND_CONFIG,
  BRAND_COLORS,
  getEmailConfig,
  validateEmailConfig,
  validateEmailAddress,
  validateEmailAddresses,
  sanitizeEmailContent,
  formatEmailAddress,
  generateUnsubscribeUrl,
  generateConfirmUrl,
  formatEmailDate,
  truncateText
} from './config';

// Export template functions
export {
  generateContactNotificationTemplate,
  generateContactConfirmationTemplate,
  generateNewsletterWelcomeTemplate,
  generateNewsletterConfirmTemplate,
  generateBlogNotificationTemplate,
  generateEmailTemplate,
  getTemplateGenerator,
  TEMPLATE_REGISTRY
} from './templates';

// Default export for convenience
export { emailService as default } from './service';
