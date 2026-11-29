/**
 * Admin notification email — sent to ADMIN_EMAIL when someone submits the contact form.
 */

import * as React from "react";
import { Heading, Text, Link, Section } from "@react-email/components";
import { EmailLayout } from "./EmailLayout";
import { Actions, Eyebrow, Fields } from "./parts";
import { formatEmailDate, truncateText } from "../config";
import { ContactNotificationParams } from "../types";
import { SITE_URL } from "@/lib/site";
import { h2Style, h3Style, cardStyle, messageBlockStyle, captionStyle, linkStyle } from "./styles";

export type ContactNotificationEmailProps = ContactNotificationParams;

export function ContactNotificationEmail({
  contactData,
  submissionId,
  submissionDate,
  ipAddress,
  userAgent,
}: ContactNotificationEmailProps) {
  const date = submissionDate || new Date();

  return (
    <EmailLayout
      title="New contact form submission"
      preheader={`New message from ${contactData.name} — ${truncateText(contactData.message, 100)}`}
      footerNote="Automated notification from your portfolio contact form."
    >
      <Eyebrow>Contact · New message</Eyebrow>
      <Heading as="h2" style={h2Style}>
        Message from {contactData.name}
      </Heading>

      <Fields
        rows={[
          ["Name", contactData.name],
          [
            "Email",
            <Link key="e" href={`mailto:${contactData.email}`} style={linkStyle}>
              {contactData.email}
            </Link>,
          ],
          ["Phone", contactData.phone],
          ["Company", contactData.company],
          ["Subject", contactData.subject],
        ]}
      />

      <Section style={{ margin: "28px 0 0 0" }}>
        <Heading as="h3" style={h3Style}>
          Message
        </Heading>
        <Text style={messageBlockStyle}>{contactData.message}</Text>
      </Section>

      <Actions
        primary={{
          href: `mailto:${contactData.email}?subject=${encodeURIComponent(`Re: ${contactData.subject || "Your inquiry"}`)}`,
          label: `Reply to ${contactData.name.split(" ")[0]}`,
        }}
        secondary={{ href: `${SITE_URL}/admin/contact`, label: "Open in admin" }}
      />

      <Section style={cardStyle}>
        <Eyebrow>Submission</Eyebrow>
        <Fields
          rows={[
            ["Reference", submissionId],
            ["Received", formatEmailDate(date)],
            ["IP address", ipAddress],
          ]}
        />
        {userAgent && (
          <Text style={{ ...captionStyle, margin: "12px 0 0 0" }}>{truncateText(userAgent, 120)}</Text>
        )}
      </Section>
    </EmailLayout>
  );
}

export default ContactNotificationEmail;
