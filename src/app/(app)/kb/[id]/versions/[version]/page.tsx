import Link from "next/link"
import { notFound } from "next/navigation"
import { requirePermission } from "@/lib/auth/session"
import { AppError } from "@/lib/errors"
import { getArticleVersion } from "@/lib/kb/queries"
import { renderMarkdown } from "@/lib/kb/markdown"
import { formatDateTime } from "@/lib/format"
import { Disclosure, PageHeader, SectionCard } from "@/components/common"

export const metadata = { title: "Article version" }

export default async function ArticleVersionPage({ params }: { params: Promise<{ id: string; version: string }> }) {
  const actor = await requirePermission("kb.write")
  const { id, version } = await params
  let v
  try {
    v = await getArticleVersion(actor, id, Number(version))
  } catch (e) {
    if (e instanceof AppError && e.status === 404) notFound()
    throw e
  }
  const tz = actor.tenant.timezone
  return (
    <>
      <PageHeader
        back={{ href: `/kb/${id}`, label: `${v.number} (current version ${v.current_version})` }}
        title={v.title}
        description={`Version ${v.version} · saved ${formatDateTime(v.created_at, tz)} by ${v.edited_by_name ?? "System"}`}
      />
      {v.version !== v.current_version && (
        <p className="rounded-md bg-amber-50 dark:bg-amber-500/15 px-3 py-2 text-sm text-amber-800 dark:text-amber-300 ring-1 ring-amber-200 dark:ring-amber-500/30">
          You are looking at an older version.{" "}
          <Link href={`/kb/${id}`}>Open the current version</Link>.
        </p>
      )}
      <SectionCard>
        {v.summary && <p className="prose-plain mb-3 border-b border-border pb-3 text-foreground/80">{v.summary}</p>}
        {/* safe: renderMarkdown escapes all HTML first and allow-lists URLs */}
        <div className="md text-sm leading-relaxed" dangerouslySetInnerHTML={{ __html: renderMarkdown(v.body) }} />
      </SectionCard>
      <SectionCard>
        <Disclosure title={<span className="font-medium">Markdown source</span>} contentClassName="pt-4">
          <pre className="overflow-x-auto rounded-lg bg-muted p-4 font-mono text-xs whitespace-pre-wrap">{v.body}</pre>
        </Disclosure>
      </SectionCard>
    </>
  )
}
