"use client"
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { SIDEBAR_COOKIE } from "@/layout/sidebar-cookie"

type SidebarState = {
  /** Pinned open (desktop) */
  expanded: boolean
  /** Temporarily open while the pointer is over the collapsed rail */
  hovered: boolean
  /** Open as a drawer (phones and tablets) */
  mobileOpen: boolean
  setHovered: (v: boolean) => void
  setMobileOpen: (v: boolean) => void
  toggle: () => void
}

const Context = createContext<SidebarState | null>(null)

export function useSidebar(): SidebarState {
  const value = useContext(Context)
  if (!value) throw new Error("useSidebar must be used inside SidebarProvider")
  return value
}

export function SidebarProvider({ defaultExpanded, children }: { defaultExpanded: boolean; children: ReactNode }) {
  const pathname = usePathname()
  const [expanded, setExpanded] = useState(defaultExpanded)
  const [hovered, setHovered] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  // the drawer closes when a link in it is followed
  const [lastPath, setLastPath] = useState(pathname)
  if (pathname !== lastPath) {
    setLastPath(pathname)
    setMobileOpen(false)
  }

  useEffect(() => {
    if (!mobileOpen) return
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMobileOpen(false)
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  }, [mobileOpen])

  const toggle = useCallback(() => {
    if (!window.matchMedia("(min-width: 64rem)").matches) {
      setMobileOpen((v) => !v)
      return
    }
    setHovered(false)
    setExpanded((v) => {
      document.cookie = `${SIDEBAR_COOKIE}=${v ? "collapsed" : "expanded"}; path=/; max-age=31536000; samesite=lax`
      return !v
    })
  }, [])

  const value = useMemo(
    () => ({ expanded, hovered, mobileOpen, setHovered, setMobileOpen, toggle }),
    [expanded, hovered, mobileOpen, toggle]
  )
  return <Context.Provider value={value}>{children}</Context.Provider>
}

/** The page next to the sidebar; its left margin follows the sidebar's width. */
export function SidebarInset({ children }: { children: ReactNode }) {
  const { expanded, hovered, mobileOpen, setMobileOpen } = useSidebar()
  return (
    <>
      {mobileOpen && <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setMobileOpen(false)} aria-hidden />}
      <div
        className={cn(
          "flex min-h-screen min-w-0 flex-col transition-[margin] duration-200 ease-out",
          expanded || hovered ? "lg:ml-[260px]" : "lg:ml-[84px]"
        )}
      >
        {children}
      </div>
    </>
  )
}
