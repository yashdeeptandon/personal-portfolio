/**
 * Small building blocks shared by the email templates, so every email uses
 * the same eyebrow labels, field tables, CTA rows and sign-off.
 */

import * as React from "react";
import { Button, Section, Text } from "@react-email/components";
import {
  btnSecondaryStyle,
  btnStyle,
  eyebrowStyle,
  fieldLabelStyle,
  fieldValueStyle,
  signatureStyle,
  strongStyle,
} from "./styles";

/** Mono micro-cap label with the site's leading hairline dash. */
export function Eyebrow({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return <Text style={{ ...eyebrowStyle, ...style }}>— {children}</Text>;
}

/** Label/value table — reads like the admin panel's detail views. */
export function Fields({ rows }: { rows: [label: string, value: React.ReactNode][] }) {
  const visible = rows.filter(([, v]) => v !== undefined && v !== null && v !== "");
  return (
    <table role="presentation" width="100%" cellPadding={0} cellSpacing={0} style={{ borderCollapse: "collapse", borderTop: "1px solid #E0E0E8" }}>
      <tbody>
        {visible.map(([label, value]) => (
          <tr key={label}>
            <td style={fieldLabelStyle}>{label}</td>
            <td style={fieldValueStyle}>{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export interface Cta {
  href: string;
  label: string;
}

/** Primary (solid pill) and optional secondary (ghost pill) actions. */
export function Actions({ primary, secondary, align = "left" }: { primary: Cta; secondary?: Cta; align?: "left" | "center" }) {
  return (
    <Section style={{ margin: "28px 0 8px 0", textAlign: align }}>
      <Button href={primary.href} style={{ ...btnStyle, marginRight: secondary ? "10px" : 0 }} className="yt-btn">
        {primary.label}
      </Button>
      {secondary && (
        <Button href={secondary.href} style={btnSecondaryStyle} className="yt-btn">
          {secondary.label}
        </Button>
      )}
    </Section>
  );
}

export function Signature({ lead }: { lead: string }) {
  return (
    <Text style={signatureStyle}>
      {lead}
      <br />
      <span style={strongStyle}>Yashdeep</span>
    </Text>
  );
}
