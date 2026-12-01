/** Small form pieces shared by the ITSM settings pages (server components). */
import type { ReactNode } from "react"
import { TICKET_TYPES, TICKET_TYPE_LABELS, type TicketType } from "@/lib/itsm/vocab"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"

/** Record-type checkboxes. null (every type) shows all ticked; none ticked also means every type. */
export function TypeChecks({ selected, name = "ticketTypes", compact }: { selected: readonly TicketType[] | null; name?: string; compact?: boolean }) {
  return (
    <div className={compact ? "flex flex-wrap gap-x-3 gap-y-1" : "flex flex-wrap gap-x-4 gap-y-1.5"}>
      {TICKET_TYPES.map((t) => (
        <Label key={t} className="text-xs text-foreground/80 font-normal">
          <Checkbox name={name} value={t} defaultChecked={!selected || selected.includes(t)} />
          {TICKET_TYPE_LABELS[t]}
        </Label>
      ))}
    </div>
  )
}

export function typesLabel(types: readonly TicketType[] | null): string {
  if (!types || types.length === 0 || types.length === TICKET_TYPES.length) return "All record types"
  return types.map((t) => TICKET_TYPE_LABELS[t]).join(", ")
}

export function Note({ children }: { children: ReactNode }) {
  return <p className="mb-4 rounded-md bg-blue-50 dark:bg-blue-500/15 px-3 py-2 text-sm text-blue-800 dark:text-blue-300 ring-1 ring-blue-200 dark:ring-blue-500/30">{children}</p>
}
