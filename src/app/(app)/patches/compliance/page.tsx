import Link from "next/link"
import { requirePermission, can } from "@/lib/auth/session"
import { complianceSummary } from "@/lib/endpoints/queries"
import { approvalTone, severityTone } from "@/lib/endpoints/vocab"
import { humanize } from "@/lib/itsm/vocab"
import { pct } from "@/lib/format"
import { EmptyState, PageHeader, SectionCard, StatCard, ToneBadge, When } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { RotateCw, ShieldAlert, ShieldCheck, WifiOff } from "lucide-react"

export const metadata = { title: "Patch compliance" }

function Bar({ part, whole }: { part: number; whole: number }) {
  const v = whole ? Math.round((part / whole) * 100) : 0
  return (
    <div className="h-1.5 w-full overflow-hidden rounded bg-muted">
      <div className={`h-full ${v >= 95 ? "bg-emerald-500" : v >= 80 ? "bg-amber-500" : "bg-red-500"}`} style={{ width: `${v}%` }} />
    </div>
  )
}

export default async function CompliancePage() {
  const actor = await requirePermission("endpoint.view")
  const tz = actor.tenant.timezone
  const s = await complianceSummary(actor.tenantId)
  const rate = s.total ? Math.round((s.compliant / s.total) * 100) : null

  return (
    <>
      <PageHeader
        back={{ href: "/patches", label: "Patches" }}
        title="Patch compliance"
        description="A device is compliant when no approved security or critical patch is missing (pending reboot counts as installed)."
        actions={can(actor, "report.view") ? <Button asChild variant="outline"><a href="/api/export/compliance">Export CSV</a></Button> : undefined}
      />
      {s.total === 0 ? (
        <EmptyState framed title="No managed devices yet" action={can(actor, "endpoint.manage") ? <Button asChild><Link href="/endpoints/enrol">Enrol devices</Link></Button> : undefined} />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard icon={ShieldCheck} label="Compliant" value={rate === null ? "—" : `${rate}%`} tone={rate === null ? undefined : rate >= 95 ? "green" : rate >= 80 ? "amber" : "red"} hint={`${s.compliant} of ${s.total} active devices`} />
            <StatCard icon={ShieldAlert} label="Not compliant" value={s.total - s.compliant} href="/endpoints?missing=critical" tone={s.total - s.compliant ? "red" : "green"} hint="missing approved security/critical" />
            <StatCard icon={WifiOff} label="Not seen in 7 days" value={s.stale.length} href="/endpoints?seen=stale" tone={s.stale.length ? "amber" : undefined} hint={`${s.neverScanned} never scanned`} />
            <StatCard icon={RotateCw} label="Reboot pending" value={s.rebootPending} href="/endpoints?reboot=1" tone={s.rebootPending ? "amber" : undefined} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <SectionCard title="By device group" bodyClassName="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Group</TableHead>
                    <TableHead className="text-right">Devices</TableHead>
                    <TableHead className="text-right">Compliant</TableHead>
                    <TableHead className="w-40"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {s.groups.map((g) => (
                    <TableRow key={g.group_id ?? "none"}>
                      <TableCell>
                        <Link href={`/endpoints?group=${g.group_id ?? "none"}`}>{g.name}</Link>
                      </TableCell>
                      <TableCell className="text-right">{g.devices}</TableCell>
                      <TableCell className="text-right">{pct(g.compliant, g.devices)}</TableCell>
                      <TableCell className="align-middle"><Bar part={g.compliant} whole={g.devices} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </SectionCard>

            <SectionCard title="Top 10 missing patches" bodyClassName="p-0">
              {s.topMissing.length === 0 ? (
                <p className="p-4 text-sm text-muted-foreground">Nothing is missing.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Patch</TableHead>
                      <TableHead>Severity</TableHead>
                      <TableHead>Approval</TableHead>
                      <TableHead className="text-right">Devices</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {s.topMissing.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell className="max-w-xs">
                          <Link href={`/patches/${p.id}`}>{p.title}</Link>
                          <div className="text-xs text-muted-foreground">{[p.kb, humanize(p.classification)].filter(Boolean).join(" · ")}</div>
                        </TableCell>
                        <TableCell><ToneBadge tone={severityTone(p.severity)}>{p.severity}</ToneBadge></TableCell>
                        <TableCell><ToneBadge tone={approvalTone(p.approval)}>{p.approval}</ToneBadge></TableCell>
                        <TableCell className="text-right">{p.missing}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </SectionCard>
          </div>

          <SectionCard title={`Devices not seen in 7 days (${s.stale.length})`} bodyClassName="p-0">
            {s.stale.length === 0 ? (
              <p className="p-4 text-sm text-muted-foreground">Every active device checked in during the last 7 days.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Device</TableHead>
                    <TableHead>Group</TableHead>
                    <TableHead>Last seen</TableHead>
                    <TableHead className="text-right">Missing required</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {s.stale.slice(0, 200).map((d) => (
                    <TableRow key={d.id}>
                      <TableCell><Link href={`/endpoints/${d.id}`}>{d.hostname}</Link></TableCell>
                      <TableCell className="text-foreground/80">{d.group_name ?? "—"}</TableCell>
                      <TableCell className="text-xs text-muted-foreground"><When value={d.last_seen_at} timeZone={tz} /></TableCell>
                      <TableCell className="text-right">{d.missing_required}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </SectionCard>
        </div>
      )}
    </>
  )
}
