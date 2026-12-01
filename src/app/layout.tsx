import type { Metadata } from "next"
import type { ReactNode } from "react"
import localFont from "next/font/local"
import { ThemeProvider } from "next-themes"
import { Toaster } from "@/components/ui/sonner"
import "./globals.css"

// bundled with the app: nothing is fetched from outside at build time or in the browser
const inter = localFont({
  src: "./fonts/inter-latin-wght-normal.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
})

export function generateMetadata(): Metadata {
  const name = process.env.PRODUCT_NAME || "ITSM Suite"
  return { title: { default: name, template: `%s · ${name}` }, robots: { index: false, follow: false } }
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // next-themes sets the theme class on <html> before React starts
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <body>
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
          {children}
          <Toaster position="top-right" richColors />
        </ThemeProvider>
      </body>
    </html>
  )
}
