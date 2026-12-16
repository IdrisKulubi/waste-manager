import type { Metadata, Viewport } from "next"

import { GeistMono } from "geist/font/mono"
import { GeistSans } from "geist/font/sans"

import "./globals.css"
import { ThemeProvider } from "../components/theme-provider"
import { Providers } from "@/components/providers"
import { Toaster } from "@/components/ui/toast"
// Fonts: Geist Sans + Geist Mono, self-hosted by next/font (DESIGN.md §4.1).

export const metadata: Metadata = {
  title: "Waste Records – Taita Taveta",
  description: "Taita Taveta Digital Waste Record & Reporting Tool",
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
    <html lang="en" suppressHydrationWarning className={`${GeistSans.variable} ${GeistMono.variable} antialiased`}>
      <body>
        <Providers>
          <ThemeProvider>{children}</ThemeProvider>
        </Providers>
        <Toaster />
      </body>
    </html>
  )
}
