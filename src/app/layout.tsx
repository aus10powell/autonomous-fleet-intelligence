import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Outfit, Source_Serif_4 } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import "./globals.css";

const outfit = Outfit({
  variable: "--font-sans",
  subsets: ["latin"],
  display: "swap",
});

const sourceSerif = Source_Serif_4({
  variable: "--font-display",
  subsets: ["latin"],
  display: "swap",
});

const plexMono = IBM_Plex_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://autonomous-fleet-intelligence.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "Autonomous Fleet Intelligence",
    template: "%s · Autonomous Fleet Intelligence",
  },
  description:
    "Portfolio case study: AI for reliable autonomous surface vehicles under intermittent connectivity, limited power, and constrained edge compute. Synthetic mission console with evidence-backed root-cause analysis.",
  applicationName: "Autonomous Fleet Intelligence",
  authors: [{ name: "Austin Powell" }],
  keywords: [
    "autonomous fleet",
    "edge AI",
    "anomaly detection",
    "maritime robotics",
    "observability",
    "staff AI engineer portfolio",
  ],
  openGraph: {
    type: "website",
    title: "Autonomous Fleet Intelligence",
    description:
      "AI for reliable autonomous systems in the real world — synthetic fleet mission console with evidence-linked root-cause analysis.",
    url: siteUrl,
    siteName: "Autonomous Fleet Intelligence",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Autonomous Fleet Intelligence",
    description:
      "Portfolio case study for fleet reliability & observability under intermittent connectivity.",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#06101c",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${outfit.variable} ${sourceSerif.variable} ${plexMono.variable} h-full`}
    >
      <body className="min-h-full flex flex-col ocean-bg antialiased">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-cyan-400 focus:px-3 focus:py-2 focus:text-navy-950"
        >
          Skip to content
        </a>
        <SiteHeader />
        <main id="main" className="flex-1">
          {children}
        </main>
        <SiteFooter />
        <Analytics />
      </body>
    </html>
  );
}
