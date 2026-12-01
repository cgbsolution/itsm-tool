import type { ReactNode } from "react"
import Link from "next/link"
import { headers } from "next/headers"
import { notFound } from "next/navigation"
import { requireActor, can } from "@/lib/auth/session"
import { AppError } from "@/lib/errors"
import { articleFiles, articleVersions, getArticle, linkedTickets, myVote } from "@/lib/kb/queries"
import { articleActions, recordView } from "@/lib/kb/service"
import { renderMarkdown } from "@/lib/kb/markdown"
import { bytes, formatDateTime } from "@/lib/format"
import { ActionForm, SubmitButton } from "@/components/client"
import { KeyValues, PageHeader, RefPill, SectionCard, StatusBadge, When } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { articleStatusAction, linkTicketAction, unlinkTicketAction, voteAction } from "../actions"
import { KbStatusBadge, VisibilityBadge } from "../parts"
import { X } from "lucide-react"

async function load(key: string) {
  const actor = await requireActor()
  try {
    return { actor, article: await getArticle(actor, decodeURIComponent(key)) }
  } catch (e) {
    if (e instanceof AppError && e.status === 404) notFound()
    throw e
  }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  try {
    const { article } = await load((await params).id)
    return { title: `${article.number} ${article.title}` }
  } catch {
    return { title: "Knowledge article" }
  }
}

export default async function ArticlePage({ params }: { params: Promise<{ id: string }> }) {
  const { actor, article: a } = await load((await params).id)
  // count real page views, not re-renders after an action on this page
  if (!(await headers()).get("next-action")) await recordView(actor, a.id)

  const writer = can(actor, "kb.write")
  const staff = can(actor, "ticket.view_all")
  const worker = can(actor, "ticket.work")
  const [files, versions, tickets, vote] = await Promise.all([articleFiles(actor, a.id), articleVersions(actor, a.id), linkedTickets(actor, a.id), myVote(actor, a.id)])
  const actions = articleActions(actor, a.status)
  const tz = actor.tenant.timezone
  const votes = a.helpful_yes + a.helpful_no
  const attachments = files.filter((f) => !f.content_type.startsWith("image/") || !a.body.includes(f.id))

  return (
    <>
      <PageHeader
        back={{ href: "/kb", label: "Knowledge base" }}
        title={a.title}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs">{a.number}</span>
            <KbStatusBadge status={a.status} />
            {(staff || writer) && <VisibilityBadge visibility={a.visibility} />}
            {a.category_name && <Link href={`/kb?category=${a.category_id}`}>{a.category_name}</Link>}
            <span className="text-xs">
              Updated <When value={a.updated_at} timeZone={tz} />
              {a.author_name ? ` · by ${a.author_name}` : ""}
            </span>
          </span>
        }
        actions={
          writer && (
            <Button asChild variant="outline"><Link href={`/kb/${a.id}/edit`}>
              Edit
            </Link></Button>
          )
        }
      />

      {a.status !== "published" && (
        <p className="rounded-md bg-amber-50 dark:bg-amber-500/15 px-3 py-2 text-sm text-amber-800 dark:text-amber-300 ring-1 ring-amber-200 dark:ring-amber-500/30">
          {a.status === "retired" ? "This article is retired and hidden from readers." : "This article is not published yet; only writers can see it."}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0 space-y-6">
          <SectionCard>
            {a.summary && <p className="prose-plain mb-3 border-b border-border pb-3 text-foreground/80">{a.summary}</p>}
            {a.body.trim() ? (
              // safe: renderMarkdown escapes all HTML first and allow-lists link and image URLs (src/lib/kb/markdown.ts)
              <div className="md text-sm leading-relaxed" dangerouslySetInnerHTML={{ __html: renderMarkdown(a.body) }} />
            ) : (
              <p className="text-muted-foreground text-sm">This article has no content yet.</p>
            )}
          </SectionCard>

          {attachments.length > 0 && (
            <SectionCard title={`Attachments (${attachments.length})`}>
              <ul className="space-y-1 text-sm">
                {attachments.map((f) => (
                  <li key={f.id} className="flex items-center justify-between gap-2">
                    {f.storage_key ? <a href={`/api/files/${f.id}`} className="truncate">{f.file_name}</a> : <span className="truncate text-muted-foreground">{f.file_name} (not migrated)</span>}
                    <span className="shrink-0 text-xs text-muted-foreground">{bytes(f.size_bytes)}</span>
                  </li>
                ))}
              </ul>
            </SectionCard>
          )}

          {a.status === "published" && (
            <SectionCard>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-foreground">Was this helpful?</p>
                  <p className="text-xs text-muted-foreground">
                    {votes ? `${a.helpful_yes} of ${votes} ${votes === 1 ? "person" : "people"} found this helpful` : "Be the first to rate this article."}
                    {vote !== null && ` · You said ${vote ? "yes" : "no"}; you can change your answer.`}
                  </p>
                </div>
                <div className="flex gap-2">
                  <ActionForm action={voteAction.bind(null, a.id, true)}>
                    <SubmitButton size="sm" variant={vote === true ? "default" : "outline"}>Yes</SubmitButton>
                  </ActionForm>
                  <ActionForm action={voteAction.bind(null, a.id, false)}>
                    <SubmitButton size="sm" variant={vote === false ? "default" : "outline"}>No</SubmitButton>
                  </ActionForm>
                </div>
              </div>
            </SectionCard>
          )}
        </div>

        <aside className="space-y-6">
          {actions.length > 0 && (
            <SectionCard title="Workflow">
              <div className="space-y-2">
                {actions.map((t) => (
                  <ActionForm
                    key={t.action}
                    action={articleStatusAction.bind(null, a.id, t.action)}
                    confirm={t.action === "retire" ? "Retire this article? Readers will no longer see it." : t.action === "redraft" ? "Unpublish this article? Readers will no longer see it." : undefined}
                  >
                    <SubmitButton variant={t.tone === "primary" ? "default" : t.tone === "danger" ? "destructive" : "outline"} className="w-full">{t.label}</SubmitButton>
                  </ActionForm>
                ))}
              </div>
              {a.status === "review" && !can(actor, "kb.publish") && <p className="mt-1.5 text-xs text-muted-foreground">Waiting for a publisher to review it.</p>}
            </SectionCard>
          )}

          <SectionCard title="Details">
            <KeyValues
              items={[
                ["Number", <span key="n" className="font-mono text-xs">{a.number}</span>],
                ["Status", <KbStatusBadge key="s" status={a.status} />],
                ...(staff || writer ? ([["Visibility", <VisibilityBadge key="v" visibility={a.visibility} />]] as [string, ReactNode][]) : []),
                ["Category", a.category_name],
                [
                  "Tags",
                  a.tags.length ? (
                    <span key="t" className="flex flex-wrap gap-1">
                      {a.tags.map((t) => (
                        <Link key={t} href={`/kb?tag=${encodeURIComponent(t)}`} className="rounded bg-muted px-1.5 py-0.5 text-xs text-foreground/80 no-underline hover:no-underline">
                          {t}
                        </Link>
                      ))}
                    </span>
                  ) : null,
                ],
                ["Version", String(a.version)],
                ["Updated", formatDateTime(a.updated_at, tz)],
                ["Author", a.author_name],
                ...(a.editor_name && a.editor_name !== a.author_name ? ([["Last edited by", a.editor_name]] as [string, string][]) : []),
                ["Published", a.published_at ? formatDateTime(a.published_at, tz) : null],
                ["Views", String(a.views)],
              ]}
            />
          </SectionCard>

          {staff && (
            <SectionCard title={`Linked tickets (${tickets.length})`}>
              <ul className="space-y-1.5 text-sm">
                {tickets.map((t) => (
                  <li key={t.ticket_id} className="flex items-start justify-between gap-2">
                    <span className="min-w-0">
                      <RefPill href={`/tickets/${t.number}`}>
                        {t.number}
                      </RefPill>{" "}
                      <span className="text-foreground/80">{t.subject}</span>
                      <span className="ml-1 inline-block align-middle">
                        <StatusBadge status={t.status} />
                      </span>
                    </span>
                    {worker && (
                      <ActionForm action={unlinkTicketAction.bind(null, a.id, t.ticket_id)}>
                        <SubmitButton variant="ghost" size="icon-sm" className="size-7 text-muted-foreground hover:text-destructive" aria-label={`Unlink ${t.number}`}><X /></SubmitButton>
                      </ActionForm>
                    )}
                  </li>
                ))}
                {tickets.length === 0 && <li className="text-muted-foreground">None</li>}
              </ul>
              {worker && (
                <ActionForm action={linkTicketAction.bind(null, a.id)} resetOnSuccess className="mt-3 flex gap-2">
                  <Input name="ticket" placeholder="Ticket number, e.g. INC0001001" required maxLength={40} aria-label="Ticket number" />
                  <SubmitButton variant="outline">Link</SubmitButton>
                </ActionForm>
              )}
            </SectionCard>
          )}

          {writer && versions.length > 0 && (
            <SectionCard title="Version history">
              <ol className="space-y-1.5 text-sm">
                {versions.slice(0, 30).map((v) => (
                  <li key={v.version} className="flex items-baseline justify-between gap-2">
                    {v.version === a.version ? (
                      <span className="font-medium">v{v.version} (current)</span>
                    ) : (
                      <Link href={`/kb/${a.id}/versions/${v.version}`}>v{v.version}</Link>
                    )}
                    <span className="truncate text-xs text-muted-foreground">
                      {v.edited_by_name ?? "System"} · <When value={v.created_at} timeZone={tz} />
                    </span>
                  </li>
                ))}
              </ol>
              {versions.length > 30 && <p className="mt-1.5 text-xs text-muted-foreground">Showing the latest 30 of {versions.length} versions.</p>}
            </SectionCard>
          )}
        </aside>
      </div>
    </>
  )
}
