/**
 * Shared layout for every transactional email in the app.
 * Owns the <html>/<head>/header/footer once; individual templates only
 * ever provide their own body content via `children`.
 *
 * Visual language matches the site: white sheet with a hairline frame,
 * black rule under a wordmark header, mono micro-cap footer.
 */

import * as React from "react";
import { Html, Head, Preview, Body, Container, Section, Text, Link, Img, Row, Column } from "@react-email/components";
import { SITE_URL, AUTHOR, BLOG } from "@/lib/site";
import {
  bodyStyle,
  containerStyle,
  headerStyle,
  headerTitleStyle,
  bodyPaddingStyle,
  footerStyle,
  avatarStyle,
  roleTagStyle,
  eyebrowStyle,
  colors,
} from "./styles";

const AVATAR_URL = `${SITE_URL}/email-avatar.jpg`;

/**
 * The site's self-hosted fonts. Clients that support remote web fonts
 * (Apple Mail, iOS Mail, some Outlook builds) render the real typefaces;
 * the rest use the fallback stacks in styles.ts.
 */
const FONT_CSS = `
@font-face { font-family: 'Roboto Flex'; font-style: normal; font-weight: 100 1000; font-stretch: 25% 151%; font-display: swap; src: url('${SITE_URL}/fonts/roboto-flex-latin.woff2') format('woff2'); }
@font-face { font-family: 'JetBrains Mono'; font-style: normal; font-weight: 100 800; font-display: swap; src: url('${SITE_URL}/fonts/jetbrains-mono-normal.woff2') format('woff2'); }
a { color: ${colors.TEXT_PRIMARY}; }
@media (max-width: 620px) {
  .yt-pad { padding-left: 22px !important; padding-right: 22px !important; }
  .yt-btn { display: block !important; margin: 0 0 10px 0 !important; }
}
`;

const footerLinkStyle: React.CSSProperties = {
  ...eyebrowStyle,
  color: colors.TEXT_PRIMARY,
  textDecoration: "none",
};

export interface EmailLayoutProps {
  title: string;
  preheader?: string;
  footerNote?: string;
  unsubscribeUrl?: string;
  children: React.ReactNode;
}

export function EmailLayout({ title, preheader, footerNote, unsubscribeUrl, children }: EmailLayoutProps) {
  return (
    <Html lang="en">
      <Head>
        <title>{title}</title>
        {/* The design is monochrome; ask clients not to auto-invert it. */}
        <meta name="color-scheme" content="light" />
        <meta name="supported-color-schemes" content="light" />
        <style>{FONT_CSS}</style>
      </Head>
      {preheader && <Preview>{preheader}</Preview>}
      <Body style={bodyStyle}>
        <Container style={containerStyle}>
          <Section style={headerStyle} className="yt-pad">
            <Row>
              <Column style={{ width: "56px", verticalAlign: "middle" }}>
                <Link href={SITE_URL}>
                  <Img src={AVATAR_URL} width={44} height={44} alt={AUTHOR.name} style={avatarStyle} />
                </Link>
              </Column>
              <Column style={{ verticalAlign: "middle" }}>
                <Text style={headerTitleStyle}>{AUTHOR.name}</Text>
                <Text style={roleTagStyle}>{AUTHOR.title}</Text>
              </Column>
            </Row>
          </Section>

          <Section style={bodyPaddingStyle} className="yt-pad">
            {children}
          </Section>

          <Section style={footerStyle} className="yt-pad">
            <Text style={{ margin: "0 0 14px 0", fontSize: "13px", lineHeight: "1.5", color: colors.TEXT_SECONDARY }}>
              {footerNote || "Thanks for your interest in my work."}
            </Text>
            <Text style={{ ...eyebrowStyle, margin: "0 0 6px 0" }}>
              <Link href={SITE_URL} style={footerLinkStyle}>
                Portfolio
              </Link>
              {"  ·  "}
              <Link href={`${SITE_URL}${BLOG.path}`} style={footerLinkStyle}>
                {BLOG.title}
              </Link>
              {"  ·  "}
              <Link href={AUTHOR.github} style={footerLinkStyle}>
                GitHub
              </Link>
              {"  ·  "}
              <Link href={AUTHOR.linkedin} style={footerLinkStyle}>
                LinkedIn
              </Link>
              {unsubscribeUrl && (
                <>
                  {"  ·  "}
                  <Link href={unsubscribeUrl} style={{ ...footerLinkStyle, textDecoration: "underline" }}>
                    Unsubscribe
                  </Link>
                </>
              )}
            </Text>
            <Text style={{ ...eyebrowStyle, margin: 0, color: colors.TEXT_MUTE }}>
              © {new Date().getFullYear()} {AUTHOR.name}
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}

export default EmailLayout;
