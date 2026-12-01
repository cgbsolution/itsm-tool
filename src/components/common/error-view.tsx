"use client"
import { useEffect, useTransition } from "react"
import Link from "next/link"
import { Home, RefreshCw, ServerCrash } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

/** Shown instead of a page that failed. "Try again" asks the server for that page again. */
export function ErrorView({ error, retry, className }: { error: unknown; retry: () => void; className?: string }) {
  const [pending, startTransition] = useTransition()
  const digest = error instanceof Error ? (error as Error & { digest?: string }).digest : undefined

  useEffect(() => {
    console.error(error)
  }, [error])

  return (
    <Card role="alert" className={cn("items-center gap-3 px-6 py-16 text-center", className)}>
      <span className="flex size-12 items-center justify-center rounded-full bg-red-50 text-red-600 ring-1 ring-red-100 dark:bg-red-500/15 dark:text-red-300 dark:ring-red-500/20">
        <ServerCrash className="size-6" aria-hidden />
      </span>
      <h1 className="text-lg font-semibold">This page couldn’t load</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        Something went wrong while loading it. If you were saving something, check whether it was saved before you do it again.
      </p>
      <div className="mt-2 flex flex-wrap justify-center gap-2">
        <Button size="sm" disabled={pending} onClick={() => startTransition(retry)}>
          <RefreshCw className={cn(pending && "animate-spin")} aria-hidden />
          Try again
        </Button>
        <Button asChild size="sm" variant="outline">
          <Link href="/">
            <Home aria-hidden />
            Dashboard
          </Link>
        </Button>
      </div>
      {digest && <p className="mt-2 font-mono text-xs text-muted-foreground">Error reference: {digest}</p>}
    </Card>
  )
}
