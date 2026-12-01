/** Custom field form (server component). */
import type { CustomFieldRow } from "@/lib/itsm/config"
import { FIELD_TYPES, FIELD_TYPE_LABELS } from "@/lib/admin/fields"
import { FormField, FormSelect } from "@/components/common"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { TypeChecks } from "../parts"

export function FieldFields({ field }: { field?: CustomFieldRow }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <FormField
        label="Key"
        htmlFor="key"
        required={!field}
        hint={field ? "The key cannot change: ticket values are stored under it." : "Lowercase letters, digits and underscores, starting with a letter (e.g. asset_tag). It cannot be changed later."}
      >
        {field ? (
          <Input readOnly value={field.key} className="bg-muted/60 font-mono" />
        ) : (
          <Input id="key" name="key" className="font-mono" required pattern="[a-z][a-z0-9_]{0,40}" maxLength={41} />
        )}
      </FormField>
      <FormField label="Label" htmlFor="label" required>
        <Input id="label" name="label" required maxLength={100} defaultValue={field?.label ?? ""} />
      </FormField>
      <FormField label="Type" htmlFor="fieldType" required hint={field ? "Changing the type does not convert values already saved." : undefined}>
        <FormSelect id="fieldType" name="fieldType" defaultValue={field?.field_type ?? "text"}>
          {FIELD_TYPES.map((t) => (
            <option key={t} value={t}>
              {FIELD_TYPE_LABELS[t]}
            </option>
          ))}
        </FormSelect>
      </FormField>
      <FormField label="Order" htmlFor="sortOrder" hint="Lower numbers come first">
        <Input id="sortOrder" name="sortOrder" type="number" defaultValue={field?.sort_order ?? ""} />
      </FormField>
      <FormField label="Options" htmlFor="options" hint="For “Pick one” and “Pick several”: one option per line" className="sm:col-span-2">
        <Textarea id="options" name="options" rows={4} defaultValue={field?.options.join("\n") ?? ""} />
      </FormField>
      <FormField label="Help text" htmlFor="helpText" className="sm:col-span-2" hint="Shown under the field (for “Yes / no”, it is the checkbox label)">
        <Input id="helpText" name="helpText" maxLength={500} defaultValue={field?.help_text ?? ""} />
      </FormField>
      <fieldset className="sm:col-span-2">
        <legend className="mb-2 text-sm font-medium">Record types</legend>
        <TypeChecks selected={field?.ticket_types ?? null} />
      </fieldset>
      <div className="flex flex-wrap gap-4 sm:col-span-2">
        <Label className="font-normal">
          <Checkbox name="required" defaultChecked={field?.required ?? false} /> Required
        </Label>
        <Label className="font-normal">
          <Checkbox name="isActive" defaultChecked={field?.is_active ?? true} /> Active (shown on tickets)
        </Label>
      </div>
    </div>
  )
}
