import { Document } from "mongoose";
import type { JSONContent } from "@tiptap/core";
import type { BlogSeo, BlogStatus, CoverImage, TocItem } from "./blog";

// User Types
export interface IUser extends Omit<Document, '_id'> {
  _id: string;
  email: string;
  password: string;
  name: string;
  role: "admin" | "user";
  isActive: boolean;
  lastLogin?: Date;
  passwordChangedAt?: Date | null;
  sessionVersion: number;
  twoFactor?: IUserTwoFactor;
  createdAt: Date;
  updatedAt: Date;
}

export type TwoFactorMethod = "email" | "totp";

export interface IUserTwoFactor {
  enabled: boolean;
  method: TwoFactorMethod | null;
  totpSecretEnc?: string | null;
  totpLastStep?: number | null;
  recoveryCodes?: { hash: string; usedAt: Date | null }[];
  enabledAt?: Date | null;
  methodChangedAt?: Date | null;
  recoveryCodesGeneratedAt?: Date | null;
}

// Blog Types
export interface IBlog extends Omit<Document, "_id"> {
  _id: string;
  title: string;
  subtitle?: string;
  slug: string;
  previousSlugs: string[];
  slugLocked: boolean;
  contentJson: JSONContent | null;
  draftJson: JSONContent | null;
  contentHtml: string;
  contentText: string;
  /** @deprecated legacy HTML body */
  content?: string;
  toc: TocItem[];
  wordCount: number;
  readTime: number;
  excerpt: string;
  coverImage?: CoverImage | null;
  /** @deprecated use coverImage */
  featuredImage?: string | null;
  tags: string[];
  category: string;
  featured: boolean;
  status: BlogStatus;
  publishedAt?: Date;
  scheduledFor?: Date;
  author: string;
  views: number;
  likes: number;
  seo: BlogSeo;
  version: number;
  notifiedAt?: Date;
  pendingNotify: boolean;
  createdAt: Date;
  updatedAt: Date;
}

// Project Types
export interface IProject extends Omit<Document, '_id'> {
  _id: string;
  title: string;
  slug: string;
  description: string;
  shortDescription: string;
  featuredImage?: string;
  images: string[];
  technologies: string[];
  category: string;
  status: "planning" | "in-progress" | "completed" | "archived";
  githubUrl?: string;
  liveUrl?: string;
  demoUrl?: string;
  startDate: Date;
  endDate?: Date;
  featured: boolean;
  order: number;
  seo: {
    metaTitle?: string;
    metaDescription?: string;
    keywords?: string[];
  };
  createdAt: Date;
  updatedAt: Date;
}

// Testimonial Types
export interface ITestimonial extends Omit<Document, '_id'> {
  _id: string;
  name: string;
  email: string;
  company?: string;
  position?: string;
  avatar?: string;
  content: string;
  rating: number;
  status: "pending" | "approved" | "rejected";
  featured: boolean;
  order: number;
  projectId?: string;
  linkedinUrl?: string;
  createdAt: Date;
  updatedAt: Date;
}

// Contact Types
export interface IContact extends Omit<Document, '_id'> {
  _id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  phone?: string;
  company?: string;
  status: "new" | "read" | "replied" | "archived";
  priority: "low" | "medium" | "high";
  source: "website" | "linkedin" | "email" | "referral" | "other";
  ipAddress?: string;
  userAgent?: string;
  replies?: {
    message: string;
    sentAt: Date;
    sentBy?: string;
  }[];
  createdAt: Date;
  updatedAt: Date;
}

// Newsletter Types
export interface INewsletter extends Omit<Document, '_id'> {
  _id: string;
  email: string;
  name?: string;
  status: "pending" | "active" | "unsubscribed" | "bounced";
  source: "website" | "blog" | "social" | "referral";
  preferences: {
    blogUpdates: boolean;
    projectUpdates: boolean;
    newsletter: boolean;
  };
  subscribedAt: Date;
  unsubscribedAt?: Date;
  confirmedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

// Analytics Types
export interface IAnalytics extends Omit<Document, '_id'> {
  _id: string;
  type:
    | "page_view"
    | "blog_view"
    | "project_view"
    | "contact_form"
    | "download"
    | "click";
  path: string;
  referrer?: string;
  userAgent?: string;
  ipAddress?: string;
  country?: string;
  city?: string;
  device?: string;
  browser?: string;
  os?: string;
  sessionId?: string;
  userId?: string;
  metadata?: Record<string, any>;
  timestamp: Date;
  createdAt: Date;
}

// API Response Types
export interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data?: T;
  error?: string;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// Pagination Types
export interface PaginationQuery {
  page?: number;
  limit?: number;
  sort?: string;
  order?: "asc" | "desc";
  search?: string;
  filter?: Record<string, any>;
}

// File Upload Types
export interface FileUpload {
  fieldname: string;
  originalname: string;
  encoding: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

// Email Types
export interface EmailTemplate {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  attachments?: Array<{
    filename: string;
    content: Buffer | string;
    contentType?: string;
  }>;
}

// SEO Types
export interface SEOData {
  title: string;
  description: string;
  keywords?: string[];
  ogImage?: string;
  ogType?: string;
  canonicalUrl?: string;
  noIndex?: boolean;
}

// Cache Types
export interface CacheOptions {
  ttl?: number; // Time to live in seconds
  key: string;
  tags?: string[];
}

// Settings Types
export interface ISettings extends Omit<Document, '_id'> {
  _id: string;
  // Site Information
  siteName: string;
  siteDescription: string;
  siteUrl: string;
  siteLogo?: string;
  favicon?: string;
  resumeUrl?: string;

  // Contact Information
  contactEmail: string;
  contactPhone?: string;
  contactAddress?: string;

  // Social Media Links
  socialMedia: {
    github?: string;
    linkedin?: string;
    twitter?: string;
    instagram?: string;
    youtube?: string;
    website?: string;
  };

  // SEO Settings
  seo: {
    metaTitle?: string;
    metaDescription?: string;
    keywords?: string[];
    ogImage?: string;
  };

  // Analytics
  analytics: {
    googleAnalyticsId?: string;
    googleTagManagerId?: string;
    facebookPixelId?: string;
  };

  // Email Settings
  email: {
    fromName?: string;
    fromEmail?: string;
    replyToEmail?: string;
  };

  // Feature Flags
  features: {
    blogEnabled: boolean;
    projectsEnabled: boolean;
    testimonialsEnabled: boolean;
    contactFormEnabled: boolean;
    newsletterEnabled: boolean;
    commentsEnabled: boolean;
  };

  // Maintenance Mode
  maintenance: {
    enabled: boolean;
    message: string;
    allowedIPs: string[];
  };

  // Theme Settings
  theme: {
    primaryColor: string;
    secondaryColor: string;
    darkMode: boolean;
  };

  createdAt: Date;
  updatedAt: Date;
}

// Rate Limiting Types
export interface RateLimitConfig {
  windowMs: number;
  max: number;
  message?: string;
  standardHeaders?: boolean;
  legacyHeaders?: boolean;
}
