"use client"

import * as React from "react"
import { ThemeProvider as NextThemesProvider } from "next-themes"

function ThemeProvider({
  children,
  ...props
}: React.ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="light"
      enableSystem
      disableTransitionOnChange
      // next-themes injects an inline <script> that sets the theme before first
      // paint. It runs from the server HTML; React 19 warns when it re-renders it
      // on the client. Marking it non-executable on the client silences the
      // warning without changing behaviour (the script tag has
      // suppressHydrationWarning, so the attribute difference is ignored).
      scriptProps={{
        type: typeof window === "undefined" ? "text/javascript" : "text/plain",
      }}
      {...props}
    >
      {children}
    </NextThemesProvider>
  )
}

export { ThemeProvider }
