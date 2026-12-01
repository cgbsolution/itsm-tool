import Link from "next/link"
import { requirePermission } from "@/lib/auth/session"
import { ciFormOptions, getClass, listClasses } from "@/lib/cmdb/queries"
import { CLASS_CATEGORIES } from "@/lib/cmdb/vocab"
import { ActionForm, SubmitButton } from "@/components/client"
import { EmptyState, GroupHeading, LinkCard, PageHeader } from "@/components/common"
import { Button } from "@/components/ui/button"
import { createCiAction } from "../actions"
import { CiFields } from "../ui"
import { Boxes } from "lucide-react"

export const metadata = { title: "New configuration item" }

const cap = (s: string) => s.replace(/^\w/, (c) => c.toUpperCase())

export default async function NewCiPage({ searchParams }: { searchParams: Promise<{ class?: string }> }) {
  const actor = await requirePermission("cmdb.edit")
  const sp = await searchParams
  const cls = sp.class ? await getClass(actor, sp.class) : null

  if (!cls || !cls.is_active) {
    const classes = await listClasses(actor, { activeOnly: true })
    return (
      <>
        <PageHeader title="New configuration item" description="First choose what kind of item it is" back={{ href: "/cmdb", label: "Assets" }} />
        {sp.class && <p className="rounded-md bg-amber-50 dark:bg-amber-500/15 px-3 py-2 text-sm text-amber-800 dark:text-amber-300 ring-1 ring-amber-200 dark:ring-amber-500/30">That class does not exist or is no longer in use.</p>}
        {classes.length === 0 ? (
          <EmptyState framed title="No classes" action={<Button asChild variant="outline"><Link href="/cmdb/classes">Manage classes</Link></Button>}>
            An administrator needs to set up CI classes first.
          </EmptyState>
        ) : (
          <div className="space-y-5">
            {CLASS_CATEGORIES.filter((cat) => classes.some((c) => c.category === cat)).map((cat) => (
              <section key={cat}>
                <GroupHeading>{cap(cat)}</GroupHeading>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {classes
                    .filter((c) => c.category === cat)
                    .map((c) => (
                      <LinkCard
                        key={c.id}
                        href={`/cmdb/new?class=${c.key}`}
                        icon={Boxes}
                        title={c.name}
                        description={`${c.attributes.length} attribute${c.attributes.length === 1 ? "" : "s"} · ${c.ci_count} item${c.ci_count === 1 ? "" : "s"}`}
                      />
                    ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </>
    )
  }

  const options = await ciFormOptions(actor.tenantId)
  return (
    <>
      <PageHeader
        title={`New ${cls.name.toLowerCase()}`}
        description={<Link href="/cmdb/new">Choose another class</Link>}
        back={{ href: "/cmdb", label: "Assets" }}
      />
      <ActionForm action={createCiAction} className="max-w-5xl space-y-6">
        <input type="hidden" name="classId" value={cls.id} />
        <CiFields schema={cls.attributes} {...options} />
        <SubmitButton pendingText="Creating…">Create item</SubmitButton>
      </ActionForm>
    </>
  )
}
