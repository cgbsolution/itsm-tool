import Link from "next/link"
import { requirePermission, can } from "@/lib/auth/session"
import { listPatches } from "@/lib/endpoints/queries"
import { APPROVALS, CLASSIFICATIONS, OS_FAMILIES, OS_LABELS, SEVERITIES, approvalTone, severityTone, type OsFamily } from "@/lib/endpoints/vocab"
import { humanize } from "@/lib/itsm/vocab"
import { formatDate } from "@/lib/format"
import { ActionForm, SubmitButton } from "@/components/client"
import { DataCard, EmptyState, FormSelect, PageHeader, qs, TableFooterBar, ToneBadge } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { CheckAll } from "../endpoints/client"
import { bulkApprovalAction } from "./actions"
import { FilterBar, SearchField } from "@/components/common/filter-bar"
import { ShieldCheck } from "lucide-react"

export const metadata = { title: "Patches" }

type SP = Record<string, string | undefined>

export default async function PatchesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const actor = await requirePermission("endpoint.view")
  const sp = await searchParams
  const { rows, total, page, pageSize } = await listPatches(actor, {
    q: sp.q,
    os: sp.os,
    severity: sp.severity,
    classification: sp.classification,
    approval: sp.approval,
    missing: sp.missing,
    page: Number(sp.page) || 1,
  })
  const base: SP = { ...sp, page: undefined }
  const approve = can(actor, "patch.approve")

  const table = (
    <Table>
        <TableHeader>
          <TableRow>
            {approve && (
              <TableHead className="w-8">
                <CheckAll name="ids" />
              </TableHead>
            )}
            <TableHead>Title</TableHead>
            <TableHead>KB</TableHead>
            <TableHead>Severity</TableHead>
            <TableHead>Classification</TableHead>
            <TableHead className="text-right">Missing</TableHead>
            <TableHead className="text-right">Installed</TableHead>
            <TableHead>Approval</TableHead>
            <TableHead>Released</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((p) => (
            <TableRow key={p.id}>
              {approve && (
                <TableCell>
                  <Checkbox name="ids" data-check="ids" value={p.id} aria-label={`Select ${p.title}`} />
                </TableCell>
              )}
              <TableCell className="max-w-xl">
                <Link href={`/patches/${p.id}`} className="text-foreground">{p.title}</Link>
                <div className="text-xs text-muted-foreground">
                  {OS_LABELS[p.os_family as OsFamily] ?? p.os_family}
                  {p.os_family !== "windows" ? ` · ${p.external_id}` : ""}
                  {p.package_file_id ? " · offline package" : ""}
                </div>
              </TableCell>
              <TableCell className="font-mono text-xs whitespace-nowrap">{p.kb ?? "—"}</TableCell>
              <TableCell><ToneBadge tone={severityTone(p.severity)}>{p.severity}</ToneBadge></TableCell>
              <TableCell className="text-foreground/80">{humanize(p.classification)}</TableCell>
              <TableCell className="text-right">
                {p.missing > 0 ? (
                  <Link href={`/patches/${p.id}#missing`} className={p.failed ? "font-medium text-red-700 dark:text-red-300" : "font-medium"}>
                    {p.missing}
                    {p.failed > 0 ? ` (${p.failed} failed)` : ""}
                  </Link>
                ) : (
                  <span className="text-muted-foreground">0</span>
                )}
              </TableCell>
              <TableCell className="text-right text-foreground/80">{p.installed}</TableCell>
              <TableCell><ToneBadge tone={approvalTone(p.approval)}>{p.approval}</ToneBadge></TableCell>
              <TableCell className="text-xs whitespace-nowrap text-muted-foreground">{p.release_date ? formatDate(p.release_date) : "—"}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
  )

  return (
    <>
      <PageHeader
        title="Patches"
        description={`${total} patch${total === 1 ? "" : "es"} in the catalog, from agent scans`}
        actions={
          <>
            <Button asChild variant="outline"><Link href="/patches/compliance">Compliance</Link></Button>
            {can(actor, "patch.deploy") && <Button asChild variant="outline"><Link href="/patches/policies">Policies</Link></Button>}
            <Button asChild variant="outline"><Link href="/patches/deployments">Deployments</Link></Button>
            {can(actor, "patch.deploy") && <Button asChild><Link href="/patches/deployments/new">New deployment</Link></Button>}
          </>
        }
      />

      <DataCard
        title="Patch catalog"
        toolbar={
          <FilterBar>
            <FormSelect size="sm" className="w-32" name="os" defaultValue={sp.os ?? ""} aria-label="Operating system">
              <option value="">Any OS</option>
              {OS_FAMILIES.map((o) => (
                <option key={o} value={o}>{OS_LABELS[o]}</option>
              ))}
            </FormSelect>
            <FormSelect size="sm" className="w-36" name="severity" defaultValue={sp.severity ?? ""} aria-label="Severity">
              <option value="">Any severity</option>
              {SEVERITIES.map((s) => (
                <option key={s} value={s}>{humanize(s)}</option>
              ))}
            </FormSelect>
            <FormSelect size="sm" className="w-44" name="classification" defaultValue={sp.classification ?? ""} aria-label="Classification">
              <option value="">Any classification</option>
              {CLASSIFICATIONS.map((c) => (
                <option key={c} value={c}>{humanize(c)}</option>
              ))}
            </FormSelect>
            <FormSelect size="sm" className="w-36" name="approval" defaultValue={sp.approval ?? ""} aria-label="Approval">
              <option value="">Any approval</option>
              {APPROVALS.map((a) => (
                <option key={a} value={a}>{humanize(a)}</option>
              ))}
            </FormSelect>
            <Label className="font-normal">
              <Checkbox name="missing" value="1" defaultChecked={sp.missing === "1"} /> Missing somewhere
            </Label>
            <SearchField defaultValue={sp.q} placeholder="Title, KB or package…" />
          </FilterBar>
        }
        footer={<TableFooterBar page={page} pageSize={pageSize} total={total} entityName="patches" href={(p) => `/patches${qs(base, { page: p })}`} />}
      >
        {rows.length === 0 ? (
          <EmptyState icon={ShieldCheck} title="No patches">
            {total === 0 && !sp.q ? "Patches appear here when enrolled devices report a patch scan." : "No patches match these filters."}
          </EmptyState>
        ) : approve ? (
          <ActionForm action={bulkApprovalAction}>
            <div className="flex flex-wrap items-center gap-2 border-b px-5 py-3">
              <span className="mr-1 text-sm text-muted-foreground">With selected:</span>
              <SubmitButton name="decision" value="approved" size="sm">Approve</SubmitButton>
              <SubmitButton name="decision" value="declined" variant="outline" size="sm">Decline</SubmitButton>
              <SubmitButton name="decision" value="pending" variant="ghost" size="sm">Reset to pending</SubmitButton>
            </div>
            {table}
          </ActionForm>
        ) : (
          table
        )}
      </DataCard>
    </>
  )
}
