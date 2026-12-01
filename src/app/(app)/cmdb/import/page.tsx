import Link from "next/link"
import { requirePermission } from "@/lib/auth/session"
import { AppError } from "@/lib/errors"
import { previewImport } from "@/lib/cmdb/import"
import { IMPORT_MAX_ROWS } from "@/lib/cmdb/mapping"
import { CI_STATUS_LABELS, FIELD_LABELS } from "@/lib/cmdb/vocab"
import { formatDateTime, bytes } from "@/lib/format"
import { ActionForm, SubmitButton } from "@/components/client"
import { PageHeader, SectionCard, StatCard, ToneBadge } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { commitImportAction, uploadImportAction } from "../actions"
import { AlertTriangle, Equal, Pencil, PlusCircle, Rows3, SkipForward } from "lucide-react"

export const metadata = { title: "Import configuration items" }

const PREVIEW_ROWS = 20
const MAX_LISTED = 200

function UploadCard() {
  return (
    <SectionCard title="Upload a CSV file">
      <ActionForm action={uploadImportAction} className="space-y-5">
        <Input type="file" name="file" accept=".csv,text/csv,text/plain" required />
        <p className="mt-1.5 text-xs text-muted-foreground">
          Up to 5 MB and {IMPORT_MAX_ROWS.toLocaleString("en")} rows, comma- or semicolon-separated, UTF-8 (Excel “CSV UTF-8” works). Nothing is
          changed until you check the preview and confirm.
        </p>
        <SubmitButton pendingText="Reading…">Upload and preview</SubmitButton>
      </ActionForm>
    </SectionCard>
  )
}

function ColumnsHelp() {
  const rows: [string, string][] = [
    ["ci_code", "Required. Aliases: asset_code, code. Existing codes are updated, new ones created (case-insensitive)."],
    ["name", "Aliases: asset_name, ci_name. New items without a name use the code."],
    ["class", "Aliases: asset_type, type. A class key or name, or free text such as “Laptop”, “Dell desktop”, “Switch”."],
    ["status", "in_use, in_stock (also “spare”), planned, maintenance, retired, disposed."],
    ["condition", "new, good, fair, poor, damaged."],
    ["owner_email", "Alias: assigned_to_email. Must be an active user; otherwise the owner is left unchanged."],
    ["serial_no, model, manufacturer", "Aliases: serial, vendor."],
    ["location, room, department", ""],
    ["purchase_date, warranty_years, warranty_expiry", "Dates as YYYY-MM-DD or DD/MM/YYYY. Expiry is worked out from purchase date + years when missing."],
    ["environment, criticality, cost, notes", "Optional."],
    ["anything else", "Stored as an attribute, e.g. cpu, ram, storage, os_name, mac_address."],
  ]
  return (
    <SectionCard title="Columns">
      <dl className="space-y-1.5 text-sm">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt className="font-mono text-xs text-foreground/80">{k}</dt>
            {v && <dd className="text-xs text-muted-foreground">{v}</dd>}
          </div>
        ))}
      </dl>
      <p className="mt-1.5 text-xs text-muted-foreground">Empty cells leave existing values unchanged. The export from the CMDB list can be edited and imported back.</p>
    </SectionCard>
  )
}

export default async function ImportPage({ searchParams }: { searchParams: Promise<{ file?: string }> }) {
  const actor = await requirePermission("cmdb.edit")
  const sp = await searchParams
  const tz = actor.tenant.timezone

  if (!sp.file) {
    return (
      <>
        <PageHeader title="Import configuration items" back={{ href: "/cmdb", label: "CMDB" }} />
        <div className="grid gap-6 lg:grid-cols-[1fr_24rem]">
          <UploadCard />
          <ColumnsHelp />
        </div>
      </>
    )
  }

  let result: Awaited<ReturnType<typeof previewImport>> | null = null
  let error: string | null = null
  try {
    result = await previewImport(actor, sp.file)
  } catch (e) {
    if (!(e instanceof AppError)) throw e
    error = e.message
  }

  if (!result) {
    return (
      <>
        <PageHeader title="Import configuration items" back={{ href: "/cmdb", label: "CMDB" }} />
        <p className="rounded-md bg-red-50 dark:bg-red-500/15 px-3 py-2 text-sm text-red-700 dark:text-red-300 ring-1 ring-red-200 dark:ring-red-500/30">{error}</p>
        <UploadCard />
      </>
    )
  }

  const { file, committed, plan } = result
  if (committed) {
    const s = committed.summary
    return (
      <>
        <PageHeader
          title="Import finished"
          description={`${file.file_name} · imported ${formatDateTime(committed.at, tz)}`}
          back={{ href: "/cmdb", label: "CMDB" }}
          actions={
            <>
              <Button asChild variant="outline"><Link href="/cmdb/import">Import another file</Link></Button>
              <Button asChild><Link href="/cmdb?sort=updated">View items</Link></Button>
            </>
          }
        />
        <div className="grid gap-3 sm:grid-cols-5">
          <StatCard icon={Rows3} label="Rows" value={s.rows} />
          <StatCard icon={PlusCircle} label="Created" value={s.created} tone="green" />
          <StatCard icon={Pencil} label="Updated" value={s.updated} />
          <StatCard icon={Equal} label="Unchanged" value={s.unchanged} />
          <StatCard icon={SkipForward} label="Skipped" value={s.skipped} tone={s.skipped ? "red" : undefined} />
        </div>
        {s.errors.length > 0 && (
          <SectionCard title={`Errors (${s.errors.length}${s.skipped > s.errors.length ? "+" : ""})`}>
            <IssueList items={s.errors.slice(0, MAX_LISTED)} tone="red" />
          </SectionCard>
        )}
        {s.warnings.length > 0 && (
          <SectionCard title={`Warnings (${s.warnings.length})`}>
            <IssueList items={s.warnings.slice(0, MAX_LISTED)} tone="amber" />
          </SectionCard>
        )}
      </>
    )
  }

  const p = plan!
  const errorRows = p.rows.filter((r) => r.errors.length > 0)
  const warningRows = p.rows.filter((r) => r.warnings.length > 0)
  const writable = p.counts.create + p.counts.update
  return (
    <>
      <PageHeader
        title="Check the import"
        description={`${file.file_name} · ${bytes(file.size_bytes)} · ${p.delimiter === ";" ? "semicolon" : p.delimiter === "\t" ? "tab" : "comma"}-separated`}
        back={{ href: "/cmdb", label: "CMDB" }}
        actions={<Button asChild variant="outline"><Link href="/cmdb/import">Upload a different file</Link></Button>}
      />

      <div className="grid gap-5 sm:grid-cols-4">
        <StatCard icon={Rows3} label="Rows" value={p.counts.rows} />
        <StatCard icon={PlusCircle} label="New items" value={p.counts.create} tone="green" />
        <StatCard icon={Pencil} label="Updates" value={p.counts.update} />
        <StatCard icon={AlertTriangle} label="With errors" value={p.counts.error} tone={p.counts.error ? "red" : undefined} hint={p.counts.error ? "skipped on import" : undefined} />
      </div>

      <SectionCard title="Import">
        {writable === 0 ? (
          <p className="text-sm text-red-700 dark:text-red-300">No row can be imported. Fix the errors below and upload the file again.</p>
        ) : (
          <ActionForm
            action={commitImportAction.bind(null, file.id)}
            confirm={`Import ${writable} row${writable === 1 ? "" : "s"} now (${p.counts.create} new, ${p.counts.update} updates)?`}
            className="flex flex-wrap items-center gap-3"
          >
            <SubmitButton pendingText="Importing…">
              Import {writable} row{writable === 1 ? "" : "s"}
            </SubmitButton>
            <span className="text-sm text-foreground/80">
              Runs in one transaction{p.counts.error ? `; the ${p.counts.error} row${p.counts.error === 1 ? "" : "s"} with errors are skipped` : ""}.
            </span>
          </ActionForm>
        )}
      </SectionCard>

      <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
        <SectionCard title="Columns">
          <ul className="space-y-1.5 text-sm">
            {p.columns.map((c) => (
              <li key={c.index} className="flex items-start justify-between gap-2">
                <span className="truncate font-mono text-xs" title={c.header}>{c.header || `(column ${c.index + 1})`}</span>
                {c.target.kind === "field" ? (
                  <ToneBadge tone="blue">{FIELD_LABELS[c.target.field] ?? c.target.field}</ToneBadge>
                ) : c.target.kind === "attribute" ? (
                  <ToneBadge tone="purple">attribute {c.target.key}</ToneBadge>
                ) : (
                  <ToneBadge title={c.target.reason}>ignored</ToneBadge>
                )}
              </li>
            ))}
          </ul>
        </SectionCard>

        <SectionCard title={`First ${Math.min(PREVIEW_ROWS, p.rows.length)} rows`} bodyClassName="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Line</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Code</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Class</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Owner</TableHead>
                  <TableHead>Serial</TableHead>
                  <TableHead>Attributes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {p.rows.slice(0, PREVIEW_ROWS).map((r) => (
                  <TableRow key={r.line} className={r.errors.length ? "bg-red-50/50 dark:bg-red-500/15" : undefined}>
                    <TableCell className="text-xs text-muted-foreground">{r.line}</TableCell>
                    <TableCell>
                      {r.action === "create" ? <ToneBadge tone="green">new</ToneBadge> : r.action === "update" ? <ToneBadge tone="blue">update</ToneBadge> : <ToneBadge tone="red">error</ToneBadge>}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{r.code || "—"}</TableCell>
                    <TableCell className="max-w-48 truncate">{r.values?.name ?? (r.action === "update" ? <span className="text-muted-foreground">unchanged</span> : r.code)}</TableCell>
                    <TableCell className="text-foreground/80">{r.className ?? "—"}</TableCell>
                    <TableCell className="text-foreground/80">{r.values?.status ? CI_STATUS_LABELS[r.values.status] : "—"}</TableCell>
                    <TableCell className="text-xs text-foreground/80">{r.values?.owner_email ?? "—"}</TableCell>
                    <TableCell className="font-mono text-xs">{r.values?.serial_no ?? "—"}</TableCell>
                    <TableCell className="max-w-64 text-xs text-muted-foreground">
                      {Object.entries(r.rawAttributes)
                        .slice(0, 6)
                        .map(([k, v]) => `${k}: ${v.length > 30 ? v.slice(0, 30) + "…" : v}`)
                        .join(" · ") || "—"}
                      {r.errors.length > 0 && <div className="mt-1 text-red-700 dark:text-red-300">{r.errors.join("; ")}</div>}
                      {r.warnings.length > 0 && <div className="mt-1 text-amber-700 dark:text-amber-300">{r.warnings.join("; ")}</div>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </SectionCard>
      </div>

      {errorRows.length > 0 && (
        <SectionCard title={`Rows with errors (${errorRows.length})`}>
          <IssueList items={errorRows.slice(0, MAX_LISTED).map((r) => ({ line: r.line, message: r.errors.join("; ") }))} tone="red" />
          {errorRows.length > MAX_LISTED && <p className="mt-1.5 text-xs text-muted-foreground">…and {errorRows.length - MAX_LISTED} more.</p>}
        </SectionCard>
      )}
      {warningRows.length > 0 && (
        <SectionCard title={`Warnings (${warningRows.length})`}>
          <IssueList items={warningRows.slice(0, MAX_LISTED).map((r) => ({ line: r.line, message: r.warnings.join("; ") }))} tone="amber" />
          {warningRows.length > MAX_LISTED && <p className="mt-1.5 text-xs text-muted-foreground">…and {warningRows.length - MAX_LISTED} more.</p>}
        </SectionCard>
      )}
    </>
  )
}

function IssueList({ items, tone }: { items: { line: number; message: string }[]; tone: "red" | "amber" }) {
  return (
    <ul className="space-y-1 text-sm">
      {items.map((i, n) => (
        <li key={n} className="flex gap-3">
          <span className="w-16 shrink-0 text-xs text-muted-foreground">Line {i.line}</span>
          <span className={tone === "red" ? "text-red-700 dark:text-red-300" : "text-amber-800 dark:text-amber-300"}>{i.message}</span>
        </li>
      ))}
    </ul>
  )
}
