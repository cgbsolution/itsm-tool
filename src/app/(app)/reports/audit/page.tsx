import Link from "next/link"
import { requirePermission } from "@/lib/auth/session"
import { auditFacets, listAudit, type AuditFilters } from "@/lib/reports/audit"
import { ActionForm, SubmitButton } from "@/components/client"
import { DataCard, Disclosure, EmptyState, FormSelect, PageHeader, qs, TableFooterBar } from "@/components/common"
import { FilterBar, SearchField } from "@/components/common/filter-bar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatDateTime } from "@/lib/format"
import { verifyAuditAction } from "./actions"

export const metadata = { title: "Audit log" }

type SP = Record<string, string | undefined>

export default async function AuditPage({ searchParams }: { searchParams: Promise<SP> }) {
  const actor = await requirePermission("audit.view")
  const sp = await searchParams
  const tz = actor.tenant.timezone
  const filters: AuditFilters = {
    action: sp.action,
    actor: sp.actor,
    entityType: sp.entityType,
    entityId: sp.entityId,
    from: sp.from,
    to: sp.to,
    tenant: actor.isSuperadmin ? sp.tenant : undefined,
    page: Number(sp.page) || 1,
  }
  const [{ rows, total, page, pageSize }, facets] = await Promise.all([listAudit(actor, filters), auditFacets(actor)])
  const tenants = facets.tenants
  const base: SP = { ...sp, page: undefined }
  const exportParams: SP = { ...base, tenant: actor.isSuperadmin ? sp.tenant : undefined }

  return (
    <>
      <PageHeader
        title="Audit log"
        description={actor.isSuperadmin ? "All tenants and system events (you are a super administrator)" : `Security-relevant events in ${actor.tenant.name}`}
        actions={
          <>
            <Button asChild variant="outline"><a href={`/api/export/audit${qs(exportParams)}`}>
              Export CSV
            </a></Button>
            <ActionForm action={verifyAuditAction}>
              <SubmitButton pendingText="Verifying…">
                Verify integrity
              </SubmitButton>
            </ActionForm>
          </>
        }
      />
      <p className="-mt-3 text-xs text-muted-foreground">
        The log is append-only and hash-chained: each entry includes the hash of the one before, so a changed or deleted entry breaks the chain. Verification checks the whole
        installation&apos;s chain.
      </p>

      <DataCard
        title="Entries"
        toolbar={
          <FilterBar>
            <Input name="action" defaultValue={sp.action} placeholder="Action starts with… (e.g. admin.)" className="h-9 w-36" list="audit-actions" />
            <datalist id="audit-actions">
              {facets.actionPrefixes.map((a) => (
                <option key={a} value={`${a}.`} />
              ))}
            </datalist>
            <Input className="h-9 w-36" name="actor" defaultValue={sp.actor} placeholder="Actor email" />
            <FormSelect size="sm" className="w-40" name="entityType" defaultValue={sp.entityType ?? ""}>
              <option value="">Any entity</option>
              {facets.entityTypes.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </FormSelect>
            <Input className="h-9 w-36" name="entityId" defaultValue={sp.entityId} placeholder="Entity id" />
            <Input className="h-9 w-38" name="from" type="date" defaultValue={sp.from} aria-label="From date" title="From" />
            <Input className="h-9 w-38" name="to" type="date" defaultValue={sp.to} aria-label="To date" title="To" />
            <div className="contents">
              {actor.isSuperadmin && (
                <FormSelect size="sm" className="w-40" name="tenant" defaultValue={sp.tenant ?? ""} aria-label="Tenant">
                  <option value="">All tenants</option>
                  <option value="system">System (no tenant)</option>
                  {tenants.map((t) => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </FormSelect>
              )}
              
            </div>
            {Object.values(base).some(Boolean) && (
              <Link href="/reports/audit" className="self-center text-xs lg:col-span-8">
                Clear filters
              </Link>
            )}
          </FilterBar>
        }
        footer={<TableFooterBar entityName="entries" page={page} pageSize={pageSize} total={total} href={(p) => `/reports/audit${qs(base, { page: p })}`} />}
      >
        {rows.length === 0 ? (
          <EmptyState title="No entries">No audit entries match these filters.</EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Time</TableHead>
                {actor.isSuperadmin && <TableHead>Tenant</TableHead>}
                <TableHead>Actor</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Entity</TableHead>
                <TableHead>Summary</TableHead>
                <TableHead>IP</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                    {formatDateTime(a.created_at, tz)}
                    <div className="font-mono text-[10px] text-muted-foreground">#{a.id}</div>
                  </TableCell>
                  {actor.isSuperadmin && <TableCell className="text-xs">{a.tenant_name ?? <span className="text-muted-foreground">system</span>}</TableCell>}
                  <TableCell className="max-w-[14rem] text-xs break-words">
                    {a.actor_label ? (
                      <Link href={`/reports/audit${qs({ actor: a.actor_label })}`} className="text-foreground/80">
                        {a.actor_label}
                      </Link>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell className="font-mono text-xs whitespace-nowrap">{a.action}</TableCell>
                  <TableCell className="text-xs">
                    {a.entity_type ? (
                      <Link href={`/reports/audit${qs({ entityType: a.entity_type, entityId: a.entity_id ?? undefined })}`} className="text-foreground/80">
                        {a.entity_type}
                        {a.entity_id && <div className="max-w-[12rem] truncate font-mono text-[10px] text-muted-foreground">{a.entity_id}</div>}
                      </Link>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell className="max-w-md text-sm">
                    <span className="prose-plain">{a.summary ?? ""}</span>
                    {a.data && (
                      <Disclosure title="Data" className="mt-1" triggerClassName="text-xs text-muted-foreground">
                        <pre className="mt-1 max-h-72 max-w-md overflow-auto rounded bg-muted/50 p-2 text-[11px] whitespace-pre-wrap break-all">{JSON.stringify(a.data, null, 2)}</pre>
                      </Disclosure>
                    )}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{a.ip ?? ""}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DataCard>
    </>
  )
}
