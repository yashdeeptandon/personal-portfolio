/**
 * One-time sign-in / verification code for the admin's second factor.
 *
 * Deliberately minimal: the code, its lifetime and what to do if the
 * request wasn't yours. No links (nothing to phish with, nothing for mail
 * scanners to prefetch) and the code never appears in the subject line, so
 * it doesn't leak into notification previews or provider logs.
 */

import * as React from "react";
import { Heading, Text, Section } from "@react-email/components";
import { EmailLayout } from "./EmailLayout";
import { TwoFactorCodeParams } from "../types";
import { h2Style, pStyle, signatureStyle, colors, cardHighlightStyle } from "./styles";

export type TwoFactorCodeEmailProps = TwoFactorCodeParams;

const PURPOSE_COPY: Record<TwoFactorCodeParams["purpose"], { title: string; lead: string }> = {
  login: {
    title: "Your sign-in code",
    lead: "Use this code to finish signing in to the admin panel.",
  },
  enroll: {
    title: "Confirm two-factor setup",
    lead: "Use this code to confirm your email address for two-factor authentication.",
  },
  stepup: {
    title: "Confirm a security change",
    lead: "Use this code to confirm a change to your account's security settings.",
  },
};

const codeStyle: React.CSSProperties = {
  margin: 0,
  fontFamily: "'SFMono-Regular', Menlo, Consolas, 'Liberation Mono', monospace",
  fontSize: "34px",
  fontWeight: 700,
  letterSpacing: "10px",
  color: colors.TEXT_PRIMARY,
  textAlign: "center",
};

export function TwoFactorCodeEmail({ code, purpose, expiresInMinutes }: TwoFactorCodeEmailProps) {
  const copy = PURPOSE_COPY[purpose];
  return (
    <EmailLayout
      title={copy.title}
      preheader={`${copy.title} — expires in ${expiresInMinutes} minutes.`}
      footerNote="This is an automated security message for the site administrator."
    >
      <Heading as="h2" style={h2Style}>
        {copy.title}
      </Heading>

      <Text style={pStyle}>{copy.lead}</Text>

      <Section style={{ ...cardHighlightStyle, textAlign: "center", padding: "22px 16px", margin: "24px 0" }}>
        <Text style={codeStyle}>{code}</Text>
      </Section>

      <Text style={{ fontSize: "14px", color: colors.TEXT_SECONDARY }}>
        This code expires in {expiresInMinutes} minutes and can be used once. Never share it —
        nobody legitimate will ever ask you for it.
      </Text>

      <Text style={{ fontSize: "14px", color: colors.TEXT_SECONDARY }}>
        Didn&apos;t try to sign in? Someone may know your password. Change it right away and review
        your two-factor settings.
      </Text>

      <Text style={signatureStyle}>
        <strong style={{ color: colors.TEXT_PRIMARY }}>Portfolio security</strong>
      </Text>
    </EmailLayout>
  );
}

export default TwoFactorCodeEmail;
