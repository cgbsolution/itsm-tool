import Link from "next/link"
import { requirePermission, can } from "@/lib/auth/session"
import { listClasses } from "@/lib/cmdb/queries"
import { DataCard, EmptyState, PageHeader, ToneBadge } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

export const metadata = { title: "CI classes" }

const cap = (s: string) => s.replace(/^\w/, (c) => c.toUpperCase())

export default async function ClassesPage() {
  const actor = await requirePermission("cmdb.view")
  const classes = await listClasses(actor)
  const admin = can(actor, "admin.itsm")
  return (
    <>
      <PageHeader
        title="CI classes"
        description="Kinds of configuration items and the attributes each one records"
        back={{ href: "/cmdb", label: "CMDB" }}
        actions={admin && <Button asChild><Link href="/cmdb/classes/new">New class</Link></Button>}
      />
      {classes.length === 0 ? (
        <EmptyState framed title="No classes yet" />
      ) : (
        <DataCard>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Key</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Attributes</TableHead>
                <TableHead className="text-right">Items</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {classes.map((c) => (
                <TableRow key={c.id} id={`c-${c.id}`}>
                  <TableCell className="font-medium">
                    {c.name} {!c.is_active && <ToneBadge>inactive</ToneBadge>}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-foreground/80">{c.key}</TableCell>
                  <TableCell className="text-foreground/80">{cap(c.category)}</TableCell>
                  <TableCell className="max-w-md text-xs text-muted-foreground">
                    {c.attributes.length ? c.attributes.map((a) => a.label + (a.required ? " *" : "")).join(", ") : "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    {c.ci_count > 0 ? <Link href={`/cmdb?class=${c.key}`}>{c.ci_count}</Link> : <span className="text-muted-foreground">0</span>}
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    {admin && <Button asChild variant="outline" size="sm"><Link href={`/cmdb/classes/${c.id}`}>Edit</Link></Button>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataCard>
      )}
    </>
  )
}
