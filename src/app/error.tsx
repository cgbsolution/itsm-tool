"use client"
import { ErrorView } from "@/components/common/error-view"

/** The app layout itself (or a sign-in page) failed. */
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <ErrorView error={error} retry={retry} className="w-full max-w-xl" />
    </div>
  )
}
