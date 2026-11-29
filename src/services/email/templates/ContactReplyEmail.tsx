/**
 * Reply sent from the admin contact dashboard to a visitor who submitted
 * the contact form.
 */

import * as React from "react";
import { Heading, Text, Section } from "@react-email/components";
import { EmailLayout } from "./EmailLayout";
import { Eyebrow, Signature } from "./parts";
import { h2Style, pStyle, messageBlockStyle, captionStyle } from "./styles";

export interface ContactReplyEmailProps {
  name: string;
  originalSubject: string;
  originalMessage: string;
  replyMessage: string;
}

export function ContactReplyEmail({ name, originalSubject, originalMessage, replyMessage }: ContactReplyEmailProps) {
  return (
    <EmailLayout
      title={`Re: ${originalSubject}`}
      preheader={`Yashdeep replied to your message: ${originalSubject}`}
      footerNote="Just reply to this email to continue the conversation."
    >
      <Eyebrow>Re: {originalSubject}</Eyebrow>
      <Heading as="h2" style={h2Style}>
        Hi {name},
      </Heading>

      <Text style={{ ...pStyle, color: "#000000", whiteSpace: "pre-wrap" }}>{replyMessage}</Text>

      <Signature lead="Best," />

      <Section style={{ margin: "32px 0 0 0" }}>
        <Eyebrow>Your original message</Eyebrow>
        <Text style={{ ...messageBlockStyle, color: "#5A5A5F" }}>{originalMessage}</Text>
        <Text style={{ ...captionStyle, margin: "12px 0 0 0" }}>Subject: {originalSubject}</Text>
      </Section>
    </EmailLayout>
  );
}

export default ContactReplyEmail;
