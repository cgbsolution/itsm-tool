import Link from "next/link"
import { requirePermission, can } from "@/lib/auth/session"
import { listDevices, listDeviceGroups } from "@/lib/endpoints/queries"
import { ONLINE_MINUTES, OS_FAMILIES, OS_LABELS, STALE_DAYS, type OsFamily } from "@/lib/endpoints/vocab"
import { DataCard, EmptyState, FormSelect, PageHeader, qs, TableFooterBar, ToneBadge, When } from "@/components/common"
import { FilterBar, SearchField } from "@/components/common/filter-bar"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

export const metadata = { title: "Devices" }

type SP = Record<string, string | undefined>

function SeenDot({ at }: { at: Date | null }) {
  const ms = at ? Date.now() - new Date(at).getTime() : Infinity
  const cls = ms < ONLINE_MINUTES * 60_000 ? "bg-emerald-500" : ms < STALE_DAYS * 86_400_000 ? "bg-slate-300" : "bg-red-400"
  const label = ms < ONLINE_MINUTES * 60_000 ? "Online" : ms < STALE_DAYS * 86_400_000 ? "Offline" : "Stale"
  return <span className={`inline-block h-2 w-2 shrink-0 rounded-full ${cls}`} title={label} aria-label={label} />
}

export default async function DevicesPage({ searchParams }: { searchParams: Promise<SP> }) {
  const actor = await requirePermission("endpoint.view")
  const sp = await searchParams
  const tz = actor.tenant.timezone
  const [{ rows, total, page, pageSize }, groups] = await Promise.all([
    listDevices(actor, { q: sp.q, os: sp.os, group: sp.group, seen: sp.seen, missing: sp.missing, reboot: sp.reboot, status: sp.status, page: Number(sp.page) || 1 }),
    listDeviceGroups(actor.tenantId),
  ])
  const base: SP = { ...sp, page: undefined }
  const manage = can(actor, "endpoint.manage")

  return (
    <>
      <PageHeader
        title="Devices"
        description={`${total} ${sp.status === "retired" ? "retired" : sp.status === "all" ? "" : "managed"} device${total === 1 ? "" : "s"}`}
        actions={
          <>
            <Button asChild variant="outline"><Link href="/patches/compliance">Compliance</Link></Button>
            {manage && <Button asChild variant="outline"><Link href="/endpoints/groups">Device groups</Link></Button>}
            {manage && <Button asChild><Link href="/endpoints/enrol">Enrol devices</Link></Button>}
          </>
        }
      />

      <DataCard
        title="Managed devices"
        toolbar={
          <FilterBar>
            <SearchField defaultValue={sp.q} placeholder="Host name, serial, IP or user…" />
            <FormSelect size="sm" className="w-40" name="os" defaultValue={sp.os ?? ""} aria-label="Operating system">
              <option value="">Any OS</option>
              {OS_FAMILIES.map((o) => (
                <option key={o} value={o}>{OS_LABELS[o]}</option>
              ))}
            </FormSelect>
            <FormSelect size="sm" className="w-40" name="group" defaultValue={sp.group ?? ""} aria-label="Group">
              <option value="">Any group</option>
              <option value="none">No group</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </FormSelect>
            <FormSelect size="sm" className="w-40" name="seen" defaultValue={sp.seen ?? ""} aria-label="Last seen">
              <option value="">Any last seen</option>
              <option value="online">Online (seen in {ONLINE_MINUTES} min)</option>
              <option value="offline">Offline</option>
              <option value="stale">Stale (over {STALE_DAYS} days)</option>
            </FormSelect>
            <FormSelect size="sm" className="w-40" name="status" defaultValue={sp.status ?? "active"} aria-label="Status">
              <option value="active">Active</option>
              <option value="retired">Retired</option>
              <option value="all">Active and retired</option>
            </FormSelect>
            <div className="contents">
              <Label className="font-normal">
                <Checkbox name="missing" value="critical" defaultChecked={sp.missing === "critical"} /> Missing critical
              </Label>
              <Label className="font-normal">
                <Checkbox name="reboot" value="1" defaultChecked={sp.reboot === "1"} /> Reboot pending
              </Label>
              
            </div>
          </FilterBar>
        }
        footer={<TableFooterBar entityName="devices" page={page} pageSize={pageSize} total={total} href={(p) => `/endpoints${qs(base, { page: p })}`} />}
      >
        {rows.length === 0 ? (
          <EmptyState title="No devices" action={manage ? <Button asChild><Link href="/endpoints/enrol">Enrol devices</Link></Button> : undefined}>
          {total === 0 && !sp.q && !sp.os && !sp.group && !sp.seen ? "Install the agent on a device with an enrolment token and it appears here." : "No devices match these filters."}
        </EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Host name</TableHead>
                <TableHead>OS</TableHead>
                <TableHead>Group</TableHead>
                <TableHead>Last seen</TableHead>
                <TableHead>Missing patches</TableHead>
                <TableHead>Reboot</TableHead>
                <TableHead>Agent</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((d) => (
                <TableRow key={d.id}>
                  <TableCell className="whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <SeenDot at={d.last_seen_at} />
                      <Link href={`/endpoints/${d.id}`} className="font-medium">{d.hostname}</Link>
                      {d.status === "retired" && <ToneBadge>Retired</ToneBadge>}
                    </div>
                    <div className="mt-0.5 pl-4 text-xs text-muted-foreground">
                      {[d.serial_no, d.last_ip].filter(Boolean).join(" · ") || "—"}
                    </div>
                  </TableCell>
                  <TableCell className="text-foreground/80">
                    <div>{d.os_name ?? OS_LABELS[d.os_family as OsFamily] ?? d.os_family}</div>
                    {d.os_version && <div className="text-xs text-muted-foreground">{d.os_version}</div>}
                  </TableCell>
                  <TableCell className="text-foreground/80">{d.group_name ?? <span className="text-muted-foreground">—</span>}</TableCell>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                    <When value={d.last_seen_at} timeZone={tz} />
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {d.missing === 0 ? (
                      <span className="text-xs text-muted-foreground">None</span>
                    ) : (
                      <span className="flex items-center gap-1.5">
                        <span className="text-foreground/80">{d.missing}</span>
                        {d.missing_critical > 0 && <ToneBadge tone="red">{d.missing_critical} critical</ToneBadge>}
                      </span>
                    )}
                  </TableCell>
                  <TableCell>{d.reboot_pending ? <ToneBadge tone="purple">Pending</ToneBadge> : <span className="text-xs text-muted-foreground">—</span>}</TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{d.agent_version ?? "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DataCard>
    </>
  )
}
