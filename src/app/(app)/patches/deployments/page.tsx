import Link from "next/link"
import { requirePermission, can } from "@/lib/auth/session"
import { listDeployments } from "@/lib/endpoints/queries"
import { DEPLOYMENT_STATUSES, deploymentTone } from "@/lib/endpoints/vocab"
import { humanize } from "@/lib/itsm/vocab"
import { formatDateTime } from "@/lib/format"
import { DataCard, EmptyState, NavTabs, PageHeader, qs, TableFooterBar, ToneBadge, When } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

export const metadata = { title: "Patch deployments" }

type SP = Record<string, string | undefined>

export default async function DeploymentsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const actor = await requirePermission("endpoint.view")
  const sp = await searchParams
  const tz = actor.tenant.timezone
  const { rows, total, page, pageSize } = await listDeployments(actor, { status: sp.status, page: Number(sp.page) || 1 })
  const base: SP = { ...sp, page: undefined }
  const deploy = can(actor, "patch.deploy")

  return (
    <>
      <PageHeader
        title="Patch deployments"
        description="Approved patches pushed to device groups and devices"
        actions={
          <>
            <Button asChild variant="outline"><Link href="/patches">Patch catalog</Link></Button>
            {deploy && <Button asChild variant="outline"><Link href="/patches/policies">Policies</Link></Button>}
            {deploy && <Button asChild><Link href="/patches/deployments/new">New deployment</Link></Button>}
          </>
        }
      />
      <DataCard
        subHeader={
          <NavTabs
            label="Deployment status"
            items={[
          { href: "/patches/deployments", label: "All", active: !sp.status },
          ...DEPLOYMENT_STATUSES.filter((s) => s !== "draft").map((s) => ({ href: `/patches/deployments?status=${s}`, label: humanize(s), active: sp.status === s })),
            ]}
          />
        }
        footer={<TableFooterBar page={page} pageSize={pageSize} total={total} entityName="deployments" href={(p) => `/patches/deployments${qs(base, { page: p })}`} />}
      >
        {rows.length === 0 ? (
          <EmptyState title="No deployments" action={deploy ? <Button asChild><Link href="/patches/deployments/new">New deployment</Link></Button> : undefined}>
          Approve patches in the catalog, then deploy them to a group (for example the Pilot ring first).
        </EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Targets</TableHead>
                <TableHead>Schedule</TableHead>
                <TableHead>Progress</TableHead>
                <TableHead>Created</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((d) => {
                const pct = d.jobs_total ? Math.round((d.jobs_done / d.jobs_total) * 100) : d.status === "completed" ? 100 : 0
                return (
                  <TableRow key={d.id}>
                    <TableCell className="max-w-md">
                      <Link href={`/patches/deployments/${d.id}`} className="font-medium">{d.name}</Link>
                      <div className="text-xs text-muted-foreground">
                        {d.patch_count} patch{d.patch_count === 1 ? "" : "es"}
                        {d.policy_name ? ` · policy ${d.policy_name}` : ""}
                        {d.change_number ? ` · ${d.change_number}` : ""}
                      </div>
                    </TableCell>
                    <TableCell><ToneBadge tone={deploymentTone(d.status)}>{d.status}</ToneBadge></TableCell>
                    <TableCell className="text-foreground/80">
                      {[d.group_names.join(", "), d.device_count ? `${d.device_count} device${d.device_count === 1 ? "" : "s"}` : ""].filter(Boolean).join(" + ") || "—"}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {d.maintenance_window_name ? `Window: ${d.maintenance_window_name}` : d.scheduled_at ? formatDateTime(d.scheduled_at, tz) : "Immediately"}
                      {d.status === "scheduled" && d.scheduled_at && d.maintenance_window_name && <div>next {formatDateTime(d.scheduled_at, tz)}</div>}
                    </TableCell>
                    <TableCell className="min-w-40">
                      {d.jobs_total > 0 ? (
                        <>
                          <div className="h-1.5 w-full overflow-hidden rounded bg-muted">
                            <div className={`h-full ${d.jobs_failed ? "bg-amber-500" : "bg-emerald-500"}`} style={{ width: `${pct}%` }} />
                          </div>
                          <div className="mt-0.5 text-xs text-muted-foreground">
                            {d.jobs_done}/{d.jobs_total} devices done{d.jobs_failed ? `, ${d.jobs_failed} failed` : ""}
                          </div>
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">{d.status === "scheduled" ? "Not started" : "No jobs"}</span>
                      )}
                    </TableCell>
                    <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                      <When value={d.created_at} timeZone={tz} />
                      {d.created_by_name ? <div>{d.created_by_name}</div> : d.policy_name ? <div>by policy</div> : null}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
      </DataCard>
    </>
  )
}
