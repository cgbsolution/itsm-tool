import Link from "next/link"
import { requirePermission } from "@/lib/auth/session"
import { listWindowsAdmin, RECURRENCE_LABELS, WINDOW_KIND_LABELS, WINDOW_SCOPE_LABELS } from "@/lib/admin/windows"
import { occurrences } from "@/lib/itsm/windows"
import { formatDateTime } from "@/lib/format"
import { ActionForm, FormDialog, SubmitButton } from "@/components/client"
import { cn, EmptyState, Note, PageHeader, ToneBadge } from "@/components/common"
import { Button } from "@/components/ui/button"
import { ItsmTabs } from "../tabs"
import { WindowFields } from "./form"
import { createWindowAction } from "../actions"
import { Card } from "@/components/ui/card"
import { Plus } from "lucide-react"

export const metadata = { title: "Maintenance windows" }

export default async function WindowsPage() {
  const actor = await requirePermission("admin.itsm")
  const windows = await listWindowsAdmin(actor)
  const tz = actor.tenant.timezone
  const now = new Date()
  const horizon = new Date(now.getTime() + 3 * 366 * 86_400_000)
  return (
    <>
      <PageHeader title="ITSM settings" description="Maintenance windows and change freezes" back={{ href: "/admin", label: "Administration" }}
        actions={
          <FormDialog trigger={<Button><Plus /> Add a window</Button>} title="Add a window" className="sm:max-w-2xl">
            <ActionForm action={createWindowAction} className="space-y-5">
              <WindowFields timeZone={tz} />
              <SubmitButton>Add window</SubmitButton>
            </ActionForm>
          </FormDialog>
        }
      />
      <ItsmTabs active="windows" />
      <Note>
        Changes and patch deployments cannot be scheduled into a change freeze. Patch deployments can be timed into the next maintenance window. Times are in {tz}.
      </Note>
      {windows.length === 0 ? (
        <EmptyState framed title="No windows yet">Add a maintenance window or a change freeze.</EmptyState>
      ) : (
        <div className="space-y-3">
          {windows.map((w) => {
            const next = occurrences(w, now, horizon, 5)
            return (
              <Card key={w.id} className={cn("gap-0 p-5", !w.is_active && "opacity-60")}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/admin/itsm/windows/${w.id}`} className="font-medium">
                        {w.name}
                      </Link>
                      <ToneBadge tone={w.kind === "blackout" ? "red" : "blue"}>{WINDOW_KIND_LABELS[w.kind]}</ToneBadge>
                      <ToneBadge>{WINDOW_SCOPE_LABELS[w.applies_to]}</ToneBadge>
                      {!w.is_active && <ToneBadge>Inactive</ToneBadge>}
                    </div>
                    {w.description && <p className="prose-plain mt-1 text-sm text-foreground/80">{w.description}</p>}
                    <div className="mt-1 text-xs text-muted-foreground">
                      {formatDateTime(w.starts_at, tz)} → {formatDateTime(w.ends_at, tz)} · {RECURRENCE_LABELS[w.recurrence]}
                      {w.recurrence !== "none" && w.recurrence_until && ` until ${formatDateTime(w.recurrence_until, tz)}`}
                    </div>
                  </div>
                  <Button asChild variant="outline" size="sm"><Link href={`/admin/itsm/windows/${w.id}`}>
                    Edit
                  </Link></Button>
                </div>
                <div className="mt-3 border-t border-border pt-2">
                  <div className="text-xs font-medium text-muted-foreground">Next occurrences</div>
                  {next.length === 0 ? (
                    <p className="text-sm text-muted-foreground">None upcoming</p>
                  ) : (
                    <ul className="mt-1 grid gap-x-6 gap-y-0.5 text-sm text-foreground/80 sm:grid-cols-2 lg:grid-cols-3">
                      {next.map((o) => (
                        <li key={o.start.toISOString()}>
                          {formatDateTime(o.start, tz)} → {formatDateTime(o.end, tz)}
                          {o.start <= now && <span className="ml-1 text-xs text-emerald-700 dark:text-emerald-300">(now)</span>}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </>
  )
}
