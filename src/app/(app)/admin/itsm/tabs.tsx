/** Tabs shared by the ITSM settings pages (server component). */
import { CalendarClock, CalendarRange, Grid3x3, ListTree, Mail, TextCursorInput, Timer } from "lucide-react"
import { NavTabs } from "@/components/common"

export const ITSM_TABS = [
  { key: "categories", label: "Categories", icon: ListTree },
  { key: "priority", label: "Priority matrix", icon: Grid3x3 },
  { key: "sla", label: "SLA & OLA", icon: Timer },
  { key: "calendar", label: "Calendar & behaviour", icon: CalendarClock },
  { key: "fields", label: "Custom fields", icon: TextCursorInput },
  { key: "templates", label: "Email templates", icon: Mail },
  { key: "windows", label: "Maintenance windows", icon: CalendarRange },
] as const

export type ItsmTab = (typeof ITSM_TABS)[number]["key"]

export function ItsmTabs({ active }: { active?: ItsmTab }) {
  return <NavTabs label="ITSM settings" items={ITSM_TABS.map((t) => ({ href: `/admin/itsm/${t.key}`, label: t.label, icon: t.icon, active: t.key === active }))} />
}
