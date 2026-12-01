import { requirePermission } from "@/lib/auth/session"
import { listCategoriesAdmin, type AdminCategory } from "@/lib/admin/itsm"
import { ActionForm, SubmitButton } from "@/components/client"
import { cn, Disclosure, EmptyState, Note, PageHeader, SectionCard, ToneBadge } from "@/components/common"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ItsmTabs } from "../tabs"
import { TypeChecks, typesLabel } from "../parts"
import { createCategoryAction, deleteCategoryAction, updateCategoryAction } from "../actions"
import { Card } from "@/components/ui/card"

export const metadata = { title: "Categories" }

function CategoryRowForm({ c, top, usedBy }: { c: AdminCategory; top: boolean; usedBy: number }) {
  return (
    <div className="flex flex-wrap items-start gap-2">
      <ActionForm action={updateCategoryAction.bind(null, c.id)} className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
        <Input name="name" defaultValue={c.name} className={cn("h-9 w-56", top && "font-medium")} required maxLength={100} aria-label="Name" />
        <Input name="sortOrder" type="number" defaultValue={c.sort_order} className="h-9 w-20" aria-label="Order" title="Order (lower first)" />
        {top && <TypeChecks selected={c.ticket_types} compact />}
        <Label className="text-xs text-foreground/80 font-normal">
          <Checkbox name="isActive" defaultChecked={c.is_active} /> Active
        </Label>
        <SubmitButton variant="outline" size="sm">Save</SubmitButton>
      </ActionForm>
      <div className="flex items-center gap-2 pt-1">
        {!c.is_active && <ToneBadge>Inactive</ToneBadge>}
        {usedBy > 0 ? (
          <span className="text-xs text-muted-foreground" title="Used categories cannot be deleted; deactivate them instead">
            {usedBy} ticket{usedBy === 1 ? "" : "s"}
          </span>
        ) : (
          <ActionForm action={deleteCategoryAction.bind(null, c.id)} confirm={`Delete ${c.name}${top ? " and its sub-categories" : ""}?`}>
            <SubmitButton variant="ghost" size="sm" className="text-destructive">Delete</SubmitButton>
          </ActionForm>
        )}
      </div>
    </div>
  )
}

export default async function CategoriesPage() {
  const actor = await requirePermission("admin.itsm")
  const cats = await listCategoriesAdmin(actor)
  const parents = cats.filter((c) => !c.parent_id)
  const childrenOf = (id: string) => cats.filter((c) => c.parent_id === id)
  return (
    <>
      <PageHeader title="ITSM settings" description="Categories and sub-categories offered when a ticket is raised" back={{ href: "/admin", label: "Administration" }} />
      <ItsmTabs active="categories" />
      <Note>
        Order: lower numbers come first. Record types apply to a category and its sub-categories; ticking none is the same as ticking all. Renaming does not change tickets already logged, which keep the name they
        were filed under. A category that tickets use cannot be deleted; deactivate it so it is no longer offered.
      </Note>
      <SectionCard title="Add a category">
        <ActionForm action={createCategoryAction.bind(null, null)} className="flex flex-wrap items-center gap-2" resetOnSuccess>
          <Input name="name" placeholder="Category name" className="w-64" required maxLength={100} aria-label="Category name" />
          <Input name="sortOrder" type="number" placeholder="Order" className="w-24" aria-label="Order" />
          <TypeChecks selected={null} compact />
          <SubmitButton size="sm">Add category</SubmitButton>
        </ActionForm>
      </SectionCard>
      {parents.length === 0 ? (
        <EmptyState framed title="No categories yet">Add the first category above.</EmptyState>
      ) : (
        <div className="space-y-3">
          {parents.map((p) => {
            const subs = childrenOf(p.id)
            const usedBy = p.ticket_count + subs.reduce((n, s) => n + s.ticket_count, 0)
            return (
              <Card key={p.id} className={cn("gap-0 py-0", !p.is_active && "opacity-75")}>
                <div className="border-b px-5 py-4">
                  <CategoryRowForm c={p} top usedBy={usedBy} />
                  <div className="mt-1 text-xs text-muted-foreground">{typesLabel(p.ticket_types)}</div>
                </div>
                <Disclosure
                  className="px-5 py-3"
                  triggerClassName="text-muted-foreground"
                  title={<span>{subs.length} sub-categor{subs.length === 1 ? "y" : "ies"}</span>}
                >
                  <div className="mt-3 space-y-3 border-l-2 pl-4">
                    {subs.map((s) => (
                      <CategoryRowForm key={s.id} c={s} top={false} usedBy={s.ticket_count} />
                    ))}
                    <ActionForm action={createCategoryAction.bind(null, p.id)} className="flex flex-wrap items-center gap-2 pt-1" resetOnSuccess>
                      <Input name="name" placeholder={`New sub-category of ${p.name}`} className="w-64" required maxLength={100} aria-label="Sub-category name" />
                      <Input name="sortOrder" type="number" placeholder="Order" className="w-20" aria-label="Order" />
                      <SubmitButton variant="outline" size="sm">Add sub-category</SubmitButton>
                    </ActionForm>
                  </div>
                </Disclosure>
              </Card>
            )
          })}
        </div>
      )}
    </>
  )
}
