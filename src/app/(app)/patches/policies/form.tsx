/** Fields of a patch policy (create and edit). Server-rendered. */
import type { PolicyRow } from "@/lib/endpoints/queries"
import { CLASSIFICATIONS, REBOOT_BEHAVIORS, REBOOT_LABELS, WEEKDAY_LABELS } from "@/lib/endpoints/vocab"
import { humanize } from "@/lib/itsm/vocab"
import { FormSelect } from "@/components/common"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Field, FieldLabel } from "@/components/ui/field"

export function PolicyFields({
  policy,
  groups,
  windows,
  canApprove,
  tz,
}: {
  policy?: PolicyRow
  groups: { id: string; name: string; ring: number }[]
  windows: { id: string; name: string }[]
  canApprove: boolean
  tz: string
}) {
  const classes = new Set(policy?.auto_approve_classifications ?? [])
  const days = new Set(policy?.schedule_days ?? [])
  return (
    <div className="space-y-4">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor="pname">Name</FieldLabel>
          <Input id="pname" name="name" required minLength={2} maxLength={200} defaultValue={policy?.name} placeholder="e.g. Pilot: security updates weekly" />
        </Field>
        <Field>
          <FieldLabel htmlFor="pgroup">Applies to</FieldLabel>
          <FormSelect id="pgroup" name="deviceGroupId" defaultValue={policy?.device_group_id ?? ""}>
            <option value="">Every device</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>{g.name} (ring {g.ring})</option>
            ))}
          </FormSelect>
        </Field>
      </div>
      <Field>
        <FieldLabel htmlFor="pdesc">Description</FieldLabel>
        <Input id="pdesc" name="description" maxLength={2000} defaultValue={policy?.description ?? ""} />
      </Field>

      <fieldset className="rounded-xl border p-4">
        <legend className="px-1 text-sm font-medium text-foreground/80">Auto-approval</legend>
        {!canApprove && <p className="mt-1.5 text-xs text-muted-foreground mt-0 mb-2">Auto-approval needs the permission to approve patches.</p>}
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {CLASSIFICATIONS.map((c) => (
            <Label key={c} className="font-normal">
              <Checkbox name="autoApproveClassifications" value={c} defaultChecked={classes.has(c)} disabled={!canApprove} /> {humanize(c)}
            </Label>
          ))}
        </div>
        {!canApprove && [...classes].map((c) => <input key={c} type="hidden" name="autoApproveClassifications" value={c} />)}
        <div className="mt-2 flex items-center gap-2 text-sm">
          <span>after</span>
          <Input name="autoApproveDelayDays" type="number" min={0} max={365} defaultValue={policy?.auto_approve_delay_days ?? 0} className="w-20" aria-label="Delay in days" />
          <span>days since first seen</span>
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground">Pending patches of these classifications that a covered device is missing are approved automatically.</p>
      </fieldset>

      <fieldset className="rounded-xl border p-4">
        <legend className="px-1 text-sm font-medium text-foreground/80">Automatic deployment</legend>
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
          {WEEKDAY_LABELS.map((d, i) => (
            <Label key={d} className="font-normal">
              <Checkbox name="scheduleDays" value={i} defaultChecked={days.has(i)} /> {d}
            </Label>
          ))}
        </div>
        <div className="mt-2 grid gap-3 sm:grid-cols-3">
          <Field>
            <FieldLabel htmlFor="ptime">At ({tz})</FieldLabel>
            <Input id="ptime" name="scheduleTime" type="time" required defaultValue={policy?.schedule_time ?? "02:00"} />
          </Field>
          <Field>
            <FieldLabel htmlFor="pwindow">Then wait for</FieldLabel>
            <FormSelect id="pwindow" name="maintenanceWindowId" defaultValue={policy?.maintenance_window_id ?? ""}>
              <option value="">No window (install at once)</option>
              {windows.map((w) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </FormSelect>
          </Field>
          <Field>
            <FieldLabel htmlFor="preboot">Reboot</FieldLabel>
            <FormSelect id="preboot" name="rebootBehavior" defaultValue={policy?.reboot_behavior ?? "if_required"}>
              {REBOOT_BEHAVIORS.map((r) => (
                <option key={r} value={r}>{REBOOT_LABELS[r]}</option>
              ))}
            </FormSelect>
          </Field>
        </div>
        <p className="mt-1.5 text-xs text-muted-foreground">On the chosen days and time, a deployment of every approved patch the group is missing is created. No days = no automatic deployment.</p>
      </fieldset>

      <Label className="font-normal">
        <Checkbox name="isActive" defaultChecked={policy ? policy.is_active : true} /> Active
      </Label>
    </div>
  )
}
