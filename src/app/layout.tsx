import type { Metadata, Viewport } from "next"

import { GeistMono } from "geist/font/mono"
import { GeistSans } from "geist/font/sans"

import "./globals.css"
import { ThemeProvider } from "../components/theme-provider"
import { SITE } from "@/lib/site"
import { Toaster } from "@/components/ui/toast"
// Fonts: Geist Sans + Geist Mono, self-hosted by next/font (DESIGN.md §4.1).

export const metadata: Metadata = {
  metadataBase: SITE.url,
  title: { default: `${SITE.name} – Taita Taveta County`, template: `%s – ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.fullName,
  authors: [{ name: SITE.owner }],
  creator: SITE.owner,
  publisher: SITE.owner,
  keywords: [
    "Taita Taveta",
    "waste management",
    "waste records",
    "materials recovery facility",
    "MRF",
    "recycling",
    "Kenya county government",
  ],
  formatDetection: { telephone: false, email: false, address: false },
  alternates: { canonical: "/login" },
  openGraph: {
    type: "website",
    siteName: SITE.fullName,
    locale: SITE.locale,
    title: `${SITE.name} – Taita Taveta County`,
    description: SITE.description,
    url: "/login",
    images: [{ url: "/logos/country-logo.png", width: 300, height: 311, alt: "Taita Taveta County coat of arms" }],
  },
  twitter: {
    card: "summary",
    title: `${SITE.name} – Taita Taveta County`,
    description: SITE.description,
    images: ["/logos/country-logo.png"],
  },
  appleWebApp: { capable: true, title: SITE.name, statusBarStyle: "default" },
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafafa" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en-KE" suppressHydrationWarning className={`${GeistSans.variable} ${GeistMono.variable} antialiased`}>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
        <Toaster />
      </body>
    </html>
  )
}
