import Link from "next/link"
import { requirePermission } from "@/lib/auth/session"
import { adminCatalog } from "@/lib/catalog/queries"
import { ActionForm, SubmitButton } from "@/components/client"
import { EmptyState, PageHeader, SectionCard, ToneBadge } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PRIORITY_LABELS } from "@/lib/itsm/vocab"
import { createCatalogCategoryAction, deleteCatalogCategoryAction, starterItemsAction, updateCatalogCategoryAction } from "./actions"
import { Field, FieldLabel } from "@/components/ui/field"

export const metadata = { title: "Manage catalog" }

export default async function ManageCatalogPage() {
  const actor = await requirePermission("catalog.manage")
  const { categories, items } = await adminCatalog(actor)
  return (
    <>
      <PageHeader
        title="Manage the service catalog"
        description="Items, their request forms, approvals and fulfilment. Changes are recorded in the audit log."
        back={{ href: "/catalog", label: "Service catalog" }}
        actions={
          <>
            <ActionForm action={starterItemsAction} confirm="Create the starter items New laptop, Software installation, VPN access and Shared mailbox access? Existing items with these names are left alone.">
              <SubmitButton variant="outline" pendingText="Creating…">
                Create starter items
              </SubmitButton>
            </ActionForm>
            <Button asChild><Link href="/catalog/manage/items/new">
              New item
            </Link></Button>
          </>
        }
      />

      <div className="space-y-4">
        <SectionCard title={`Items (${items.length})`} bodyClassName="p-0">
          {items.length === 0 ? (
            <div className="p-4">
              <EmptyState title="No items yet">Create one with New item, or use Create starter items for four typical requests with ready-made forms.</EmptyState>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Item</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Approval</TableHead>
                    <TableHead>Fulfilment</TableHead>
                    <TableHead>Form</TableHead>
                    <TableHead>Priority</TableHead>
                    <TableHead>Sort</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((i) => (
                    <TableRow key={i.id}>
                      <TableCell className="max-w-xs">
                        <Link href={`/catalog/manage/items/${i.id}`} className="font-medium">
                          {i.name}
                        </Link>
                        <div className="mt-0.5 flex flex-wrap gap-1">
                          {!i.is_active && <ToneBadge>Inactive</ToneBadge>}
                          {i.visibility === "staff" && <ToneBadge tone="purple">IT staff only</ToneBadge>}
                        </div>
                      </TableCell>
                      <TableCell className="text-foreground/80">{i.category_name ?? "—"}</TableCell>
                      <TableCell className="text-xs text-foreground/80">
                        {i.requires_approval
                          ? [i.approve_by_manager && "Manager", i.approver_group_name && `${i.approver_group_name} (${i.approval_mode})`].filter(Boolean).join(" → ") || "Not configured"
                          : "None"}
                      </TableCell>
                      <TableCell className="text-xs text-foreground/80">
                        {i.fulfilment_group_name ?? "IT queue"}
                        {i.task_count > 0 && <div className="text-muted-foreground">{i.task_count} tasks</div>}
                      </TableCell>
                      <TableCell className="text-xs text-foreground/80">{i.field_count} fields</TableCell>
                      <TableCell className="text-xs text-foreground/80">{PRIORITY_LABELS[i.default_priority]}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{i.sort_order}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </SectionCard>

        <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
          <SectionCard title={`Categories (${categories.length})`}>
            {categories.length === 0 ? (
              <p className="text-sm text-muted-foreground">No categories yet. Items without a category are listed under "Requests".</p>
            ) : (
              <ul className="divide-y divide-border">
                {categories.map((c) => (
                  <li key={c.id} className="py-2.5">
                    <ActionForm action={updateCatalogCategoryAction.bind(null, c.id)} className="grid gap-2 sm:grid-cols-[1fr_1.5fr_5rem_auto_auto] sm:items-center">
                      <Input name="name" defaultValue={c.name} required maxLength={100} aria-label="Name" />
                      <Input name="description" defaultValue={c.description ?? ""} maxLength={1000} placeholder="Description" aria-label="Description" />
                      <Input name="sortOrder" type="number" defaultValue={c.sort_order} aria-label="Sort order" title="Sort order" />
                      <Label className="whitespace-nowrap font-normal">
                        <Checkbox name="isActive" defaultChecked={c.is_active} /> Active
                      </Label>
                      <SubmitButton variant="outline" size="sm">Save</SubmitButton>
                    </ActionForm>
                    <div className="mt-1 flex items-center justify-between text-xs text-muted-foreground">
                      <span>{c.items} items</span>
                      <ActionForm action={deleteCatalogCategoryAction.bind(null, c.id)} confirm={`Delete the category "${c.name}"? Its ${c.items} items stay, without a category.`}>
                        <SubmitButton variant="ghost" size="sm" className="h-7 text-xs text-muted-foreground hover:text-destructive">Delete</SubmitButton>
                      </ActionForm>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
          <SectionCard title="Add a category">
            <ActionForm action={createCatalogCategoryAction} resetOnSuccess className="space-y-5">
              <Field>
                <FieldLabel htmlFor="cat-name">Name</FieldLabel>
                <Input id="cat-name" name="name" required maxLength={100} placeholder="Hardware" />
              </Field>
              <Field>
                <FieldLabel htmlFor="cat-desc">Description</FieldLabel>
                <Input id="cat-desc" name="description" maxLength={1000} placeholder="Computers, phones and accessories" />
              </Field>
              <div className="grid grid-cols-2 items-end gap-3">
                <Field>
                  <FieldLabel htmlFor="cat-sort">Sort order</FieldLabel>
                  <Input id="cat-sort" name="sortOrder" type="number" defaultValue={(categories.at(-1)?.sort_order ?? 0) + 10} />
                </Field>
                <Label className="pb-2 font-normal">
                  <Checkbox name="isActive" defaultChecked /> Active
                </Label>
              </div>
              <SubmitButton>Add category</SubmitButton>
            </ActionForm>
          </SectionCard>
        </div>
      </div>
    </>
  )
}
