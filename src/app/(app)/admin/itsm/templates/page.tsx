import Link from "next/link"
import { requirePermission } from "@/lib/auth/session"
import { listTemplatesAdmin } from "@/lib/admin/templates"
import { DataCard, PageHeader, RefPill, ToneBadge, When } from "@/components/common"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ItsmTabs } from "../tabs"

export const metadata = { title: "Email templates" }

export default async function TemplatesPage() {
  const actor = await requirePermission("admin.itsm")
  const rows = await listTemplatesAdmin(actor)
  const tz = actor.tenant.timezone
  return (
    <>
      <PageHeader title="ITSM settings" description="The wording of the emails this tenant sends" back={{ href: "/admin", label: "Administration" }} />
      <ItsmTabs active="templates" />
      <p className="mt-1.5 text-xs text-muted-foreground">
        Templates are plain text with {"{{placeholders}}"}. The tenant&apos;s brand name and colour are added on sending. A customised template replaces the default until you
        reset it.
      </p>
      <DataCard>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Template</TableHead>
              <TableHead>Sent</TableHead>
              <TableHead>Text</TableHead>
              <TableHead>Changed</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((t) => (
              <TableRow key={t.key}>
                <TableCell>
                  <RefPill href={`/admin/itsm/templates/${encodeURIComponent(t.key)}`}>
                    {t.key}
                  </RefPill>
                </TableCell>
                <TableCell className="text-foreground/80">{t.description}</TableCell>
                <TableCell>{t.overridden ? <ToneBadge tone="blue">Customised</ToneBadge> : <ToneBadge>Default</ToneBadge>}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{t.overridden ? <When value={t.updated_at} timeZone={tz} /> : "—"}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DataCard>
    </>
  )
}
