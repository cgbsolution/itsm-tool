/** Catalog item details form fields (server component), shared by the new and edit pages. */
import { FormField, FormSelect } from "@/components/common"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PRIORITIES, PRIORITY_LABELS } from "@/lib/itsm/vocab"
import type { CatalogItemRow } from "@/lib/catalog/service"
import type { itemFormOptions } from "@/lib/catalog/queries"
import { MarkdownEditor } from "../../kb/client"

type Options = Awaited<ReturnType<typeof itemFormOptions>>

export function ItemFields({ item, options }: { item?: CatalogItemRow; options: Options }) {
  const approverGroups = options.groups.filter((g) => g.kind === "approvers" || g.kind === "cab" || g.id === item?.approver_group_id)
  const otherGroups = options.groups.filter((g) => !approverGroups.includes(g))
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
      <div className="min-w-0 space-y-4">
        <div className="grid gap-4 sm:grid-cols-[1fr_14rem]">
          <FormField label="Name" htmlFor="name" required>
            <Input id="name" name="name" required minLength={2} maxLength={200} defaultValue={item?.name ?? ""} placeholder="New laptop" />
          </FormField>
          <FormField label="Category" htmlFor="categoryId">
            <FormSelect id="categoryId" name="categoryId" defaultValue={item?.category_id ?? ""}>
              <option value="">— None —</option>
              {options.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </FormSelect>
          </FormField>
        </div>
        <FormField label="Short description" htmlFor="shortDescription" hint="Shown on the catalog card.">
          <Input id="shortDescription" name="shortDescription" maxLength={300} defaultValue={item?.short_description ?? ""} />
        </FormField>
        <FormField label="Description" htmlFor="description" hint="Shown above the request form. Markdown is supported.">
          <MarkdownEditor id="description" name="description" rows={7} defaultValue={item?.description ?? ""} />
        </FormField>
      </div>

      <div className="space-y-4">
        <Label className="font-medium font-normal">
          <Checkbox name="isActive" defaultChecked={item?.is_active ?? true} /> Active (shown in the catalog)
        </Label>
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Who can see it" htmlFor="visibility">
            <FormSelect id="visibility" name="visibility" defaultValue={item?.visibility ?? "all"}>
              <option value="all">Everyone</option>
              <option value="staff">IT staff only</option>
            </FormSelect>
          </FormField>
          <FormField label="Sort order" htmlFor="sortOrder">
            <Input id="sortOrder" name="sortOrder" type="number" defaultValue={item?.sort_order ?? 0} />
          </FormField>
        </div>
        <FormField label="Default priority" htmlFor="defaultPriority">
          <FormSelect id="defaultPriority" name="defaultPriority" defaultValue={item?.default_priority ?? "medium"}>
            {[...PRIORITIES].reverse().map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABELS[p]}
              </option>
            ))}
          </FormSelect>
        </FormField>
        <FormField label="Ticket category" htmlFor="ticketCategoryId" hint="Set on the request ticket (for reports and SLAs).">
          <FormSelect id="ticketCategoryId" name="ticketCategoryId" defaultValue={item?.ticket_category_id ?? ""}>
            <option value="">— None —</option>
            {options.ticketCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </FormSelect>
        </FormField>
        <FormField label="Fulfilment group" htmlFor="fulfilmentGroupId" hint="The request is routed to this group.">
          <FormSelect id="fulfilmentGroupId" name="fulfilmentGroupId" defaultValue={item?.fulfilment_group_id ?? ""}>
            <option value="">— IT team queue —</option>
            {options.groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </FormSelect>
        </FormField>

        <fieldset className="space-y-3 rounded-xl border p-4">
          <legend className="px-1 text-sm font-semibold text-foreground">Approval</legend>
          <Label className="font-normal">
            <Checkbox name="requiresApproval" defaultChecked={item?.requires_approval ?? false} /> Requires approval
          </Label>
          <Label className="items-start font-normal">
            <Checkbox name="approveByManager" defaultChecked={item?.approve_by_manager ?? false} className="mt-0.5" />
            <span>
              Requester&apos;s manager approves first
              <span className="block text-xs text-muted-foreground">Skipped when the requester has no manager.</span>
            </span>
          </Label>
          <FormField label="Approver group" htmlFor="approverGroupId">
            <FormSelect id="approverGroupId" name="approverGroupId" defaultValue={item?.approver_group_id ?? ""}>
              <option value="">— None —</option>
              {approverGroups.length > 0 && (
                <optgroup label="Approver groups">
                  {approverGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </optgroup>
              )}
              {otherGroups.length > 0 && (
                <optgroup label="Other groups">
                  {otherGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </FormSelect>
          </FormField>
          <FormField label="The group decides when" htmlFor="approvalMode">
            <FormSelect id="approvalMode" name="approvalMode" defaultValue={item?.approval_mode ?? "any"}>
              <option value="any">Any one member approves</option>
              <option value="all">Every member approves</option>
            </FormSelect>
          </FormField>
          <p className="mt-1.5 text-xs text-muted-foreground">Nobody approves their own request. Without anyone who can approve, the request goes straight to fulfilment with a note.</p>
        </fieldset>
      </div>
    </div>
  )
}
