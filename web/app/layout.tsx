import type { Metadata } from "next";
import { Fraunces, IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import { PRODUCT } from "../lib/brand";
import "./globals.css";

const serif = Fraunces({ subsets: ["latin"], variable: "--font-serif" });
const sans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-sans",
});
const mono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://mindos-companion.apps.grok.bot"),
  title: {
    default: PRODUCT.name,
    template: `%s · ${PRODUCT.name}`,
  },
  description: `${PRODUCT.tagline} ${PRODUCT.poweredBy}.`,
  applicationName: PRODUCT.name,
  icons: { icon: "/favicon.svg" },
  openGraph: {
    title: PRODUCT.name,
    description: `${PRODUCT.tagline} ${PRODUCT.poweredBy}.`,
    type: "website",
    siteName: PRODUCT.name,
  },
  twitter: {
    card: "summary",
    title: PRODUCT.name,
    description: PRODUCT.tagline,
    site: PRODUCT.handle,
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-AU">
      <head>
        <meta property="og:title" content={PRODUCT.name} />
        <meta property="og:description" content={`${PRODUCT.tagline} ${PRODUCT.poweredBy}.`} />
        <meta name="twitter:card" content="summary" />
        <meta name="twitter:title" content={PRODUCT.name} />
        <meta name="twitter:description" content={PRODUCT.tagline} />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
      </head>
      <body className={`${serif.variable} ${sans.variable} ${mono.variable} font-sans antialiased`}>
        {children}
      </body>
    </html>
  );
}
