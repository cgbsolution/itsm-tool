import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

/** Joins class names; later Tailwind classes win over earlier conflicting ones. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** "Asha Engineer" -> "AE" */
export function initials(name: string | null | undefined): string {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean)
  return words.slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?"
}

/** Query-string helper for filter links: merges `patch` into `base` and drops empty values. */
export function qs(base: Record<string, string | number | undefined | null>, patch: Record<string, string | number | undefined | null> = {}): string {
  const merged = { ...base, ...patch }
  const sp = new URLSearchParams()
  for (const [k, v] of Object.entries(merged)) if (v !== undefined && v !== null && v !== "") sp.set(k, String(v))
  const s = sp.toString()
  return s ? `?${s}` : ""
}
