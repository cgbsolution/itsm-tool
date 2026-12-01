import { requirePermission } from "@/lib/auth/session"
import { itemFormOptions } from "@/lib/catalog/queries"
import { ActionForm, SubmitButton } from "@/components/client"
import { PageHeader, SectionCard } from "@/components/common"
import { createItemAction } from "../../actions"
import { ItemFields } from "../../item-form"

export const metadata = { title: "New catalog item" }

export default async function NewCatalogItemPage() {
  const actor = await requirePermission("catalog.manage")
  const options = await itemFormOptions(actor)
  return (
    <>
      <PageHeader title="New catalog item" description="After saving you can build its request form and fulfilment tasks." back={{ href: "/catalog/manage", label: "Manage catalog" }} />
      <ActionForm action={createItemAction}>
        <SectionCard>
          <ItemFields options={options} />
          <div className="mt-4 flex justify-end border-t border-border pt-4">
            <SubmitButton pendingText="Creating…">Create item</SubmitButton>
          </div>
        </SectionCard>
      </ActionForm>
    </>
  )
}
