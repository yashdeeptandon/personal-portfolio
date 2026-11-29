/**
 * Email Service Configuration
 * 
 * Configuration constants and utilities for the email service.
 * This file contains all email-related constants and configuration helpers.
 */

import { EmailConfig, EmailValidationResult } from './types';
import { createConfirmToken, createUnsubscribeToken } from '@/lib/newsletter/unsubscribeToken';

// Email template constants (matching existing EMAIL_TEMPLATES in constants.ts)
export const EMAIL_TEMPLATES = {
  CONTACT_CONFIRMATION: 'contact-confirmation',
  CONTACT_NOTIFICATION: 'contact-notification',
  NEWSLETTER_WELCOME: 'newsletter-welcome',
  NEWSLETTER_UNSUBSCRIBE: 'newsletter-unsubscribe',
  TESTIMONIAL_CONFIRMATION: 'testimonial-confirmation',
  BLOG_NOTIFICATION: 'blog-notification',
  GENERIC: 'generic'
} as const;

// Resend API configuration
export const RESEND_CONFIG = {
  MAX_RECIPIENTS: 50,
  TIMEOUT: 30000, // 30 seconds
} as const;

// Email validation patterns
export const EMAIL_PATTERNS = {
  EMAIL: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  NAME: /^[a-zA-Z\s\-'\.]{1,100}$/,
  SUBJECT: /^.{1,200}$/,
} as const;

// Default email settings
export const DEFAULT_EMAIL_SETTINGS = {
  EXPECTED_RESPONSE_TIME: '24-48 hours',
  MAX_MESSAGE_LENGTH: 5000,
  MAX_SUBJECT_LENGTH: 200,
  MAX_NAME_LENGTH: 100,
} as const;

// Brand colors for email templates — the site's monochrome palette
// (light-theme tokens in src/app/globals.css). Status colours are greys on
// purpose: the site never uses hue to convey meaning.
export const BRAND_COLORS = {
  PRIMARY: '#000000',
  SECONDARY: '#1A1A1D',
  SUCCESS: '#000000',
  WARNING: '#4A4A4F',
  ERROR: '#000000',
  TEXT_PRIMARY: '#000000',
  TEXT_SECONDARY: '#5A5A5F',
  TEXT_MUTE: '#8A8A90',
  BORDER: '#E0E0E8',
  SURFACE: '#F6F6F9',
  BACKGROUND: '#F6F6F9',
  WHITE: '#FFFFFF',
} as const;

/**
 * Get email configuration from environment variables
 */
export function getEmailConfig(): EmailConfig {
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.FROM_EMAIL;
  const fromName = process.env.FROM_NAME;

  if (!apiKey) {
    throw new Error('RESEND_API_KEY environment variable is required');
  }

  if (!fromEmail) {
    throw new Error('FROM_EMAIL environment variable is required');
  }

  if (!fromName) {
    throw new Error('FROM_NAME environment variable is required');
  }

  return {
    apiKey,
    fromEmail,
    fromName,
  };
}

/**
 * Validate email configuration
 */
export function validateEmailConfig(): EmailValidationResult {
  const errors: string[] = [];

  try {
    getEmailConfig();
  } catch (error) {
    errors.push(error instanceof Error ? error.message : 'Invalid email configuration');
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Validate email address
 */
export function validateEmailAddress(email: string): boolean {
  return EMAIL_PATTERNS.EMAIL.test(email);
}

/**
 * Validate multiple email addresses
 */
export function validateEmailAddresses(emails: string | string[]): EmailValidationResult {
  const emailArray = Array.isArray(emails) ? emails : [emails];
  const errors: string[] = [];

  for (const email of emailArray) {
    if (!validateEmailAddress(email)) {
      errors.push(`Invalid email address: ${email}`);
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

/**
 * Sanitize email content
 */
export function sanitizeEmailContent(content: string): string {
  return content
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
    .replace(/javascript:/gi, '')
    // Event-handler attributes only (` onclick=`), i.e. preceded by whitespace.
    // The old /on\w+\s*=/ also matched inside `content=` and broke every
    // <meta content="…"> tag React Email emits.
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .trim();
}

/**
 * Format email address with name
 */
export function formatEmailAddress(email: string, name?: string): string {
  if (!name) {
    return email;
  }
  return `"${name}" <${email}>`;
}

/**
 * Generate unsubscribe URL
 */
export function generateUnsubscribeUrl(subscriberId: string, baseUrl?: string): string {
  const base = baseUrl || process.env.NEXTAUTH_URL || 'http://localhost:3000';
  // Signed token: only server-issued links can unsubscribe a subscriber.
  return `${base}/unsubscribe?token=${encodeURIComponent(createUnsubscribeToken(subscriberId))}`;
}

/**
 * Generate the double opt-in confirmation URL (signed, expires in 7 days).
 */
export function generateConfirmUrl(subscriberId: string, baseUrl?: string): string {
  const base = baseUrl || process.env.NEXTAUTH_URL || 'http://localhost:3000';
  return `${base}/newsletter/confirm?token=${encodeURIComponent(createConfirmToken(subscriberId))}`;
}

/**
 * Generate email tracking pixel URL (for future analytics)
 */
export function generateTrackingPixelUrl(emailId: string, baseUrl?: string): string {
  const base = baseUrl || process.env.NEXTAUTH_URL || 'http://localhost:3000';
  return `${base}/api/email/track/open?id=${emailId}`;
}

/**
 * Get email template path
 */
export function getTemplatePath(templateType: string): string {
  return `/templates/email/${templateType}`;
}

/**
 * Format date for email display
 */
export function formatEmailDate(date: Date): string {
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Truncate text for email preview
 */
export function truncateText(text: string, maxLength: number = 150): string {
  if (text.length <= maxLength) {
    return text;
  }
  return text.substring(0, maxLength).trim() + '...';
}
