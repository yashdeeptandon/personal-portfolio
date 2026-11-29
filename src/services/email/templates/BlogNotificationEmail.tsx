/**
 * Notification email sent to newsletter subscribers when a new blog post is published.
 */

import * as React from "react";
import { Heading, Text, Link, Section } from "@react-email/components";
import { EmailLayout } from "./EmailLayout";
import { Actions, Eyebrow, Signature } from "./parts";
import { formatEmailDate, generateUnsubscribeUrl } from "../config";
import { BlogNotificationParams } from "../types";
import { SITE_URL, BLOG } from "@/lib/site";
import { h2Style, pStyle, cardHighlightStyle, tagStyle, eyebrowStyle, colors } from "./styles";

export type BlogNotificationEmailProps = BlogNotificationParams;

export function BlogNotificationEmail({ blogPost, subscriber, unsubscribeUrl }: BlogNotificationEmailProps) {
  const displayName = subscriber?.name || "there";
  const finalUnsubscribeUrl =
    unsubscribeUrl || (subscriber?.subscriberId ? generateUnsubscribeUrl(subscriber.subscriberId) : undefined);
  const blogUrl = `${SITE_URL}${BLOG.path}/${blogPost.slug}`;
  const meta = [
    blogPost.author,
    formatEmailDate(blogPost.publishedAt),
    blogPost.readTime ? `${blogPost.readTime} min read` : null,
  ]
    .filter(Boolean)
    .join("  ·  ");

  return (
    <EmailLayout
      title={blogPost.title}
      preheader={`${blogPost.title} — ${blogPost.excerpt.slice(0, 100)}`}
      footerNote="You're receiving this because you subscribed to blog updates."
      unsubscribeUrl={finalUnsubscribeUrl}
    >
      <Eyebrow>{BLOG.title} · New post</Eyebrow>
      <Text style={pStyle}>Hi {displayName}, I just published something new:</Text>

      <Section style={cardHighlightStyle}>
        <Heading as="h2" style={{ ...h2Style, fontSize: "26px", margin: "0 0 14px 0" }}>
          <Link href={blogUrl} style={{ color: colors.TEXT_PRIMARY, textDecoration: "none" }}>
            {blogPost.title}
          </Link>
        </Heading>

        <Text style={{ ...eyebrowStyle, margin: "0 0 16px 0" }}>{meta}</Text>

        <Text style={{ ...pStyle, margin: "0 0 16px 0" }}>{blogPost.excerpt}</Text>

        {blogPost.tags && blogPost.tags.length > 0 && (
          <Text style={{ margin: 0 }}>
            {blogPost.tags.map((tag) => (
              <span key={tag} style={tagStyle}>
                {tag}
              </span>
            ))}
          </Text>
        )}
      </Section>

      <Actions
        primary={{ href: blogUrl, label: "Read article" }}
        secondary={{ href: `${SITE_URL}${BLOG.path}`, label: "All posts" }}
      />

      <Text style={{ ...pStyle, fontSize: "14px", marginTop: "24px" }}>
        Questions or feedback? Just reply — it comes straight to me.
      </Text>

      <Signature lead="Happy reading," />
    </EmailLayout>
  );
}

export default BlogNotificationEmail;
