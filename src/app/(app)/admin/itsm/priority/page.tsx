import { requirePermission } from "@/lib/auth/session"
import { getMatrix } from "@/lib/admin/itsm"
import { IMPACT_LABELS, LEVELS, PRIORITIES, PRIORITY_LABELS, URGENCY_LABELS, priorityFromMatrix } from "@/lib/itsm/vocab"
import { ActionForm, SubmitButton } from "@/components/client"
import { FormSelect, PageHeader, SectionCard } from "@/components/common"
import { ItsmTabs } from "../tabs"
import { saveMatrixAction } from "../actions"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

export const metadata = { title: "Priority matrix" }

const CELL_TONE: Record<string, string> = {
  critical: "bg-red-50 dark:bg-red-500/15",
  high: "bg-amber-50 dark:bg-amber-500/15",
  medium: "bg-blue-50 dark:bg-blue-500/15",
  low: "bg-muted/50",
}

export default async function PriorityPage() {
  const actor = await requirePermission("admin.itsm")
  const matrix = await getMatrix(actor)
  const levels = [...LEVELS].reverse() // high, medium, low
  return (
    <>
      <PageHeader title="ITSM settings" description="Priority from impact × urgency" back={{ href: "/admin", label: "Administration" }} />
      <ItsmTabs active="priority" />
      <SectionCard className="max-w-4xl">
        <p className="mb-4 text-sm text-foreground/80">
          When someone sets impact and urgency on a ticket, its priority comes from this matrix. IT staff may still override the priority on a ticket. Changes apply to tickets
          raised or re-prioritised from now on; the SLA targets follow the priority.
        </p>
        <ActionForm action={saveMatrixAction} className="space-y-4">
          <div className="overflow-hidden rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Impact ↓ · Urgency →</TableHead>
                  {levels.map((u) => (
                    <TableHead key={u}>
                      {URGENCY_LABELS[u]}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {levels.map((i) => (
                  <TableRow key={i}>
                    <TableCell className="font-medium">{IMPACT_LABELS[i]}</TableCell>
                    {levels.map((u) => {
                      const p = priorityFromMatrix(matrix, i, u)
                      return (
                        <TableCell key={u} className={CELL_TONE[p]}>
                          <FormSelect name={`${i}.${u}`} defaultValue={p} aria-label={`Priority for impact ${i}, urgency ${u}`}>
                            {[...PRIORITIES].reverse().map((x) => (
                              <option key={x} value={x}>
                                {PRIORITY_LABELS[x]}
                              </option>
                            ))}
                          </FormSelect>
                        </TableCell>
                      )
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <SubmitButton>Save matrix</SubmitButton>
        </ActionForm>
      </SectionCard>
    </>
  )
}
