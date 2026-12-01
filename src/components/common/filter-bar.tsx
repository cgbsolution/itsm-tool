"use client"
/** Filters of a list page. Changing one updates the URL without reloading the page. */
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react"
import { usePathname, useRouter } from "next/navigation"
import { Loader2, Search, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

const SEARCH_DELAY_MS = 400

/**
 * A GET form. Selects, dates and checkboxes apply at once; the search box applies shortly after
 * the last key, or on Enter. Put values to keep (such as the sort order) in hidden inputs.
 * Without JavaScript it still works as a normal form.
 */
export function FilterBar({ children, className }: { children: ReactNode; className?: string }) {
  const router = useRouter()
  const pathname = usePathname()
  const form = useRef<HTMLFormElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [pending, startTransition] = useTransition()

  useEffect(() => () => clearTimeout(timer.current), [])

  const apply = (delay = 0) => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      if (!form.current) return
      const sp = new URLSearchParams()
      for (const [k, v] of new FormData(form.current)) if (typeof v === "string" && v !== "") sp.append(k, v)
      const s = sp.toString()
      startTransition(() => router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false }))
    }, delay)
  }

  return (
    <form
      ref={form}
      method="get"
      role="search"
      aria-busy={pending}
      className={cn("relative flex flex-wrap items-center gap-2 xl:justify-end", className)}
      onSubmit={(e) => {
        e.preventDefault()
        apply()
      }}
      onChange={(e) => {
        const el = e.target as unknown as HTMLInputElement
        if (!el.name) return // Radix's own unnamed helper fields
        apply(el.type === "search" || el.type === "text" || el.type === "number" ? SEARCH_DELAY_MS : 0)
      }}
    >
      {pending && <Loader2 className="absolute -top-3 -right-3 size-4 animate-spin text-link" aria-hidden />}
      {children}
      <button type="submit" className="sr-only" tabIndex={-1}>
        Apply filters
      </button>
    </form>
  )
}

/** Search box with an icon and a clear button, for a FilterBar. */
export function SearchField({
  name = "q",
  defaultValue = "",
  placeholder = "Search…",
  className,
}: {
  name?: string
  defaultValue?: string
  placeholder?: string
  className?: string
}) {
  const ref = useRef<HTMLInputElement>(null)
  const [value, setValue] = useState(defaultValue)

  // follow the address (a cleared filter, the back button), but never while someone is typing
  useEffect(() => {
    if (document.activeElement !== ref.current) setValue(defaultValue)
  }, [defaultValue])

  return (
    <div className={cn("relative w-full sm:w-64", className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input
        ref={ref}
        type="search"
        name={name}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-9 pr-9 pl-9 [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label="Clear search"
          className="absolute top-1/2 right-1 size-7 -translate-y-1/2 text-muted-foreground"
          onClick={() => {
            const form = ref.current?.form
            setValue("")
            // submit after React has emptied the field
            requestAnimationFrame(() => form?.requestSubmit())
          }}
        >
          <X className="size-3.5" />
        </Button>
      )}
    </div>
  )
}
