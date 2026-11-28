// app/layout.tsx
import type { Metadata } from "next";
import localFont from "next/font/local";
import SessionProvider from "@/components/SessionProvider";
import MotionProvider from "@/components/MotionProvider";
import { ThemeProvider } from "@/components/ThemeProvider";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
// ❗ Remove your GoogleAnalytics component for now; GTM/GA should be loaded
//     by your consent managers only AFTER consent.

const jetbrainsMono = localFont({
  src: [
    { path: "../../public/fonts/jetbrains-mono-normal.woff2", style: "normal" },
    { path: "../../public/fonts/jetbrains-mono-italic.woff2", style: "italic" },
  ],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

// Roboto Flex variable font (latin subset): wght 100–1000, wdth 25–151.
// Display type uses the condensed width axis via `font-stretch`.
const robotoFlex = localFont({
  src: [{ path: "../../public/fonts/roboto-flex-latin.woff2", style: "normal", weight: "100 1000" }],
  variable: "--font-roboto-flex",
  display: "swap",
  declarations: [{ prop: "font-stretch", value: "25% 151%" }],
});

export const metadata: Metadata = {
  title: "Yashdeep Tandon - Sr. Software Engineer Portfolio",
  description:
    "Professional portfolio showcasing software engineering skills, projects, and experience. Specializing in full-stack development with modern technologies.",
  keywords:
    "software engineer, full-stack developer, React, Next.js, TypeScript, portfolio",
  authors: [{ name: "Yashdeep Tandon" }],
  openGraph: {
    title: "Yashdeep Tandon - Sr. Software Engineer Portfolio",
    description:
      "Professional portfolio showcasing software engineering skills, projects, and experience.",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Anti-flash: apply saved theme before first paint */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('theme');if(t!=='light')document.documentElement.classList.add('dark');}catch(e){document.documentElement.classList.add('dark');}})();`,
          }}
        />
      </head>
      <body className={`${jetbrainsMono.variable} ${robotoFlex.variable} antialiased`} suppressHydrationWarning>
        <ThemeProvider>
          <MotionProvider>
            <SessionProvider>{children}</SessionProvider>
          </MotionProvider>
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  );
}
