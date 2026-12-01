/** Create / edit form for a CI class (server component around the client attribute editor). */
import { ActionForm, SubmitButton } from "@/components/client"
import { FormField, FormSelect, SectionCard } from "@/components/common"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { CLASS_CATEGORIES } from "@/lib/cmdb/vocab"
import type { CiAttribute } from "@/lib/cmdb/classes"
import { saveClassAction } from "../actions"
import { AttributeEditor } from "./attribute-editor"

const cap = (s: string) => s.replace(/^\w/, (c) => c.toUpperCase())

export function ClassForm({ cls }: { cls?: { id: string; key: string; name: string; category: string; is_active: boolean; attributes: CiAttribute[] } }) {
  return (
    <ActionForm action={saveClassAction.bind(null, cls?.id ?? null)} className="max-w-5xl space-y-4">
      <SectionCard>
        <div className="grid gap-5 sm:grid-cols-3">
          <FormField label="Key" htmlFor="key" required={!cls} hint={cls ? "The key cannot be changed." : "Lower-case, e.g. ups or badge_reader. Used in imports."}>
            {cls ? (
              <Input id="key" className="bg-muted/50 font-mono text-xs" value={cls.key} readOnly />
            ) : (
              <Input id="key" name="key" className="font-mono text-xs" required pattern="[a-z][a-z0-9_]{0,40}" maxLength={41} />
            )}
          </FormField>
          <FormField label="Name" htmlFor="name" required>
            <Input id="name" name="name" required maxLength={120} defaultValue={cls?.name ?? ""} />
          </FormField>
          <FormField label="Category" htmlFor="category" required>
            <FormSelect id="category" name="category" defaultValue={cls?.category ?? "hardware"}>
              {CLASS_CATEGORIES.map((c) => (
                <option key={c} value={c}>{cap(c)}</option>
              ))}
            </FormSelect>
          </FormField>
        </div>
        {cls && (
          <Label className="mt-3 font-normal">
            <Checkbox name="isActive" defaultChecked={cls.is_active} /> Active (inactive classes cannot be chosen for new items)
          </Label>
        )}
      </SectionCard>
      <SectionCard title="Attributes">
        <AttributeEditor initial={cls?.attributes ?? []} />
      </SectionCard>
      <SubmitButton pendingText="Saving…">{cls ? "Save class" : "Create class"}</SubmitButton>
    </ActionForm>
  )
}
