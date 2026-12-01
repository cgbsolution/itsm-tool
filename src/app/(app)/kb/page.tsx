import Link from "next/link"
import { requireActor, can } from "@/lib/auth/session"
import { kbCategories, listArticles } from "@/lib/kb/queries"
import { KB_STATUSES, KB_STATUS_LABELS } from "@/lib/kb/service"
import { markdownExcerpt } from "@/lib/kb/markdown"
import { DataCard, EmptyState, FormSelect, PageHeader, qs, RefPill, TableFooterBar, ToneBadge, When } from "@/components/common"
import { Button } from "@/components/ui/button"
import { KbStatusBadge, VisibilityBadge } from "./parts"
import { FilterBar, SearchField } from "@/components/common/filter-bar"
import { BookOpen } from "lucide-react"

export const metadata = { title: "Knowledge base" }

type SP = Record<string, string | undefined>

export default async function KbPage({ searchParams }: { searchParams: Promise<SP> }) {
  const actor = await requireActor()
  const sp = await searchParams
  const writer = can(actor, "kb.write")
  const staff = can(actor, "ticket.view_all")
  const [{ rows, total, page, pageSize }, categories] = await Promise.all([
    listArticles(actor, { q: sp.q, category: sp.category, status: sp.status, tag: sp.tag, page: Number(sp.page) || 1 }),
    kbCategories(actor),
  ])
  const base: SP = { q: sp.q, category: sp.category, status: sp.status, tag: sp.tag }
  const filtered = !!(sp.q || sp.category || sp.status || sp.tag)
  const tz = actor.tenant.timezone

  return (
    <>
      <PageHeader
        title="Knowledge base"
        description={writer ? "Articles in every status" : staff ? "How-to guides and known fixes, including internal notes for the IT team" : "How-to guides and answers to common questions"}
        actions={
          <>
            {can(actor, "kb.publish") && (
              <Button asChild variant="outline"><Link href="/kb/categories">
                Categories
              </Link></Button>
            )}
            {writer && (
              <Button asChild><Link href="/kb/new">
                New article
              </Link></Button>
            )}
          </>
        }
      />

            {sp.tag && (
        <p className="text-sm text-foreground/80">
          Tagged <ToneBadge>{sp.tag}</ToneBadge>{" "}
          <Link href={`/kb${qs(base, { tag: undefined })}`} className="text-xs">
            remove
          </Link>
        </p>
      )}

      {!filtered && categories.some((c) => c.articles > 0) && (
        <div className="flex flex-wrap gap-2">
          {categories
            .filter((c) => c.articles > 0)
            .map((c) => (
              <Link key={c.id} href={`/kb?category=${c.id}`} data-slot="chip" className="rounded-full border bg-card px-3 py-1 text-sm text-foreground/80 shadow-xs transition-colors hover:border-brand-200 hover:text-link">
                {c.name} <span className="text-xs text-muted-foreground">{c.articles}</span>
              </Link>
            ))}
        </div>
      )}

      <DataCard
        title="Articles"
        toolbar={
          <FilterBar>
            <SearchField defaultValue={sp.q} placeholder="Search articles…" />
            <FormSelect size="sm" className="w-44" name="category" defaultValue={sp.category ?? ""} aria-label="Category">
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </FormSelect>
            {writer && (
              <FormSelect size="sm" className="w-36" name="status" defaultValue={sp.status ?? ""} aria-label="Status">
                <option value="">Any status</option>
                {KB_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {KB_STATUS_LABELS[s]}
                  </option>
                ))}
              </FormSelect>
            )}
            {sp.tag && <input type="hidden" name="tag" value={sp.tag} />}
          </FilterBar>
        }
        footer={<TableFooterBar entityName="articles" page={page} pageSize={pageSize} total={total} href={(p) => `/kb${qs(base, { page: p })}`} />}
      >
      {rows.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={filtered ? "No articles match" : "No articles yet"}
          action={
            writer && !filtered ? (
              <Button asChild><Link href="/kb/new">
                Write the first article
              </Link></Button>
            ) : undefined
          }
        >
          {filtered ? "Try other words, or fewer filters." : writer ? "Articles you write start as drafts; a publisher makes them visible." : "Check back later, or raise a ticket."}
        </EmptyState>
      ) : (
        <ul className="divide-y">
          {rows.map((a) => {
            const votes = a.helpful_yes + a.helpful_no
            return (
              <li key={a.id} className="px-5 py-4 transition-colors hover:bg-muted/40">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/kb/${a.id}`} prefetch={false} className="font-semibold text-foreground">
                    {a.title}
                  </Link>
                  <RefPill>{a.number}</RefPill>
                  {a.status !== "published" && <KbStatusBadge status={a.status} />}
                  {(staff || writer) && a.visibility === "internal" && <VisibilityBadge visibility={a.visibility} />}
                </div>
                <p className="mt-1 line-clamp-2 text-sm text-foreground/80">{a.summary || markdownExcerpt(a.body, 220) || <span className="text-muted-foreground">No content yet.</span>}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  {a.category_name && <span>{a.category_name}</span>}
                  <span>
                    Updated <When value={a.updated_at} timeZone={tz} />
                  </span>
                  <span>{a.views} views</span>
                  {votes > 0 && <span>{Math.round((a.helpful_yes / votes) * 100)}% found it helpful</span>}
                  {a.tags.slice(0, 6).map((t) => (
                    <Link key={t} href={`/kb${qs(base, { tag: t, page: undefined })}`} className="rounded bg-muted px-1.5 py-0.5 text-foreground/80 no-underline hover:no-underline">
                      {t}
                    </Link>
                  ))}
                </div>
              </li>
            )
          })}
        </ul>
      )}
      </DataCard>
    </>
  )
}
