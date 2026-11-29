/**
 * Shared inline-style tokens for React Email templates.
 *
 * Mirrors the site's monochrome design system (src/app/globals.css):
 * black on white, hairline #E0E0E8 borders, square corners, condensed
 * uppercase display type, mono "micro-cap" labels and pill CTAs.
 *
 * Email clients strip <style> class rules unpredictably, so every template
 * composes its markup from these plain style objects. Web fonts are
 * declared in EmailLayout's <head> (Apple Mail / iOS honour them); every
 * stack falls back to system fonts that keep the same character elsewhere.
 */

import type { CSSProperties } from "react";
import { BRAND_COLORS } from "../config";

export const colors = BRAND_COLORS;

export const fonts = {
  sans: "'Roboto Flex', Roboto, -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif",
  display: "'Roboto Flex', 'Roboto Condensed', 'Arial Narrow', 'Helvetica Neue', Arial, sans-serif",
  mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace",
} as const;

// --- Page --------------------------------------------------------------------

export const bodyStyle: CSSProperties = {
  margin: 0,
  padding: "32px 0",
  backgroundColor: colors.SURFACE,
  fontFamily: fonts.sans,
  fontSize: "16px",
  lineHeight: "1.6",
  color: colors.TEXT_PRIMARY,
  WebkitFontSmoothing: "antialiased",
};

export const containerStyle: CSSProperties = {
  maxWidth: "600px",
  margin: "0 auto",
  backgroundColor: colors.WHITE,
  border: `1px solid ${colors.BORDER}`,
};

export const headerStyle: CSSProperties = {
  padding: "28px 36px",
  borderBottom: `1px solid ${colors.PRIMARY}`,
};

export const avatarStyle: CSSProperties = {
  width: "44px",
  height: "44px",
  display: "block",
  border: `1px solid ${colors.BORDER}`,
};

export const headerTitleStyle: CSSProperties = {
  margin: 0,
  fontFamily: fonts.display,
  fontStretch: "85%",
  fontWeight: 700,
  fontSize: "18px",
  lineHeight: "1.1",
  letterSpacing: "0.04em",
  textTransform: "uppercase",
  color: colors.TEXT_PRIMARY,
};

export const roleTagStyle: CSSProperties = {
  margin: "4px 0 0 0",
  fontFamily: fonts.mono,
  fontSize: "11px",
  lineHeight: "1.6",
  letterSpacing: "0.12em",
  textTransform: "uppercase",
  color: colors.TEXT_SECONDARY,
};

export const bodyPaddingStyle: CSSProperties = {
  padding: "40px 36px 36px",
};

export const footerStyle: CSSProperties = {
  padding: "24px 36px 28px",
  borderTop: `1px solid ${colors.BORDER}`,
};

// --- Type --------------------------------------------------------------------

/** Mono micro-cap label: section eyebrows, field labels, meta lines. */
export const eyebrowStyle: CSSProperties = {
  margin: "0 0 12px 0",
  fontFamily: fonts.mono,
  fontSize: "11px",
  fontWeight: 400,
  lineHeight: "1.6",
  letterSpacing: "0.12em",
  textTransform: "uppercase",
  color: colors.TEXT_SECONDARY,
};

/** Condensed uppercase display heading (site `display-md`). */
export const h2Style: CSSProperties = {
  margin: "0 0 20px 0",
  fontFamily: fonts.display,
  fontStretch: "85%",
  fontWeight: 700,
  fontSize: "28px",
  lineHeight: "1.1",
  letterSpacing: "0.02em",
  textTransform: "uppercase",
  color: colors.TEXT_PRIMARY,
};

/** Section heading (site `display-sm`). */
export const h3Style: CSSProperties = {
  margin: "0 0 14px 0",
  fontFamily: fonts.display,
  fontStretch: "90%",
  fontWeight: 700,
  fontSize: "16px",
  lineHeight: "1.2",
  letterSpacing: "0.04em",
  textTransform: "uppercase",
  color: colors.TEXT_PRIMARY,
};

export const pStyle: CSSProperties = {
  margin: "0 0 18px 0",
  fontSize: "16px",
  lineHeight: "1.6",
  color: colors.TEXT_SECONDARY,
};

/** Small secondary copy (site `caption`). */
export const captionStyle: CSSProperties = {
  margin: "0 0 12px 0",
  fontSize: "13px",
  lineHeight: "1.5",
  color: colors.TEXT_SECONDARY,
};

export const strongStyle: CSSProperties = {
  color: colors.TEXT_PRIMARY,
  fontWeight: 600,
};

export const linkStyle: CSSProperties = {
  color: colors.TEXT_PRIMARY,
  textDecoration: "underline",
  textUnderlineOffset: "3px",
};

// --- Blocks ------------------------------------------------------------------

/** Hairline panel, square corners. */
export const cardStyle: CSSProperties = {
  border: `1px solid ${colors.BORDER}`,
  padding: "24px",
  margin: "24px 0",
};

/** Emphasised panel: solid black rule on the left, surface fill. */
export const cardHighlightStyle: CSSProperties = {
  backgroundColor: colors.SURFACE,
  borderLeft: `2px solid ${colors.PRIMARY}`,
  padding: "24px",
  margin: "24px 0",
};

/** Quoted visitor-supplied text. */
export const messageBlockStyle: CSSProperties = {
  whiteSpace: "pre-wrap",
  margin: 0,
  padding: "16px 18px",
  backgroundColor: colors.SURFACE,
  borderLeft: `2px solid ${colors.PRIMARY}`,
  fontSize: "15px",
  lineHeight: "1.6",
  color: colors.TEXT_PRIMARY,
};

/** Key/value rows (label column + value column). */
export const fieldLabelStyle: CSSProperties = {
  ...eyebrowStyle,
  margin: 0,
  width: "130px",
  padding: "10px 12px 10px 0",
  verticalAlign: "top",
  borderBottom: `1px solid ${colors.BORDER}`,
};

export const fieldValueStyle: CSSProperties = {
  margin: 0,
  padding: "8px 0",
  verticalAlign: "top",
  fontSize: "15px",
  lineHeight: "1.5",
  color: colors.TEXT_PRIMARY,
  borderBottom: `1px solid ${colors.BORDER}`,
  wordBreak: "break-word",
};

export const dividerStyle: CSSProperties = {
  border: "none",
  borderTop: `1px solid ${colors.BORDER}`,
  margin: "28px 0",
};

// --- Actions -----------------------------------------------------------------

/** Solid pill CTA (site `button` variant="solid"). */
export const btnStyle: CSSProperties = {
  display: "inline-block",
  padding: "15px 28px",
  backgroundColor: colors.PRIMARY,
  border: `1px solid ${colors.PRIMARY}`,
  borderRadius: "9999px",
  color: colors.WHITE,
  fontFamily: fonts.sans,
  fontSize: "13px",
  fontWeight: 700,
  lineHeight: "1",
  letterSpacing: "0.09em",
  textTransform: "uppercase",
  textDecoration: "none",
  textAlign: "center",
};

/** Ghost pill CTA (site `button` variant="cta"). */
export const btnSecondaryStyle: CSSProperties = {
  ...btnStyle,
  backgroundColor: "transparent",
  color: colors.PRIMARY,
};

export const signatureStyle: CSSProperties = {
  margin: "32px 0 0 0",
  paddingTop: "20px",
  borderTop: `1px solid ${colors.BORDER}`,
  fontSize: "15px",
  lineHeight: "1.6",
  color: colors.TEXT_SECONDARY,
};

/** Square hairline chip, mono caps (site `Badge`). */
export const tagStyle: CSSProperties = {
  display: "inline-block",
  margin: "0 6px 6px 0",
  padding: "3px 8px",
  border: `1px solid ${colors.BORDER}`,
  fontFamily: fonts.mono,
  fontSize: "11px",
  lineHeight: "1.5",
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  color: colors.TEXT_PRIMARY,
};
