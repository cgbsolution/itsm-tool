import { requirePermission } from "@/lib/auth/session"
import { approvedPatchOptions, deviceOptions, listDeviceGroups, patchMaintenanceWindows } from "@/lib/endpoints/queries"
import { OS_FAMILIES, OS_LABELS, REBOOT_BEHAVIORS, REBOOT_LABELS, severityTone, type OsFamily } from "@/lib/endpoints/vocab"
import { humanize } from "@/lib/itsm/vocab"
import { formatDate, formatDateTime } from "@/lib/format"
import { ActionForm, SubmitButton } from "@/components/client"
import { FormSelect, PageHeader, SectionCard, ToneBadge } from "@/components/common"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { CheckAll } from "../../../endpoints/client"
import { createDeploymentAction } from "../../actions"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { FilterBar, SearchField } from "@/components/common/filter-bar"

export const metadata = { title: "New deployment" }

type SP = Record<string, string | undefined>

export default async function NewDeploymentPage({ searchParams }: { searchParams: Promise<SP> }) {
  const actor = await requirePermission("patch.deploy")
  const sp = await searchParams
  const tz = actor.tenant.timezone
  const [patches, groups, devices, windows] = await Promise.all([
    approvedPatchOptions(actor, { q: sp.q, os: sp.os, all: sp.all === "1" }),
    listDeviceGroups(actor.tenantId),
    deviceOptions(actor.tenantId),
    patchMaintenanceWindows(actor.tenantId),
  ])
  const preselect = new Set((sp.patch ?? "").split(",").filter(Boolean))
  const today = formatDate(new Date().toISOString().slice(0, 10))

  return (
    <>
      <PageHeader back={{ href: "/patches/deployments", label: "Deployments" }} title="New patch deployment" description="Each target device gets the selected approved patches it is missing." />

      <SectionCard bodyClassName="py-4">
        <FilterBar className="xl:justify-start">
          <SearchField defaultValue={sp.q} placeholder="Filter approved patches…" className="sm:w-80" />
          <FormSelect size="sm" className="w-36" name="os" defaultValue={sp.os ?? ""} aria-label="Operating system">
            <option value="">Any OS</option>
            {OS_FAMILIES.map((o) => (
              <option key={o} value={o}>{OS_LABELS[o]}</option>
            ))}
          </FormSelect>
          <Label className="font-normal">
            <Checkbox name="all" value="1" defaultChecked={sp.all === "1"} /> Include patches no device misses
          </Label>
          {sp.patch && <input type="hidden" name="patch" value={sp.patch} />}
        </FilterBar>
      </SectionCard>

      <ActionForm action={createDeploymentAction} className="grid gap-6 lg:grid-cols-[1fr_24rem]">
        <SectionCard title={`Approved patches (${patches.length})`} bodyClassName="p-0">
          {patches.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">No approved patches {sp.all === "1" ? "" : "are missing on any device "}match. Approve patches in the catalog first.</p>
          ) : (
            <div className="max-h-[36rem] overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-8"><CheckAll name="patchIds" /></TableHead>
                    <TableHead>Patch</TableHead>
                    <TableHead>Severity</TableHead>
                    <TableHead className="text-right">Missing on</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {patches.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell><Checkbox name="patchIds" data-check="patchIds" value={p.id} defaultChecked={preselect.has(p.id)} aria-label={`Select ${p.title}`} /></TableCell>
                      <TableCell>
                        <Label className="block font-normal">{p.title}</Label>
                        <span className="text-xs text-muted-foreground">
                          {[p.kb, OS_LABELS[p.os_family as OsFamily], humanize(p.classification), p.package_file_id ? "offline package" : null].filter(Boolean).join(" · ")}
                        </span>
                      </TableCell>
                      <TableCell><ToneBadge tone={severityTone(p.severity)}>{p.severity}</ToneBadge></TableCell>
                      <TableCell className="text-right text-foreground/80">{p.missing}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </SectionCard>

        <div className="space-y-6">
          <SectionCard title="Deployment">
            <div className="space-y-3">
              <Field>
                <FieldLabel htmlFor="dname">Name</FieldLabel>
                <Input id="dname" name="name" required minLength={3} maxLength={200} defaultValue={`Patches ${today}`} />
              </Field>
              <Field>
                <FieldLabel htmlFor="ddesc">Description</FieldLabel>
                <Textarea id="ddesc" name="description" rows={2} maxLength={5000} className="min-h-0" />
              </Field>
              <Field>
                <FieldLabel htmlFor="dchange">Change number (optional)</FieldLabel>
                <Input id="dchange" name="changeNumber" maxLength={40} className="font-mono" placeholder="CHG0001234" />
                <FieldDescription>The change must be scheduled or implementing.</FieldDescription>
              </Field>
            </div>
          </SectionCard>

          <SectionCard title="Targets">
            <div className="space-y-3">
              <fieldset>
                <legend className="mb-2 text-sm font-medium">Device groups</legend>
                <div className="space-y-1">
                  {groups.map((g) => (
                    <Label key={g.id} className="font-normal">
                      <Checkbox name="targetGroupIds" value={g.id} />
                      {g.name} <span className="text-xs text-muted-foreground">ring {g.ring} · {g.devices} device{g.devices === 1 ? "" : "s"}</span>
                    </Label>
                  ))}
                  {groups.length === 0 && <p className="text-sm text-muted-foreground">No groups.</p>}
                </div>
              </fieldset>
              <Field>
                <FieldLabel htmlFor="ddevices">Individual devices</FieldLabel>
                <div id="ddevices" role="group" aria-label="Individual devices" className="grid max-h-52 gap-2.5 overflow-y-auto rounded-lg border bg-card p-3">
                  {devices.map((d) => (
                    <Label key={d.id} className="font-normal">
                      <Checkbox name="targetDeviceIds" value={d.id} /> {d.hostname}
                      {d.group_name && <span className="text-xs text-muted-foreground">{d.group_name}</span>}
                    </Label>
                  ))}
                  {devices.length === 0 && <p className="text-sm text-muted-foreground">No devices.</p>}
                </div>
                <FieldDescription>Groups and devices are combined.</FieldDescription>
              </Field>
            </div>
          </SectionCard>

          <SectionCard title="Schedule">
            <RadioGroup name="schedule" defaultValue="now" className="gap-4">
              <Label className="font-normal">
                <RadioGroupItem value="now" /> Start now
              </Label>
              <div className="space-y-2">
                <Label className="font-normal">
                  <RadioGroupItem value="at" /> At a time ({tz})
                </Label>
                <Input type="datetime-local" name="scheduledAt" className="ml-6 w-auto" aria-label="Start time" />
              </div>
              <div className="space-y-2">
                <Label className="font-normal">
                  <RadioGroupItem value="window" disabled={windows.length === 0} /> In the next maintenance window
                </Label>
                <div className="pl-6">
                  <FormSelect name="maintenanceWindowId" disabled={windows.length === 0} aria-label="Maintenance window">
                    {windows.length === 0 && <option value="">No maintenance windows for patches</option>}
                    {windows.map((w) => (
                      <option key={w.id} value={w.id}>{w.name} ({w.recurrence === "none" ? formatDateTime(w.starts_at, tz) : `${w.recurrence}, from ${formatDateTime(w.starts_at, tz)}`})</option>
                    ))}
                  </FormSelect>
                </div>
              </div>
            </RadioGroup>
            <div className="mt-5">
              <Field>
                <FieldLabel htmlFor="dreboot">Reboot</FieldLabel>
                <FormSelect id="dreboot" name="rebootBehavior" defaultValue="if_required">
                  {REBOOT_BEHAVIORS.map((r) => (
                    <option key={r} value={r}>{REBOOT_LABELS[r]}</option>
                  ))}
                </FormSelect>
              </Field>
            </div>
          </SectionCard>
          <SubmitButton className="w-full">Create deployment</SubmitButton>
        </div>
      </ActionForm>
    </>
  )
}
