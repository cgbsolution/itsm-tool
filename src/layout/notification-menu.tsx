"use client"
import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Bell } from "lucide-react"
import { cn, initials } from "@/lib/utils"
import { timeAgo } from "@/lib/format"
import type { NotificationItem } from "@/app/api/notifications/route"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Skeleton } from "@/components/ui/skeleton"

const POLL_MS = 60_000

/** Bell with the unread count. Checks once a minute, only while the tab is visible. */
export function NotificationMenu({ initial }: { initial: number }) {
  const router = useRouter()
  const [count, setCount] = useState(initial)
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState<NotificationItem[] | null>(null)
  const [failed, setFailed] = useState(false)

  const [lastInitial, setLastInitial] = useState(initial)
  if (initial !== lastInitial) {
    setLastInitial(initial)
    setCount(initial)
  }

  useEffect(() => {
    let stopped = false
    let checked = Date.now()
    const check = async () => {
      if (document.visibilityState !== "visible" || Date.now() - checked < POLL_MS - 1000) return
      checked = Date.now()
      try {
        const res = await fetch("/api/notifications/count", { cache: "no-store" })
        if (res.ok && !stopped) setCount((await res.json()).unread ?? 0)
      } catch {
        // offline: keep the last count
      }
    }
    const timer = setInterval(check, POLL_MS)
    document.addEventListener("visibilitychange", check)
    return () => {
      stopped = true
      clearInterval(timer)
      document.removeEventListener("visibilitychange", check)
    }
  }, [])

  const load = async () => {
    setFailed(false)
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" })
      if (!res.ok) throw new Error(String(res.status))
      setItems((await res.json()).items)
    } catch {
      setFailed(true)
    }
  }

  const markAllRead = async () => {
    const res = await fetch("/api/notifications", { method: "POST" }).catch(() => null)
    if (!res?.ok) return
    setCount(0)
    setItems((rows) => rows?.map((n) => ({ ...n, is_read: true })) ?? null)
    router.refresh()
  }

  return (
    <Popover
      open={open}
      onOpenChange={(v) => {
        setOpen(v)
        if (v) void load()
      }}
    >
      <PopoverTrigger asChild>
        <Button variant="outline" size="icon-lg" className="relative rounded-full text-muted-foreground" aria-label={`Notifications (${count} unread)`}>
          <Bell className="size-5" />
          {count > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] leading-none font-bold text-white ring-2 ring-background">
              {count > 99 ? "99+" : count}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[380px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold">Notifications</h2>
            {count > 0 && (
              <span className="rounded-full bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-600 dark:bg-red-500/20 dark:text-red-300">{count} new</span>
            )}
          </div>
          {count > 0 && (
            <Button variant="ghost" size="sm" className="h-7 text-xs text-muted-foreground" onClick={markAllRead}>
              Mark all read
            </Button>
          )}
        </div>
        <div className="max-h-[420px] divide-y overflow-y-auto">
          {failed ? (
            <p className="px-4 py-10 text-center text-sm text-muted-foreground">Couldn’t load notifications. Close this and try again.</p>
          ) : items === null ? (
            Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="flex gap-3 px-4 py-3">
                <Skeleton className="size-9 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-full" />
                  <Skeleton className="h-3 w-20" />
                </div>
              </div>
            ))
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10">
              <Bell className="size-8 text-muted-foreground/40" aria-hidden />
              <p className="text-sm text-muted-foreground">No notifications yet</p>
            </div>
          ) : (
            items.map((n) => (
              <Link
                key={n.id}
                href={n.link || "/notifications"}
                prefetch={false}
                data-slot="notification"
                onClick={() => setOpen(false)}
                className={cn("flex items-start gap-3 px-4 py-3 transition-colors hover:bg-accent", !n.is_read && "bg-brand-50/60 dark:bg-brand-500/10")}
              >
                <Avatar className="mt-0.5 size-9">
                  <AvatarFallback className="text-xs font-bold">{n.actor_name ? initials(n.actor_name) : <Bell className="size-4" aria-hidden />}</AvatarFallback>
                </Avatar>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm leading-snug">
                    {n.actor_name && <span className="font-semibold">{n.actor_name}: </span>}
                    {n.title}
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">{timeAgo(n.created_at)}</span>
                </span>
                {!n.is_read && <span className="mt-2 size-2 shrink-0 rounded-full bg-brand-500" aria-label="Unread" />}
              </Link>
            ))
          )}
        </div>
        <div className="border-t p-2">
          <Button asChild variant="ghost" size="sm" className="w-full">
            <Link href="/notifications" onClick={() => setOpen(false)}>
              View all
            </Link>
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}
