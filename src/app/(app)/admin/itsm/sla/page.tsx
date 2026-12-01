import Link from "next/link"
import { requirePermission } from "@/lib/auth/session"
import { listSlaPolicies, type AdminSlaPolicy } from "@/lib/admin/sla"
import { groupOptions } from "@/lib/admin/groups"
import { formatMinutes } from "@/lib/itsm/clock"
import { TICKET_TYPE_LABELS } from "@/lib/itsm/vocab"
import { ActionForm, FormDialog, SubmitButton } from "@/components/client"
import { DataCard, EmptyState, PageHeader, PriorityBadge, SectionCard, ToneBadge } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ItsmTabs } from "../tabs"
import { Note } from "../parts"
import { SlaFields } from "./form"
import { createSlaAction } from "../actions"
import { Plus } from "lucide-react"

export const metadata = { title: "SLA & OLA policies" }

function PolicyTable({ rows, ola }: { rows: AdminSlaPolicy[]; ola: boolean }) {
  return (
    <DataCard>
      <Table>
        <TableHeader>
          <TableRow>
            {ola && <TableHead>Group</TableHead>}
            <TableHead>Record type</TableHead>
            <TableHead>Priority</TableHead>
            <TableHead>Response</TableHead>
            <TableHead>Resolution</TableHead>
            <TableHead>Clock</TableHead>
            <TableHead>Warn at</TableHead>
            <TableHead>Status</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((p) => (
            <TableRow key={p.id} className={p.is_active ? "" : "opacity-60"}>
              {ola && <TableCell className="font-medium">{p.group_name ?? "—"}</TableCell>}
              <TableCell>{p.ticket_type ? TICKET_TYPE_LABELS[p.ticket_type] : <span className="text-muted-foreground">All types</span>}</TableCell>
              <TableCell>
                <PriorityBadge priority={p.priority} />
              </TableCell>
              <TableCell className="whitespace-nowrap">{formatMinutes(p.response_minutes)}</TableCell>
              <TableCell className="whitespace-nowrap">{formatMinutes(p.resolution_minutes)}</TableCell>
              <TableCell className="text-xs text-foreground/80">{p.business_hours ? "Business hours" : "24 × 7"}</TableCell>
              <TableCell className="text-xs text-foreground/80">{p.warn_percent}%</TableCell>
              <TableCell>{p.is_active ? <ToneBadge tone="green">Active</ToneBadge> : <ToneBadge>Inactive</ToneBadge>}</TableCell>
              <TableCell className="text-right">
                <Button asChild variant="outline" size="sm"><Link href={`/admin/itsm/sla/${p.id}`}>
                  Edit
                </Link></Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </DataCard>
  )
}

export default async function SlaPage() {
  const actor = await requirePermission("admin.itsm")
  const [policies, groups] = await Promise.all([listSlaPolicies(actor), groupOptions(actor)])
  const sla = policies.filter((p) => p.kind === "sla")
  const ola = policies.filter((p) => p.kind === "ola")
  const supportGroups = groups.filter((g) => g.kind === "support" || g.kind === "other")
  return (
    <>
      <PageHeader title="ITSM settings" description="Service level (SLA) and operational level (OLA) targets" back={{ href: "/admin", label: "Administration" }} />
      <ItsmTabs active="sla" />
      <Note>
        Changes apply to SLA clocks that start after you save. Tickets already running keep the targets they started with. A policy for a specific record type wins over the
        “All types” policy of the same priority.
      </Note>

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">SLA policies</h2>
            <p className="text-sm text-muted-foreground">Customer-facing targets. Each ticket gets the policy for its record type and priority.</p>
          </div>
          <FormDialog trigger={<Button size="sm"><Plus /> Add SLA policy</Button>} title="Add an SLA policy" className="sm:max-w-2xl">
            <ActionForm action={createSlaAction} className="space-y-5">
              <SlaFields kind="sla" groups={groups} />
              <SubmitButton>Add SLA policy</SubmitButton>
            </ActionForm>
          </FormDialog>
        </div>
        {sla.length === 0 ? <EmptyState framed title="No SLA policies">Tickets get no SLA targets until you add one.</EmptyState> : <PolicyTable rows={sla} ola={false} />}
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">OLA policies</h2>
            <p className="text-sm text-muted-foreground">Internal targets for a support group, measured from when the group receives the ticket.</p>
          </div>
          {groups.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              To add one, create a <Link href="/admin/groups">support group</Link> first.
            </p>
          ) : (
            <FormDialog trigger={<Button size="sm"><Plus /> Add OLA policy</Button>} title="Add an OLA policy" className="sm:max-w-2xl">
              <ActionForm action={createSlaAction} className="space-y-5">
                <SlaFields kind="ola" groups={supportGroups.length ? supportGroups : groups} />
                <SubmitButton>Add OLA policy</SubmitButton>
              </ActionForm>
            </FormDialog>
          )}
        </div>
        {ola.length === 0 ? <EmptyState framed title="No OLA policies">Add one to track how fast each support group responds and resolves.</EmptyState> : <PolicyTable rows={ola} ola />}
      </section>
      <SectionCard title="Working calendar">
        <p className="text-sm text-foreground/80">
          Policies that count business hours only use the tenant&apos;s <Link href="/admin/itsm/calendar">working calendar</Link> (time zone, work days, hours and holidays).
        </p>
      </SectionCard>
    </>
  )
}
