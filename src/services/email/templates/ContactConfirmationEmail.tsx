/**
 * Auto-reply sent to the visitor after they submit the contact form.
 */

import * as React from "react";
import { Heading, Text, Section } from "@react-email/components";
import { EmailLayout } from "./EmailLayout";
import { Actions, Eyebrow, Fields, Signature } from "./parts";
import { truncateText } from "../config";
import { ContactConfirmationParams } from "../types";
import { SITE_URL, BLOG } from "@/lib/site";
import { h2Style, h3Style, pStyle, cardStyle, messageBlockStyle, captionStyle, strongStyle } from "./styles";

export type ContactConfirmationEmailProps = ContactConfirmationParams;

export function ContactConfirmationEmail({
  contactData,
  submissionId,
  expectedResponseTime,
}: ContactConfirmationEmailProps) {
  const responseTime = expectedResponseTime || "24–48 hours";

  return (
    <EmailLayout
      title="Message received"
      preheader={`Thanks for getting in touch, ${contactData.name}. I'll reply within ${responseTime}.`}
      footerNote="You're receiving this because this address was entered on my contact form."
    >
      <Eyebrow>Contact · Received</Eyebrow>
      <Heading as="h2" style={h2Style}>
        Thanks for reaching out
      </Heading>

      <Text style={pStyle}>Hi {contactData.name},</Text>
      <Text style={pStyle}>
        Your message arrived safely. I read every one personally and usually reply within{" "}
        <span style={strongStyle}>{responseTime}</span> at{" "}
        <span style={strongStyle}>{contactData.email}</span>.
      </Text>

      <Section style={cardStyle}>
        <Heading as="h3" style={h3Style}>
          Your message
        </Heading>
        {contactData.subject && <Fields rows={[["Subject", contactData.subject]]} />}
        <Text style={{ ...messageBlockStyle, marginTop: contactData.subject ? "16px" : 0 }}>
          {truncateText(contactData.message, 300)}
        </Text>
        <Text style={{ ...captionStyle, margin: "14px 0 0 0" }}>
          Reference <span style={strongStyle}>{submissionId}</span> — mention it if you reply with
          anything to add.
        </Text>
      </Section>

      <Text style={pStyle}>In the meantime, have a look around:</Text>

      <Actions
        primary={{ href: SITE_URL, label: "Visit portfolio" }}
        secondary={{ href: `${SITE_URL}${BLOG.path}`, label: `Read the ${BLOG.title}` }}
      />

      <Signature lead="Talk soon," />
    </EmailLayout>
  );
}

export default ContactConfirmationEmail;
