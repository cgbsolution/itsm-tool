import Link from "next/link"
import { notFound } from "next/navigation"
import { requirePermission, can } from "@/lib/auth/session"
import { AppError } from "@/lib/errors"
import { deviceJobs, devicePatches, deviceSoftware, getDevice, listDeviceGroups, type DevicePatchRow } from "@/lib/endpoints/queries"
import { JobList } from "../components"
import {
  ONLINE_MINUTES,
  OS_LABELS,
  REBOOT_BEHAVIORS,
  REBOOT_LABELS,
  formatUptime,
  patchStateTone,
  severityTone,
  shellsFor,
  approvalTone,
  type OsFamily,
} from "@/lib/endpoints/vocab"
import { ActionForm, FormDialog, SubmitButton } from "@/components/client"
import { EmptyState, FormSelect, KeyValues, NavTabs, PageHeader, qs, SectionCard, ToneBadge, When } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { formatDate, formatDateTime } from "@/lib/format"
import { humanize } from "@/lib/itsm/vocab"
import {
  deviceJobAction,
  deviceSettingsAction,
  installNowAction,
  rebootAction,
  retireAction,
  runScriptAction,
} from "../actions"
import { Monitor } from "lucide-react"
import { FilterBar, SearchField } from "@/components/common/filter-bar"
import { Field, FieldLabel } from "@/components/ui/field"

type SP = Record<string, string | undefined>

export const metadata = { title: "Device" }

function PatchTable({ rows, tz }: { rows: DevicePatchRow[]; tz: string }) {
  if (!rows.length) return <p className="text-sm text-muted-foreground">None.</p>
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Patch</TableHead>
            <TableHead>Severity</TableHead>
            <TableHead>Approval</TableHead>
            <TableHead>State</TableHead>
            <TableHead>Detected / installed</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((p) => (
            <TableRow key={p.patch_id}>
              <TableCell className="max-w-xl">
                <Link href={`/patches/${p.patch_id}`}>{p.title}</Link>
                <div className="text-xs text-muted-foreground">{[p.kb, humanize(p.classification), p.release_date ? `released ${formatDate(p.release_date)}` : null].filter(Boolean).join(" · ")}</div>
                {p.last_error && <div className="mt-1 text-xs text-red-700 dark:text-red-300">{p.last_error}</div>}
              </TableCell>
              <TableCell><ToneBadge tone={severityTone(p.severity)}>{p.severity}</ToneBadge></TableCell>
              <TableCell><ToneBadge tone={approvalTone(p.approval)}>{p.approval}</ToneBadge></TableCell>
              <TableCell><ToneBadge tone={patchStateTone(p.state)}>{humanize(p.state)}</ToneBadge></TableCell>
              <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                {p.installed_at ? <>Installed <When value={p.installed_at} timeZone={tz} /></> : <>Detected <When value={p.detected_at} timeZone={tz} /></>}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

export default async function DevicePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  const actor = await requirePermission("endpoint.view")
  const { id } = await params
  const sp = await searchParams
  let d
  try {
    d = await getDevice(actor, id)
  } catch (e) {
    if (e instanceof AppError && e.status === 404) notFound()
    throw e
  }
  const tz = actor.tenant.timezone
  const manage = can(actor, "endpoint.manage")
  const canScript = can(actor, "endpoint.run_script")
  const active = d.status === "active"
  const tab = ["software", "patches", "jobs", "script"].includes(sp.tab ?? "") ? sp.tab! : "overview"
  const online = d.last_seen_at && Date.now() - new Date(d.last_seen_at).getTime() < ONLINE_MINUTES * 60_000

  const [patches, jobs, software, groups] = await Promise.all([
    devicePatches(actor, d.id),
    tab === "jobs" || tab === "overview" ? deviceJobs(actor, d.id, tab === "jobs" ? 200 : 5) : Promise.resolve([]),
    tab === "software" ? deviceSoftware(actor, d.id, sp.sq) : Promise.resolve({ rows: [], total: 0 }),
    manage ? listDeviceGroups(actor.tenantId) : Promise.resolve([]),
  ])
  const missing = patches.filter((p) => p.state === "missing" || p.state === "failed")
  const missingCritical = missing.filter((p) => p.severity === "critical").length
  const approvedMissing = missing.filter((p) => p.approval === "approved").length
  const inv = (d.inventory ?? {}) as { hardware?: { disks?: { name?: string | null; size_gb?: number | null; free_gb?: number | null }[] }; os?: { install_date?: string | null } }
  const disks = Array.isArray(inv.hardware?.disks) ? inv.hardware!.disks! : []
  const base = `/endpoints/${d.id}`

  return (
    <>
      <PageHeader
        variant="hero"
        back={{ href: "/endpoints", label: "Devices" }}
        eyebrow="Device"
        eyebrowIcon={Monitor}
        title={d.hostname}
        description={
          <span className="mt-2 flex flex-wrap items-center gap-2">
            <ToneBadge tone={online ? "green" : "gray"}>{online ? "Online" : "Offline"}</ToneBadge>
            {!active && <ToneBadge tone="red">Retired</ToneBadge>}
            {d.group_name && <ToneBadge tone="blue">{d.group_name}</ToneBadge>}
            {d.reboot_pending && <ToneBadge tone="purple">Reboot pending</ToneBadge>}
            {missingCritical > 0 && <ToneBadge tone="red">{missingCritical} critical missing</ToneBadge>}
            {d.tags.map((t) => (
              <ToneBadge key={t}>{t}</ToneBadge>
            ))}
            <span className="text-xs">
              Last seen <When value={d.last_seen_at} timeZone={tz} />
            </span>
          </span>
        }
      />

      <NavTabs
        items={[
          { href: base, label: "Overview", active: tab === "overview" },
          { href: `${base}?tab=software`, label: "Software", active: tab === "software" },
          { href: `${base}?tab=patches`, label: `Patches${missing.length ? ` (${missing.length} missing)` : ""}`, active: tab === "patches" },
          { href: `${base}?tab=jobs`, label: "Jobs", active: tab === "jobs" },
          ...(canScript && active ? [{ href: `${base}?tab=script`, label: "Run script", active: tab === "script" }] : []),
        ]}
      />

      {tab === "overview" && (
        <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
          <div className="min-w-0 space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <SectionCard title="Hardware">
                <KeyValues
                  items={[
                    ["Manufacturer", d.manufacturer],
                    ["Model", d.model],
                    ["Serial number", d.serial_no],
                    ["CPU", d.cpu ? `${d.cpu}${d.cpu_cores ? ` (${d.cpu_cores} cores)` : ""}` : null],
                    ["Memory", d.ram_mb ? `${(d.ram_mb / 1024).toFixed(1)} GB` : null],
                    ["Disk", d.disk_total_gb !== null ? `${d.disk_free_gb ?? "?"} GB free of ${d.disk_total_gb} GB` : null],
                    ...(disks.length > 1
                      ? ([["Volumes", disks.map((x) => `${x.name ?? "?"} ${x.free_gb ?? "?"}/${x.size_gb ?? "?"} GB`).join(", ")]] as [string, string][])
                      : []),
                  ]}
                />
              </SectionCard>
              <SectionCard title="Operating system">
                <KeyValues
                  items={[
                    ["OS", d.os_name ?? OS_LABELS[d.os_family as OsFamily]],
                    ["Version", [d.os_version, d.os_build ? `build ${d.os_build}` : null].filter(Boolean).join(" · ") || null],
                    ["Architecture", d.arch],
                    ["Domain", d.domain],
                    ["Installed", inv.os?.install_date ? formatDate(inv.os.install_date) : null],
                    ["Logged on", d.logged_on_user],
                    ["Uptime", d.uptime_seconds !== null ? formatUptime(d.uptime_seconds) : null],
                  ]}
                />
              </SectionCard>
              <SectionCard title="Network">
                <KeyValues
                  items={[
                    ["IP addresses", d.ip_addresses.length ? d.ip_addresses.join(", ") : null],
                    ["MAC addresses", d.mac_addresses.length ? <span key="m" className="font-mono text-xs">{d.mac_addresses.join(", ")}</span> : null],
                    ["Last connected from", d.last_ip],
                  ]}
                />
              </SectionCard>
              <SectionCard title="Agent">
                <KeyValues
                  items={[
                    ["Agent version", d.agent_version],
                    ["Enrolled", formatDateTime(d.enrolled_at, tz)],
                    ["Last seen", d.last_seen_at ? formatDateTime(d.last_seen_at, tz) : null],
                    ["Last inventory", d.last_inventory_at ? formatDateTime(d.last_inventory_at, tz) : "Never"],
                    ["Last patch scan", d.last_scan_at ? formatDateTime(d.last_scan_at, tz) : "Never"],
                    [
                      "CMDB item",
                      d.ci_id ? (
                        can(actor, "cmdb.view") ? (
                          <Link key="ci" href={`/cmdb/${d.ci_id}`}>{d.ci_code ?? "Open"}{d.ci_name && d.ci_name !== d.ci_code ? ` · ${d.ci_name}` : ""}</Link>
                        ) : (
                          d.ci_code ?? "Linked"
                        )
                      ) : (
                        "Not linked yet (after the first inventory)"
                      ),
                    ],
                  ]}
                />
              </SectionCard>
            </div>
            <SectionCard title="Patch status" actions={<Link href={`${base}?tab=patches`} className="text-xs">All patches</Link>}>
              <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                <div><div className="text-2xl font-semibold">{missing.length}</div><div className="text-xs text-muted-foreground">missing</div></div>
                <div><div className={`text-2xl font-semibold ${missingCritical ? "text-red-600 dark:text-red-300" : ""}`}>{missingCritical}</div><div className="text-xs text-muted-foreground">critical missing</div></div>
                <div><div className="text-2xl font-semibold">{approvedMissing}</div><div className="text-xs text-muted-foreground">approved, not installed</div></div>
                <div><div className="text-2xl font-semibold">{patches.filter((p) => p.state === "installed").length}</div><div className="text-xs text-muted-foreground">installed</div></div>
              </div>
            </SectionCard>
            <SectionCard title="Recent jobs" actions={<Link href={`${base}?tab=jobs`} className="text-xs">All jobs</Link>}>
              <JobList jobs={jobs} tz={tz} deviceId={d.id} canCancel={manage} />
            </SectionCard>
          </div>

          <aside className="space-y-6">
            {manage && active && (
              <SectionCard title="Actions">
                <div className="space-y-2">
                  <ActionForm action={deviceJobAction.bind(null, d.id, "inventory")}>
                    <SubmitButton variant="outline" className="w-full">Run inventory</SubmitButton>
                  </ActionForm>
                  <ActionForm action={deviceJobAction.bind(null, d.id, "scan")}>
                    <SubmitButton variant="outline" className="w-full">Scan for patches now</SubmitButton>
                  </ActionForm>
                  <FormDialog trigger={<Button variant="outline" className="w-full">Install missing patches…</Button>} title="Install missing patches">
                    <ActionForm action={installNowAction.bind(null, d.id)} className="space-y-4" confirm={`Install ${approvedMissing} approved patch(es) on ${d.hostname} now?`}>
                      <p className="text-sm text-muted-foreground">{approvedMissing} approved patch{approvedMissing === 1 ? " is" : "es are"} missing on this device.</p>
                      <FormSelect name="reboot" defaultValue="if_required" aria-label="Reboot behaviour">
                        {REBOOT_BEHAVIORS.map((r) => (
                          <option key={r} value={r}>{REBOOT_LABELS[r]}</option>
                        ))}
                      </FormSelect>
                      <SubmitButton className="w-full">Install now</SubmitButton>
                    </ActionForm>
                  </FormDialog>
                  <FormDialog trigger={<Button variant="outline" className="w-full">Reboot…</Button>} title={`Reboot ${d.hostname}`}>
                    <ActionForm action={rebootAction.bind(null, d.id)} className="space-y-4" confirm={`Reboot ${d.hostname}?`}>
                      <FormSelect name="delaySeconds" defaultValue="300" aria-label="Delay">
                        <option value="0">Immediately</option>
                        <option value="60">In 1 minute</option>
                        <option value="300">In 5 minutes</option>
                        <option value="900">In 15 minutes</option>
                        <option value="3600">In 1 hour</option>
                      </FormSelect>
                      <Input name="message" maxLength={500} placeholder="Message for the logged-on user (optional)" />
                      <SubmitButton variant="destructive" className="w-full">Reboot</SubmitButton>
                    </ActionForm>
                  </FormDialog>
                </div>
              </SectionCard>
            )}
            {manage && (
              <SectionCard title="Group and tags">
                <ActionForm action={deviceSettingsAction.bind(null, d.id)} className="space-y-2">
                  <FormSelect name="groupId" defaultValue={d.group_id ?? ""} aria-label="Device group">
                    <option value="">— No group —</option>
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>{g.name} (ring {g.ring})</option>
                    ))}
                  </FormSelect>
                  <Input name="tags" defaultValue={d.tags.join(", ")} placeholder="Tags, comma separated" />
                  <SubmitButton variant="outline" className="w-full">Save</SubmitButton>
                </ActionForm>
              </SectionCard>
            )}
            {manage && active && (
              <SectionCard title="Retire">
                <p className="mb-2 text-sm text-foreground/80">The agent can no longer connect and open jobs are cancelled. The device stops counting against the licence.</p>
                <ActionForm action={retireAction.bind(null, d.id)} confirm={`Retire ${d.hostname}? Its agent will be refused from now on; to manage it again it must be re-enrolled.`}>
                  <SubmitButton variant="destructive" className="w-full">Retire device</SubmitButton>
                </ActionForm>
              </SectionCard>
            )}
          </aside>
        </div>
      )}

      {tab === "software" && (
        <SectionCard
          title={`Installed software (${software.total})`}
          actions={
            <FilterBar>
              <input type="hidden" name="tab" value="software" />
              <SearchField name="sq" defaultValue={sp.sq} placeholder="Name or publisher…" />
            </FilterBar>
          }
          bodyClassName="p-0"
        >
          {software.rows.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">{d.last_inventory_at ? "No software matches." : "No inventory has been received from this device yet."}</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Version</TableHead>
                    <TableHead>Publisher</TableHead>
                    <TableHead>Installed</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {software.rows.map((s) => (
                    <TableRow key={`${s.name}\u0001${s.version}`}>
                      <TableCell>{s.name}</TableCell>
                      <TableCell className="font-mono text-xs">{s.version || "—"}</TableCell>
                      <TableCell className="text-foreground/80">{s.publisher ?? "—"}</TableCell>
                      <TableCell className="text-xs whitespace-nowrap text-muted-foreground">{s.installed_on ? formatDate(s.installed_on) : "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {software.total > software.rows.length && <p className="p-3 text-xs text-muted-foreground">Showing the first {software.rows.length} of {software.total}. Filter to narrow down.</p>}
            </div>
          )}
        </SectionCard>
      )}

      {tab === "patches" && (
        <div className="space-y-4">
          {!d.last_scan_at && <EmptyState framed title="No patch scan yet">The agent scans for patches after enrolment and then daily.</EmptyState>}
          <SectionCard title={`Missing (${patches.filter((p) => p.state === "missing").length})`}>
            <PatchTable rows={patches.filter((p) => p.state === "missing")} tz={tz} />
          </SectionCard>
          <SectionCard title={`Failed (${patches.filter((p) => p.state === "failed").length})`}>
            <PatchTable rows={patches.filter((p) => p.state === "failed")} tz={tz} />
          </SectionCard>
          {patches.some((p) => p.state === "pending_reboot") && (
            <SectionCard title={`Installed, waiting for a reboot (${patches.filter((p) => p.state === "pending_reboot").length})`}>
              <PatchTable rows={patches.filter((p) => p.state === "pending_reboot")} tz={tz} />
            </SectionCard>
          )}
          <SectionCard title={`Installed (${patches.filter((p) => p.state === "installed").length})`}>
            <PatchTable rows={patches.filter((p) => p.state === "installed")} tz={tz} />
          </SectionCard>
        </div>
      )}

      {tab === "jobs" && (
        <SectionCard title="Job history" actions={<Link href={`${base}${qs({ tab: "jobs" })}`} className="text-xs">Refresh</Link>}>
          <JobList jobs={jobs} tz={tz} deviceId={d.id} canCancel={manage} />
        </SectionCard>
      )}

      {tab === "script" && canScript && active && (
        <SectionCard title="Run a script">
          <p className="mb-3 text-sm text-foreground/80">
            The script runs as <strong>{d.os_family === "windows" ? "SYSTEM" : "root"}</strong> on {d.hostname} the next time the agent polls. Every script is recorded in
            the audit log with its SHA-256 hash and first 200 characters. Output (up to 64 KB) appears in the job history.
          </p>
          <ActionForm action={runScriptAction.bind(null, d.id)} className="space-y-5" confirm={`Run this script as ${d.os_family === "windows" ? "SYSTEM" : "root"} on ${d.hostname}?`}>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="shell">Shell</FieldLabel>
                <FormSelect id="shell" name="shell" defaultValue={shellsFor(d.os_family)[0]}>
                  {shellsFor(d.os_family).map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </FormSelect>
              </Field>
              <Field>
                <FieldLabel htmlFor="timeoutSeconds">Timeout (seconds)</FieldLabel>
                <Input id="timeoutSeconds" name="timeoutSeconds" type="number" min={10} max={3600} defaultValue={300} />
              </Field>
            </div>
            <Field>
              <FieldLabel htmlFor="script">Script</FieldLabel>
              <Textarea id="script" name="script" rows={12} required maxLength={100_000} className="font-mono text-xs" spellCheck={false} placeholder={d.os_family === "windows" ? "Get-Service | Where-Object Status -eq 'Stopped'" : "df -h"} />
            </Field>
            <SubmitButton variant="destructive">Run script</SubmitButton>
          </ActionForm>
        </SectionCard>
      )}
    </>
  )
}
