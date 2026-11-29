/**
 * Welcome email sent to new newsletter subscribers.
 */

import * as React from "react";
import { Heading, Text, Section } from "@react-email/components";
import { EmailLayout } from "./EmailLayout";
import { Actions, Eyebrow, Fields, Signature } from "./parts";
import { generateUnsubscribeUrl } from "../config";
import { NewsletterWelcomeParams } from "../types";
import { SITE_URL, BLOG } from "@/lib/site";
import { h2Style, h3Style, pStyle, cardStyle, captionStyle } from "./styles";

export type NewsletterWelcomeEmailProps = NewsletterWelcomeParams;

export function NewsletterWelcomeEmail({ name, subscriberId, preferences, unsubscribeUrl }: NewsletterWelcomeEmailProps) {
  const displayName = name || "there";
  const finalUnsubscribeUrl = unsubscribeUrl || generateUnsubscribeUrl(subscriberId);

  const expect: [string, string][] = [];
  if (preferences?.blogUpdates !== false) expect.push(["Articles", `New posts from the ${BLOG.title}`]);
  if (preferences?.projectUpdates !== false) expect.push(["Projects", "What I'm building and what I learn"]);
  if (preferences?.newsletter !== false) expect.push(["Roundups", "An occasional digest — never spam"]);

  return (
    <EmailLayout
      title="Welcome to the newsletter"
      preheader={`Welcome, ${displayName}. You're subscribed.`}
      footerNote="You're receiving this because you confirmed a newsletter subscription."
      unsubscribeUrl={finalUnsubscribeUrl}
    >
      <Eyebrow>Newsletter · Subscribed</Eyebrow>
      <Heading as="h2" style={h2Style}>
        Welcome aboard
      </Heading>

      <Text style={pStyle}>Hi {displayName},</Text>
      <Text style={pStyle}>
        Thanks for subscribing. I write about building scalable web applications, developer
        tooling and the craft of shipping software — I&apos;ll only email when there&apos;s something
        worth reading.
      </Text>

      {expect.length > 0 && (
        <Section style={cardStyle}>
          <Heading as="h3" style={h3Style}>
            What to expect
          </Heading>
          <Fields rows={expect} />
        </Section>
      )}

      <Actions
        primary={{ href: `${SITE_URL}${BLOG.path}`, label: `Read the ${BLOG.title}` }}
        secondary={{ href: SITE_URL, label: "Visit portfolio" }}
      />

      <Text style={{ ...captionStyle, marginTop: "24px" }}>
        You can unsubscribe at any time with the link at the bottom of every email.
      </Text>

      <Signature lead="Glad to have you here," />
    </EmailLayout>
  );
}

export default NewsletterWelcomeEmail;
