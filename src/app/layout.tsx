import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { SITE, siteUrl } from "@/lib/site";
import "./globals.css";

const mona = localFont({ src: "./fonts/mona-sans.woff2", variable: "--font-mona", weight: "200 900", declarations: [{ prop: "font-stretch", value: "75% 125%" }], display: "swap", adjustFontFallback: "Arial" });
/** Accented letters beyond western Europe. Only fetched when a page has one. */
const monaExt = localFont({
  src: "./fonts/mona-sans-ext.woff2", variable: "--font-mona-ext", weight: "200 900", display: "swap", preload: false, adjustFontFallback: false,
  declarations: [{ prop: "font-stretch", value: "75% 125%" }, { prop: "unicode-range", value: "U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF" }],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: `${SITE.name}: ${SITE.tagline.toLowerCase()}`, template: `%s | ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  openGraph: { siteName: SITE.name, type: "website", locale: "en" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#00694a",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${mona.variable} ${monaExt.variable}`}>
      <body>{children}</body>
    </html>
  );
}
