/**
 * Shared Open Graph image renderer (Satori via next/og). Monochrome, text-led:
 * hairline frame, mono eyebrow, condensed uppercase headline, author footer.
 * Satori needs static TTF/OTF/WOFF fonts — the site's variable woff2 files
 * won't load, so we ship small static subsets under public/fonts/og/.
 */

import { ImageResponse } from "next/og";
import { readFile } from "fs/promises";
import path from "path";

export const OG_SIZE = { width: 1200, height: 630 };

let fontCache: Promise<{ display: ArrayBuffer; mono: ArrayBuffer }> | null = null;

async function loadFonts() {
  if (!fontCache) {
    fontCache = (async () => {
      const dir = path.join(process.cwd(), "public", "fonts", "og");
      const [display, mono] = await Promise.all([
        readFile(path.join(dir, "roboto-condensed-700.woff")),
        readFile(path.join(dir, "jetbrains-mono-400.woff")),
      ]);
      const toAb = (b: Buffer) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
      return { display: toAb(display), mono: toAb(mono) };
    })().catch((e) => {
      fontCache = null;
      throw e;
    });
  }
  return fontCache;
}

export interface OgProps {
  eyebrow: string;
  title: string;
  subtitle?: string;
  footerLeft: string;
  footerRight: string;
}

function clampTitle(t: string, max = 110): string {
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

export async function renderOgImage(props: OgProps): Promise<ImageResponse> {
  const fonts = await loadFonts();
  const title = clampTitle(props.title);
  const fontSize = title.length > 80 ? 60 : title.length > 50 ? 72 : 88;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: "#000",
          color: "#fff",
          padding: "56px 64px",
          fontFamily: "Display",
          position: "relative",
        }}
      >
        {/* hairline frame + grid lines */}
        <div style={{ position: "absolute", inset: 24, border: "1px solid #3a3a3f", display: "flex" }} />
        <div style={{ position: "absolute", top: 24, bottom: 24, left: 400, width: 1, background: "#1f1f23", display: "flex" }} />
        <div style={{ position: "absolute", top: 24, bottom: 24, left: 800, width: 1, background: "#1f1f23", display: "flex" }} />

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 20,
            fontFamily: "Mono",
            fontSize: 20,
            letterSpacing: 3,
            textTransform: "uppercase",
            color: "#8a8a90",
          }}
        >
          <div style={{ width: 40, height: 1, background: "#fff", display: "flex" }} />
          <span>{props.eyebrow}</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center", paddingRight: 40 }}>
          <div
            style={{
              fontSize,
              lineHeight: 1,
              textTransform: "uppercase",
              letterSpacing: 1,
              fontWeight: 700,
              display: "flex",
              flexWrap: "wrap",
            }}
          >
            {title}
          </div>
          {props.subtitle && (
            <div style={{ marginTop: 28, fontFamily: "Mono", fontSize: 22, lineHeight: 1.5, color: "#8a8a90", display: "flex", maxWidth: 900 }}>
              {clampTitle(props.subtitle, 160)}
            </div>
          )}
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontFamily: "Mono",
            fontSize: 20,
            letterSpacing: 3,
            textTransform: "uppercase",
            color: "#8a8a90",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div style={{ width: 36, height: 36, border: "1px solid #fff", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontFamily: "Display", fontSize: 18 }}>
              YT
            </div>
            <span style={{ color: "#fff" }}>{props.footerLeft}</span>
          </div>
          <span>{props.footerRight}</span>
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [
        { name: "Display", data: fonts.display, weight: 700, style: "normal" },
        { name: "Mono", data: fonts.mono, weight: 400, style: "normal" },
      ],
    }
  );
}
