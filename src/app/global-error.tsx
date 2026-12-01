"use client"
import { ErrorView } from "@/components/common/error-view"
import "./globals.css"

/** The last resort, when the root layout failed. It replaces the whole document. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body>
        <title>Something went wrong</title>
        <div className="flex min-h-screen items-center justify-center p-4">
          <ErrorView error={error} retry={retry} className="w-full max-w-xl" />
        </div>
      </body>
    </html>
  )
}
