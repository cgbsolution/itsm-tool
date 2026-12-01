import Link from "next/link"
import { requirePermission } from "@/lib/auth/session"
import { listCustomFieldsAdmin, FIELD_TYPE_LABELS } from "@/lib/admin/fields"
import { ActionForm, FormDialog, SubmitButton } from "@/components/client"
import { DataCard, EmptyState, PageHeader, ToneBadge } from "@/components/common"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ItsmTabs } from "../tabs"
import { Note, typesLabel } from "../parts"
import { FieldFields } from "./form"
import { createFieldAction } from "../actions"
import { Button } from "@/components/ui/button"
import { Plus } from "lucide-react"

export const metadata = { title: "Custom fields" }

export default async function FieldsPage() {
  const actor = await requirePermission("admin.itsm")
  const fields = await listCustomFieldsAdmin(actor)
  return (
    <>
      <PageHeader title="ITSM settings" description="Extra fields on tickets" back={{ href: "/admin", label: "Administration" }}
        actions={
          <FormDialog trigger={<Button><Plus /> Add a field</Button>} title="Add a field" className="sm:max-w-2xl">
            <ActionForm action={createFieldAction} className="space-y-5">
              <FieldFields />
              <SubmitButton>Add field</SubmitButton>
            </ActionForm>
          </FormDialog>
        }
      />
      <ItsmTabs active="fields" />
      <Note>The key of a field cannot change once it is created: values on tickets are stored under it. To retire a field, deactivate it.</Note>
      {fields.length === 0 ? (
        <EmptyState framed title="No custom fields">Add one, for example an asset tag or a cost centre.</EmptyState>
      ) : (
        <DataCard>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order</TableHead>
                <TableHead>Label</TableHead>
                <TableHead>Key</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Record types</TableHead>
                <TableHead>Required</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {fields.map((f) => (
                <TableRow key={f.id} className={f.is_active ? "" : "opacity-60"}>
                  <TableCell className="text-muted-foreground">{f.sort_order}</TableCell>
                  <TableCell>
                    <Link href={`/admin/itsm/fields/${f.id}`} className="font-medium">
                      {f.label}
                    </Link>
                    {f.help_text && <div className="text-xs text-muted-foreground">{f.help_text}</div>}
                  </TableCell>
                  <TableCell className="font-mono text-xs">{f.key}</TableCell>
                  <TableCell>
                    {FIELD_TYPE_LABELS[f.field_type]}
                    {f.options.length > 0 && <div className="text-xs text-muted-foreground">{f.options.length} options</div>}
                  </TableCell>
                  <TableCell className="text-xs text-foreground/80">{typesLabel(f.ticket_types)}</TableCell>
                  <TableCell>{f.required ? "Yes" : "No"}</TableCell>
                  <TableCell>{f.is_active ? <ToneBadge tone="green">Active</ToneBadge> : <ToneBadge>Inactive</ToneBadge>}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataCard>
      )}
    </>
  )
}
