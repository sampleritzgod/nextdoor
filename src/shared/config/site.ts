import type { Metadata, Viewport } from "next";

import { env } from "@/shared/lib/env";

export const siteConfig = {
  name: env.NEXT_PUBLIC_APP_NAME,
  tagline: "India's Trusted Private Community Network",
  description:
    "India's Trusted Private Community Network. Connect with your neighbors — discover local businesses, events, jobs, and safety alerts in your private community.",
  url: env.NEXT_PUBLIC_APP_URL,
  ogImage: "/og-image.png",
  keywords: [
    "homecircle",
    "neighborhood",
    "hyperlocal",
    "community",
    "India",
    "local marketplace",
    "safety alerts",
    "lost and found",
  ],
  links: {
    twitter: "https://twitter.com/homecircle",
    github: "https://github.com/homecircle",
  },
  locale: "en_IN",
} as const;

export const defaultMetadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: siteConfig.name,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.description,
  keywords: [...siteConfig.keywords],
  authors: [{ name: siteConfig.name }],
  creator: siteConfig.name,
  openGraph: {
    type: "website",
    locale: siteConfig.locale,
    url: siteConfig.url,
    title: siteConfig.name,
    description: siteConfig.description,
    siteName: siteConfig.name,
    images: [{ url: siteConfig.ogImage, width: 1200, height: 630, alt: siteConfig.name }],
  },
  twitter: {
    card: "summary_large_image",
    title: siteConfig.name,
    description: siteConfig.description,
    images: [siteConfig.ogImage],
    creator: "@homecircle",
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
  icons: {
    icon: "/favicon.ico",
    shortcut: "/favicon.ico",
    apple: "/apple-touch-icon.png",
  },
};

export const defaultViewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};
