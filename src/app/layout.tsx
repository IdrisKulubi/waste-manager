import type { Metadata, Viewport } from "next"

import "./globals.css"
import { ThemeProvider } from "../components/theme-provider"
import { Providers } from "@/components/providers"

// Fonts: system font stack from globals.css (DESIGN.md §4.1) — nothing downloaded.

export const metadata: Metadata = {
  title: "Waste Records – Taita Taveta",
  description: "Taita Taveta Digital Waste Record & Reporting Tool",
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f7f8" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1d24" },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" suppressHydrationWarning className="antialiased">
      <body>
        <Providers>
          <ThemeProvider>{children}</ThemeProvider>
        </Providers>
      </body>
    </html>
  )
}
