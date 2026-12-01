"use client"
import { ErrorView } from "@/components/common/error-view"

/** A page failed: the sidebar and header stay usable. */
export default function PageError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorView error={error} retry={retry} />
}
