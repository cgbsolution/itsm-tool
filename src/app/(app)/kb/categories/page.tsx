import { requirePermission } from "@/lib/auth/session"
import { kbCategories } from "@/lib/kb/queries"
import { ActionForm, SubmitButton } from "@/components/client"
import { EmptyState, PageHeader, SectionCard } from "@/components/common"
import { Input } from "@/components/ui/input"
import { createKbCategoryAction, deleteKbCategoryAction, updateKbCategoryAction } from "../actions"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"

export const metadata = { title: "Knowledge categories" }

export default async function KbCategoriesPage() {
  const actor = await requirePermission("kb.publish")
  const categories = await kbCategories(actor)
  return (
    <>
      <PageHeader title="Knowledge categories" description="Group articles so readers can browse them. Deleting a category keeps its articles." back={{ href: "/kb", label: "Knowledge base" }} />
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <SectionCard title={`Categories (${categories.length})`}>
          {categories.length === 0 ? (
            <EmptyState title="No categories yet">Add one on the right, e.g. Accounts and passwords, Network and VPN, Email, Printing.</EmptyState>
          ) : (
            <ul className="divide-y divide-border">
              {categories.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-2 py-2">
                  <ActionForm action={updateKbCategoryAction.bind(null, c.id)} className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
                    <Input name="name" defaultValue={c.name} required maxLength={100} className="min-w-0 flex-1" aria-label="Name" />
                    <Input name="sortOrder" type="number" defaultValue={c.sort_order} className="w-20" aria-label="Sort order" title="Sort order" />
                    <SubmitButton variant="outline" size="sm">Save</SubmitButton>
                  </ActionForm>
                  <span className="w-20 text-right text-xs text-muted-foreground">{c.articles} articles</span>
                  <ActionForm action={deleteKbCategoryAction.bind(null, c.id)} confirm={`Delete the category "${c.name}"? Its ${c.articles} articles stay, without a category.`}>
                    <SubmitButton variant="ghost" size="sm" className="text-destructive">Delete</SubmitButton>
                  </ActionForm>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
        <SectionCard title="Add a category">
          <ActionForm action={createKbCategoryAction} resetOnSuccess className="space-y-5">
            <Field>
              <FieldLabel htmlFor="new-name">Name</FieldLabel>
              <Input id="new-name" name="name" required maxLength={100} />
            </Field>
            <Field>
              <FieldLabel htmlFor="new-sort">Sort order</FieldLabel>
              <Input id="new-sort" name="sortOrder" type="number" defaultValue={(categories.at(-1)?.sort_order ?? 0) + 10} />
              <FieldDescription>Lower numbers come first.</FieldDescription>
            </Field>
            <SubmitButton>Add category</SubmitButton>
          </ActionForm>
        </SectionCard>
      </div>
    </>
  )
}
