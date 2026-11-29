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
import { Eyebrow } from "./parts";
import { TwoFactorCodeParams } from "../types";
import { h2Style, pStyle, captionStyle, fonts, colors, strongStyle } from "./styles";

export type TwoFactorCodeEmailProps = TwoFactorCodeParams;

const PURPOSE_COPY: Record<TwoFactorCodeParams["purpose"], { eyebrow: string; title: string; lead: string }> = {
  login: {
    eyebrow: "Security · Sign-in",
    title: "Your sign-in code",
    lead: "Use this code to finish signing in to the admin panel.",
  },
  enroll: {
    eyebrow: "Security · Two-factor setup",
    title: "Confirm your email",
    lead: "Use this code to confirm your email address for two-factor authentication.",
  },
  stepup: {
    eyebrow: "Security · Confirm change",
    title: "Confirm a security change",
    lead: "Use this code to confirm a change to your account's security settings.",
  },
};

const codeBoxStyle: React.CSSProperties = {
  margin: "28px 0",
  padding: "26px 16px",
  border: `1px solid ${colors.PRIMARY}`,
  textAlign: "center",
};

const codeStyle: React.CSSProperties = {
  margin: 0,
  fontFamily: fonts.mono,
  fontSize: "36px",
  fontWeight: 700,
  lineHeight: "1",
  letterSpacing: "12px",
  // Offset the trailing letter-spacing so the digits sit centred.
  paddingLeft: "12px",
  color: colors.TEXT_PRIMARY,
};

export function TwoFactorCodeEmail({ code, purpose, expiresInMinutes }: TwoFactorCodeEmailProps) {
  const copy = PURPOSE_COPY[purpose];
  return (
    <EmailLayout
      title={copy.title}
      preheader={`${copy.title} — expires in ${expiresInMinutes} minutes.`}
      footerNote="Automated security message for the site administrator."
    >
      <Eyebrow>{copy.eyebrow}</Eyebrow>
      <Heading as="h2" style={h2Style}>
        {copy.title}
      </Heading>

      <Text style={pStyle}>{copy.lead}</Text>

      <Section style={codeBoxStyle}>
        <Text style={codeStyle}>{code}</Text>
      </Section>

      <Text style={captionStyle}>
        Expires in <span style={strongStyle}>{expiresInMinutes} minutes</span> and works once. Never
        share it — nobody legitimate will ever ask you for it.
      </Text>
      <Text style={captionStyle}>
        Didn&apos;t try to sign in? Someone may know your password. Change it right away and review
        your two-factor settings.
      </Text>
    </EmailLayout>
  );
}

export default TwoFactorCodeEmail;
