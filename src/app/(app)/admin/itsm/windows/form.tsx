/** Maintenance window / change freeze form (server component). */
import type { WindowRow } from "@/lib/itsm/windows"
import { toLocalInput } from "@/lib/validate"
import { RECURRENCES, RECURRENCE_LABELS, WINDOW_KINDS, WINDOW_KIND_LABELS, WINDOW_SCOPES, WINDOW_SCOPE_LABELS } from "@/lib/admin/windows"
import { FormField, FormSelect } from "@/components/common"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

export function WindowFields({ w, timeZone }: { w?: WindowRow; timeZone: string }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <FormField label="Name" htmlFor="name" required>
        <Input id="name" name="name" required maxLength={200} defaultValue={w?.name ?? ""} />
      </FormField>
      <FormField label="Kind" htmlFor="kind" hint="During a change freeze, changes and patch deployments are blocked">
        <FormSelect id="kind" name="kind" defaultValue={w?.kind ?? "maintenance"}>
          {WINDOW_KINDS.map((k) => (
            <option key={k} value={k}>
              {WINDOW_KIND_LABELS[k]}
            </option>
          ))}
        </FormSelect>
      </FormField>
      <FormField label="Description" htmlFor="description" className="sm:col-span-2">
        <Textarea id="description" name="description" rows={2} maxLength={2000} defaultValue={w?.description ?? ""} />
      </FormField>
      <FormField label="Applies to" htmlFor="appliesTo">
        <FormSelect id="appliesTo" name="appliesTo" defaultValue={w?.applies_to ?? "all"}>
          {WINDOW_SCOPES.map((s) => (
            <option key={s} value={s}>
              {WINDOW_SCOPE_LABELS[s]}
            </option>
          ))}
        </FormSelect>
      </FormField>
      <div />
      <FormField label="Starts" htmlFor="startsAt" required hint={`Time zone: ${timeZone}`}>
        <Input id="startsAt" name="startsAt" type="datetime-local" required defaultValue={toLocalInput(w?.starts_at, timeZone)} />
      </FormField>
      <FormField label="Ends" htmlFor="endsAt" required>
        <Input id="endsAt" name="endsAt" type="datetime-local" required defaultValue={toLocalInput(w?.ends_at, timeZone)} />
      </FormField>
      <FormField label="Repeats" htmlFor="recurrence" hint="A repeating window keeps its length and time of day">
        <FormSelect id="recurrence" name="recurrence" defaultValue={w?.recurrence ?? "none"}>
          {RECURRENCES.map((r) => (
            <option key={r} value={r}>
              {RECURRENCE_LABELS[r]}
            </option>
          ))}
        </FormSelect>
      </FormField>
      <FormField label="Repeat until" htmlFor="recurrenceUntil" hint="Optional. Leave empty to repeat forever.">
        <Input id="recurrenceUntil" name="recurrenceUntil" type="datetime-local" defaultValue={toLocalInput(w?.recurrence_until, timeZone)} />
      </FormField>
      <Label className="sm:col-span-2 font-normal">
        <Checkbox name="isActive" defaultChecked={w?.is_active ?? true} /> Active
      </Label>
    </div>
  )
}
