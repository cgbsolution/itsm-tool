"use client"
import { useEffect, useRef, type ReactNode } from "react"
import Form from "next/form"
import { Menu, Moon, Search, Sun, X } from "lucide-react"
import { useTheme } from "next-themes"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useSidebar } from "@/layout/sidebar-context"

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme()
  return (
    <Button
      variant="outline"
      size="icon-lg"
      className="rounded-full text-muted-foreground"
      aria-label="Switch between light and dark"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
    >
      <Sun className="hidden size-5 dark:block" />
      <Moon className="size-5 dark:hidden" />
    </Button>
  )
}

function GlobalSearch() {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        ref.current?.focus()
        ref.current?.select()
      }
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [])
  return (
    <Form action="/search" prefetch={false} role="search" className="relative min-w-0 flex-1 lg:max-w-[430px]">
      <Search className="pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Input
        ref={ref}
        name="q"
        type="search"
        required
        placeholder="Search tickets, assets, articles…"
        aria-label="Search everything"
        className="rounded-xl pr-4 pl-11 md:pr-20 [&::-webkit-search-cancel-button]:hidden"
      />
      <kbd className="pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 rounded-lg border bg-muted px-[7px] py-1 font-sans text-xs font-medium text-muted-foreground md:block">
        Ctrl K
      </kbd>
    </Form>
  )
}

/** Top bar. `children` are the notification and account menus. */
export function AppHeader({ notice, children }: { notice?: ReactNode; children: ReactNode }) {
  const { expanded, mobileOpen, toggle } = useSidebar()
  return (
    <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur-md">
      <div className="flex h-[72px] items-center gap-2 px-3 sm:gap-4 lg:px-6">
        <Button
          variant="outline"
          size="icon-lg"
          onClick={toggle}
          aria-label="Toggle sidebar"
          aria-expanded={mobileOpen || expanded}
          className="text-muted-foreground"
        >
          {mobileOpen ? <X className="size-5" /> : <Menu className="size-5" />}
        </Button>
        <GlobalSearch />
        <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
          {notice}
          <span className="hidden sm:block">
            <ThemeToggle />
          </span>
          {children}
        </div>
      </div>
    </header>
  )
}
