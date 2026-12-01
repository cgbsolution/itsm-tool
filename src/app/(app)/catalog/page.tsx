import Link from "next/link"
import { requireActor, can } from "@/lib/auth/session"
import { browseCatalog } from "@/lib/catalog/queries"
import { EmptyState, LinkCard, PageHeader, ToneBadge } from "@/components/common"
import { Button } from "@/components/ui/button"
import { ShoppingBag } from "lucide-react"

export const metadata = { title: "Service catalog" }

export default async function CatalogPage() {
  const actor = await requireActor()
  const sections = await browseCatalog(actor)
  const manager = can(actor, "catalog.manage")
  return (
    <>
      <PageHeader
        title="Service catalog"
        description="Request hardware, software and access. Each request becomes a ticket you can follow under My tickets."
        actions={
          manager && (
            <Button asChild variant="outline"><Link href="/catalog/manage">
              Manage catalog
            </Link></Button>
          )
        }
      />
      {sections.length === 0 ? (
        <EmptyState framed
          title="The catalog is empty"
          action={
            manager ? (
              <Button asChild><Link href="/catalog/manage">
                Set up the catalog
              </Link></Button>
            ) : undefined
          }
        >
          {manager ? "Add items, or create a starter set (laptop, software, VPN, shared mailbox) on the manage page." : "Nothing can be requested here yet. You can still raise a request from Tickets."}
        </EmptyState>
      ) : (
        <div className="space-y-6">
          {sections.map((s) => (
            <section key={s.id} aria-labelledby={`cat-${s.id}`}>
              <h2 id={`cat-${s.id}`} className="text-base font-semibold">{s.name}</h2>
              {s.description && <p className="mt-0.5 text-sm text-muted-foreground">{s.description}</p>}
              <div className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {s.items.map((i) => (
                  <LinkCard key={i.id} href={`/catalog/${i.id}`} icon={ShoppingBag} title={i.name} description={i.short_description}>
                    {(i.requires_approval || i.visibility === "staff") && (
                      <span className="mt-2 flex flex-wrap gap-1">
                        {i.requires_approval && <ToneBadge tone="amber">Needs approval</ToneBadge>}
                        {i.visibility === "staff" && <ToneBadge tone="purple">IT staff only</ToneBadge>}
                      </span>
                    )}
                  </LinkCard>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  )
}
