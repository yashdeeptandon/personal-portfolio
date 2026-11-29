/**
 * Double opt-in confirmation email. Sent to an address someone typed into
 * the signup form, before we know the owner actually wants the newsletter,
 * so it carries no visitor-supplied text and nothing but the confirm link.
 */

import * as React from "react";
import { Heading, Text, Button, Section } from "@react-email/components";
import { EmailLayout } from "./EmailLayout";
import { generateConfirmUrl } from "../config";
import { NewsletterConfirmParams } from "../types";
import { h2Style, pStyle, btnStyle, signatureStyle, colors } from "./styles";

export type NewsletterConfirmEmailProps = NewsletterConfirmParams;

export function NewsletterConfirmEmail({ subscriberId, confirmUrl }: NewsletterConfirmEmailProps) {
  const url = confirmUrl || generateConfirmUrl(subscriberId);

  return (
    <EmailLayout
      title="Confirm your subscription"
      preheader="One click to confirm your newsletter subscription."
      footerNote="You're receiving this because this address was entered on the newsletter signup form."
    >
      <Heading as="h2" style={h2Style}>
        Confirm your subscription
      </Heading>

      <Text style={pStyle}>
        Someone (hopefully you) asked to subscribe this email address to my newsletter. Please
        confirm by clicking the button below.
      </Text>

      <Section style={{ textAlign: "center", margin: "28px 0" }}>
        <Button href={url} style={btnStyle}>
          Confirm subscription
        </Button>
      </Section>

      <Text style={{ fontSize: "14px", color: colors.TEXT_SECONDARY }}>
        This link expires in 7 days. If you didn&apos;t sign up, just ignore this email — you
        won&apos;t be subscribed and won&apos;t hear from me again.
      </Text>

      <Text style={signatureStyle}>
        Thanks,
        <br />
        <strong style={{ color: colors.TEXT_PRIMARY }}>Yashdeep</strong>
      </Text>
    </EmailLayout>
  );
}

export default NewsletterConfirmEmail;
