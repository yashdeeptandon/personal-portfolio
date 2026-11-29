/**
 * Double opt-in confirmation email. Sent to an address someone typed into
 * the signup form, before we know the owner actually wants the newsletter,
 * so it carries no visitor-supplied text and nothing but the confirm link.
 */

import * as React from "react";
import { Heading, Text } from "@react-email/components";
import { EmailLayout } from "./EmailLayout";
import { Actions, Eyebrow, Signature } from "./parts";
import { generateConfirmUrl } from "../config";
import { NewsletterConfirmParams } from "../types";
import { h2Style, pStyle, captionStyle } from "./styles";

export type NewsletterConfirmEmailProps = NewsletterConfirmParams;

export function NewsletterConfirmEmail({ subscriberId, confirmUrl }: NewsletterConfirmEmailProps) {
  const url = confirmUrl || generateConfirmUrl(subscriberId);

  return (
    <EmailLayout
      title="Confirm your subscription"
      preheader="One click to confirm your newsletter subscription."
      footerNote="You're receiving this because this address was entered on the newsletter signup form."
    >
      <Eyebrow>Newsletter · Confirm</Eyebrow>
      <Heading as="h2" style={h2Style}>
        Confirm your subscription
      </Heading>

      <Text style={pStyle}>
        Someone (hopefully you) asked to subscribe this email address to my newsletter. Confirm
        below and you&apos;re in.
      </Text>

      <Actions primary={{ href: url, label: "Confirm subscription" }} />

      <Text style={{ ...captionStyle, marginTop: "20px" }}>
        This link expires in 7 days. If you didn&apos;t sign up, ignore this email — you won&apos;t be
        subscribed and won&apos;t hear from me again.
      </Text>

      <Signature lead="Thanks," />
    </EmailLayout>
  );
}

export default NewsletterConfirmEmail;
