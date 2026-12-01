import Link from "next/link"
import { requirePermission, can } from "@/lib/auth/session"
import { filtersFromParams, listCis, listClasses, locationOptions } from "@/lib/cmdb/queries"
import { CI_STATUSES, CI_STATUS_LABELS } from "@/lib/cmdb/vocab"
import { todayIn } from "@/lib/cmdb/values"
import { DataCard, EmptyState, FormSelect, PageHeader, qs, RefPill, TableFooterBar, ToneBadge } from "@/components/common"
import { FilterBar, SearchField } from "@/components/common/filter-bar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { CiStatusBadge, WarrantyBadge } from "./ui"

export const metadata = { title: "CMDB" }

type SP = Record<string, string | undefined>

export default async function CmdbPage({ searchParams }: { searchParams: Promise<SP> }) {
  const actor = await requirePermission("cmdb.view")
  const sp = await searchParams
  const filters = filtersFromParams(sp)
  const [{ rows, total, page, pageSize }, classes, locations] = await Promise.all([
    listCis(actor, filters),
    listClasses(actor),
    locationOptions(actor.tenantId),
  ])
  const base: SP = { q: sp.q, class: sp.class, status: sp.status, owner: sp.owner, location: sp.location, warranty: sp.warranty, sort: sp.sort }
  const today = todayIn(actor.tenant.timezone)
  const filtered = Object.entries(base).some(([k, v]) => k !== "sort" && v)
  const editor = can(actor, "cmdb.edit")

  return (
    <>
      <PageHeader
        title="Configuration items"
        description={`${total} item${total === 1 ? "" : "s"}${filtered ? " match these filters" : ""}`}
        actions={
          <>
            <Button asChild variant="outline"><a href={`/api/export/cis${qs(base)}`}>Export CSV</a></Button>
            <Button asChild variant="outline"><Link href="/cmdb/classes">Classes</Link></Button>
            {editor && <Button asChild variant="outline"><Link href="/cmdb/import">Import</Link></Button>}
            {editor && <Button asChild><Link href="/cmdb/new">New item</Link></Button>}
          </>
        }
      />

      <DataCard
        title="Configuration items"
        toolbar={
          <FilterBar>
            <SearchField defaultValue={sp.q} placeholder="Code, name, serial…" />
            <FormSelect size="sm" className="w-40" name="class" defaultValue={sp.class ?? ""} aria-label="Class">
              <option value="">All classes</option>
              {classes.map((c) => (
                <option key={c.id} value={c.key}>{c.name}{c.is_active ? "" : " (inactive)"}</option>
              ))}
            </FormSelect>
            <FormSelect size="sm" className="w-40" name="status" defaultValue={sp.status ?? ""} aria-label="Status">
              <option value="">Any status</option>
              <option value="active">Active (not retired)</option>
              {CI_STATUSES.map((s) => (
                <option key={s} value={s}>{CI_STATUS_LABELS[s]}</option>
              ))}
            </FormSelect>
            <FormSelect size="sm" className="w-40" name="owner" defaultValue={sp.owner ?? ""} aria-label="Owner">
              <option value="">Any owner</option>
              <option value="me">Mine</option>
              <option value="none">No owner</option>
            </FormSelect>
            <Input className="h-9 w-36" name="location" defaultValue={sp.location} placeholder="Location" list="cmdb-locations" aria-label="Location" />
            <datalist id="cmdb-locations">
              {locations.map((l) => (
                <option key={l} value={l} />
              ))}
            </datalist>
            <div className="contents">
              <FormSelect size="sm" className="w-40" name="warranty" defaultValue={sp.warranty ?? ""} aria-label="Warranty">
                <option value="">Any warranty</option>
                <option value="expiring">Ends within 30 days</option>
                <option value="expired">Expired</option>
              </FormSelect>
              
            </div>
            <input type="hidden" name="sort" value={sp.sort ?? ""} />
          </FilterBar>
        }
        footer={<TableFooterBar entityName="items" page={page} pageSize={pageSize} total={total} href={(p) => `/cmdb${qs(base, { page: p })}`} />}
      >
        {rows.length === 0 ? (
          <EmptyState
          title={filtered ? "Nothing matches" : "No configuration items yet"}
          action={
            !filtered && editor ? (
              <div className="flex justify-center gap-2">
                <Button asChild><Link href="/cmdb/new">Add an item</Link></Button>
                <Button asChild variant="outline"><Link href="/cmdb/import">Import a CSV</Link></Button>
              </div>
            ) : undefined
          }
        >
          {filtered ? "No configuration items match these filters." : "Add items one by one, import a spreadsheet, or let endpoint agents register devices."}
        </EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead><Link href={`/cmdb${qs(base, { sort: undefined })}`}>Code</Link></TableHead>
                <TableHead><Link href={`/cmdb${qs(base, { sort: "name" })}`}>Name</Link></TableHead>
                <TableHead>Class</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>Location</TableHead>
                <TableHead><Link href={`/cmdb${qs(base, { sort: "warranty" })}`}>Warranty</Link></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="whitespace-nowrap">
                    <RefPill href={`/cmdb/${c.id}`}>{c.ci_code}</RefPill>
                    {c.source === "agent" && <div className="mt-0.5"><ToneBadge tone="purple">agent</ToneBadge></div>}
                  </TableCell>
                  <TableCell className="max-w-md">
                    <Link href={`/cmdb/${c.id}`} className="text-foreground">{c.name}</Link>
                    {c.serial_no && <div className="text-xs text-muted-foreground">S/N {c.serial_no}</div>}
                  </TableCell>
                  <TableCell className="text-foreground/80">{c.class_name}</TableCell>
                  <TableCell><CiStatusBadge status={c.status} /></TableCell>
                  <TableCell className="text-foreground/80">{c.owner_name || c.owner_email || <span className="text-muted-foreground">—</span>}</TableCell>
                  <TableCell className="text-foreground/80">
                    {c.location ?? <span className="text-muted-foreground">—</span>}
                    {c.room && <div className="text-xs text-muted-foreground">Room {c.room}</div>}
                  </TableCell>
                  <TableCell><WarrantyBadge expiry={c.warranty_expiry} today={today} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DataCard>
    </>
  )
}
