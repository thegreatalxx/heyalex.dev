import { BottomNav } from "@/components/landing/bottom-nav";
import { BackToTop } from "@/components/shared/back-to-top";
import { FrameGutters } from "@/components/shared/frame-gutters";
import { SiteHeader } from "@/components/shared/site-header";
import { ThemeProvider } from "@/components/shared/theme-provider";
import { ThemeColorSync } from "@/components/shared/theme-color-sync";
import { TooltipProvider } from "@/components/ui/tooltip";
import generated from "@/config/heyalex.generated.json";
import { heroConfig } from "@/config/hero";
import { siteConfig } from "@/config/site";
import { socialsConfig } from "@/config/socials";
import { cn } from "@/lib/utils";
import { Metadata, Viewport } from "next";
import { DM_Sans, Instrument_Serif, JetBrains_Mono } from "next/font/google";
import "./globals.css";

/* Cloudflare Web Analytics with the same token, and so the same dashboard, as
   the rest of heyalex.dev (no cookies). Production builds only. */
const cfBeaconToken =
  process.env.NODE_ENV === "production"
    ? generated.analytics.cfBeaconToken
    : null;

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  // The skyline's night background; ThemeColorSync then follows the sky.
  themeColor: "#07080e",
  colorScheme: "dark",
};

const DmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-instrument-serif",
  display: "swap",
});

const geistMono = JetBrains_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.meta.url),
  title: {
    default: siteConfig.meta.title,
    template: siteConfig.meta.titleTemplate,
  },
  description: siteConfig.meta.description,
  keywords: siteConfig.meta.keywords,
  authors: siteConfig.meta.authors,
  creator: siteConfig.meta.creator,
  publisher: siteConfig.meta.publisher,
  classification: siteConfig.meta.classification,
  category: siteConfig.meta.category,
  alternates: {
    canonical: siteConfig.meta.url,
  },
  openGraph: {
    type: "website",
    locale: siteConfig.meta.locale,
    url: siteConfig.meta.url,
    title: siteConfig.meta.title,
    description: siteConfig.meta.description,
    siteName: siteConfig.meta.shortTitle,
    images: [siteConfig.meta.ogImage],
  },
  twitter: {
    card: "summary_large_image",
    title: siteConfig.meta.title,
    description: siteConfig.meta.description,
    creator: siteConfig.meta.twitterCreator,
    images: [siteConfig.meta.ogImage.url],
  },
  icons: {
    icon: siteConfig.meta.icon,
    shortcut: siteConfig.meta.icon,
    apple: siteConfig.meta.appleIcon,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  verification: {
    google: siteConfig.meta.googleVerification || undefined,
  },
};


const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${siteConfig.meta.url}/#website`,
      url: siteConfig.meta.url,
      name: siteConfig.meta.title,
      description: siteConfig.meta.description,
      publisher: {
        "@id": `${siteConfig.meta.url}/#person`,
      },
    },
    {
      "@type": "Person",
      "@id": `${siteConfig.meta.url}/#person`,
      name: siteConfig.personal.fullName,
      alternateName: ["Alex", "TheAlxLabs", "@thealxlabs", "thegreatalxx"],
      url: siteConfig.meta.url,
      jobTitle: "Builder of AI tools, Apple apps and small hardware",
      description: heroConfig.description,
      homeLocation: { "@type": "Place", name: "Toronto, Canada" },
      knowsAbout: ["Swift", "SwiftUI", "TypeScript", "Python", "ESP32", "MCP servers", "Claude", "Ollama", "Whisper"],
      sameAs: [
        ...socialsConfig.flatMap((profile) =>
          profile.enabled !== false && profile.action === "external" && profile.href
            ? [profile.href]
            : [],
        ),
      ],
      image: `${siteConfig.meta.url}${siteConfig.personal.avatar.src}`,
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      style={{ colorScheme: "dark" }}
      className={cn(
        // Dark-only site: set in the HTML too, so it holds without JavaScript.
        "dark bg-background font-sans",
        DmSans.variable,
        instrumentSerif.variable,
      )}
      suppressHydrationWarning
    >
      <head>
        <link
          rel="alternate"
          type="text/plain"
          title="LLMs.txt"
          href="/llms.txt"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
          }}
        />
      </head>
      <body
        className={`${geistMono.variable} antialiased`}
      >
        <noscript>
          <style>{`.no-js-visible { opacity: 1 !important; transform: none !important; filter: none !important; stroke-dashoffset: 0 !important; stroke-dasharray: none !important; }`}</style>
        </noscript>
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-md focus:bg-background focus:px-3 focus:py-3 focus:text-sm focus:outline-2 focus:outline-foreground"
        >
          Skip to content
        </a>
        <ThemeColorSync />
        <ThemeProvider>
          <TooltipProvider>
              <div data-site-chrome="" className="contents">
                <SiteHeader />
                <FrameGutters />
              </div>
              <div data-site-frame="" className="relative mx-auto w-full max-w-[var(--frame-max-w)]">
                <div data-site-surface="" className="relative w-full border-x bg-muted/20">
                  {children}
                </div>
                <div data-site-chrome="" className="contents">
                  <BottomNav />
                  <BackToTop />
                </div>
              </div>
          </TooltipProvider>
        </ThemeProvider>
        {cfBeaconToken ? (
          <script
            defer
            src="https://static.cloudflareinsights.com/beacon.min.js"
            data-cf-beacon={JSON.stringify({ token: cfBeaconToken })}
          />
        ) : null}
      </body>
    </html>
  );
}
