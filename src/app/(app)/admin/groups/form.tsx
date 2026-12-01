/** Group form fields (server component). */
import { FormField, FormSelect } from "@/components/common"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { GROUP_KINDS, GROUP_KIND_LABELS, type GroupRow } from "@/lib/admin/groups"

export function GroupFields({ defaults, people }: { defaults?: Partial<GroupRow>; people: { id: string; full_name: string; email: string }[] }) {
  const d = defaults ?? {}
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <FormField label="Name" htmlFor="name" required>
        <Input id="name" name="name" required maxLength={120} defaultValue={d.name ?? ""} />
      </FormField>
      <FormField label="Used for" htmlFor="kind" hint="Change Advisory Board groups approve normal and emergency changes">
        <FormSelect id="kind" name="kind" defaultValue={d.kind ?? "support"}>
          {GROUP_KINDS.map((k) => (
            <option key={k} value={k}>
              {GROUP_KIND_LABELS[k]}
            </option>
          ))}
        </FormSelect>
      </FormField>
      <FormField label="Description" htmlFor="description" className="sm:col-span-2">
        <Input id="description" name="description" maxLength={1000} defaultValue={d.description ?? ""} />
      </FormField>
      <FormField label="Group email" htmlFor="email" hint="A shared mailbox or distribution list, if the group has one">
        <Input id="email" name="email" type="email" maxLength={320} defaultValue={d.email ?? ""} />
      </FormField>
      <FormField label="Manager" htmlFor="managerId">
        <FormSelect id="managerId" name="managerId" defaultValue={d.manager_id ?? ""}>
          <option value="">— None —</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.full_name || p.email} ({p.email})
            </option>
          ))}
        </FormSelect>
      </FormField>
      <Label className="sm:col-span-2 font-normal">
        <Checkbox name="isActive" defaultChecked={d.is_active ?? true} /> Active (inactive groups cannot receive new tickets)
      </Label>
    </div>
  )
}
