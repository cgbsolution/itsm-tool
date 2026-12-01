import { notFound } from "next/navigation"
import { requirePermission } from "@/lib/auth/session"
import { AppError } from "@/lib/errors"
import { config } from "@/lib/config"
import { getTemplateAdmin, sampleVars } from "@/lib/admin/templates"
import { formatDateTime } from "@/lib/format"
import { ActionForm, SubmitButton } from "@/components/client"
import { PageHeader, SectionCard, ToneBadge } from "@/components/common"
import { ItsmTabs } from "../../tabs"
import { TemplateEditor } from "./editor"
import { resetTemplateAction, saveTemplateAction } from "../../actions"

export const metadata = { title: "Edit email template" }

export default async function TemplatePage({ params }: { params: Promise<{ key: string }> }) {
  const actor = await requirePermission("admin.itsm")
  const { key: raw } = await params
  let key = raw
  try {
    key = decodeURIComponent(raw)
  } catch {
    notFound()
  }
  let t
  try {
    t = await getTemplateAdmin(actor, key)
  } catch (e) {
    if (e instanceof AppError && e.status === 404) notFound()
    throw e
  }
  const current = t.override ?? t.def
  const brand = { name: actor.tenant.brandName, color: actor.tenant.brandColor }
  return (
    <>
      <PageHeader
        title={<span className="font-mono">{t.key}</span>}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {t.def.description}
            {t.override ? (
              <ToneBadge tone="blue">Customised {formatDateTime(t.override.updated_at, actor.tenant.timezone)}</ToneBadge>
            ) : (
              <ToneBadge>Default text</ToneBadge>
            )}
          </span>
        }
        back={{ href: "/admin/itsm/templates", label: "Email templates" }}
      />
      <ItsmTabs active="templates" />
      <SectionCard>
        <ActionForm action={saveTemplateAction.bind(null, t.key)} className="space-y-5">
          <TemplateEditor
            key={t.override ? String(new Date(t.override.updated_at).getTime()) : "default"}
            initialSubject={current.subject}
            initialBody={current.body}
            placeholders={t.placeholders}
            sample={sampleVars(config.appUrl(), brand.name, actor.name)}
            brand={brand}
          />
          <SubmitButton>Save template</SubmitButton>
        </ActionForm>
      </SectionCard>
      {t.override && (
        <SectionCard title="Reset to default">
          <p className="mb-3 text-sm text-muted-foreground">Deletes the customised text. Emails go back to the built-in wording.</p>
          <ActionForm action={resetTemplateAction.bind(null, t.key)} confirm="Discard the customised text and use the default?">
            <SubmitButton variant="destructive">Reset to default</SubmitButton>
          </ActionForm>
        </SectionCard>
      )}
    </>
  )
}
