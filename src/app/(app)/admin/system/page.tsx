import { requirePermission } from "@/lib/auth/session"
import { deadJobs, systemInfo } from "@/lib/sysadmin/system"
import { ActionForm, SubmitButton } from "@/components/client"
import { DataCard, Disclosure, EmptyState, KeyValues, PageHeader, SectionCard, type Tone, ToneBadge, When } from "@/components/common"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { bytes, formatDateTime } from "@/lib/format"
import { retryJobAction } from "./actions"

export const metadata = { title: "System" }

const JOB_TONE: Record<string, Tone> = { queued: "blue", running: "purple", done: "green", dead: "red" }
const JOB_STATUSES = ["queued", "running", "done", "dead"] as const

export default async function SystemPage() {
  const actor = await requirePermission("admin.settings")
  const [info, dead] = await Promise.all([systemInfo(actor), deadJobs(actor)])
  const tz = actor.tenant.timezone
  const kinds = [...new Set(info.jobs.map((j) => j.kind))].sort()
  const jobCount = (kind: string, status: string) => info.jobs.find((j) => j.kind === kind && j.status === status)?.n ?? 0
  return (
    <>
      <PageHeader title="System" description="Versions, database migrations, background jobs and storage" back={{ href: "/admin", label: "Administration" }} />
      <div className="grid gap-6 lg:grid-cols-3">
        <SectionCard title="Versions">
          <KeyValues
            items={[
              ["Application", <code key="a">{info.appVersion}</code>],
              ["Node.js", <code key="n">{info.nodeVersion}</code>],
              ["Database", <span key="d" className="text-xs break-words">{info.dbVersion}</span>],
            ]}
          />
        </SectionCard>
        <SectionCard title="Database migrations">
          {info.pending.length > 0 ? (
            <p className="mb-2 rounded bg-amber-50 dark:bg-amber-500/15 px-2 py-1 text-sm text-amber-900 dark:text-amber-300 ring-1 ring-amber-200 dark:ring-amber-500/30">
              {info.pending.length} pending: {info.pending.join(", ")}. They are applied at the next start (or with <code>npm run db:migrate</code>).
            </p>
          ) : (
            <p className="mb-2 text-sm text-emerald-700 dark:text-emerald-300">The schema is up to date.</p>
          )}
          <ul className="max-h-48 space-y-1 overflow-y-auto text-xs">
            {info.migrations.map((m) => (
              <li key={m.version} className="flex justify-between gap-2">
                <code>{m.version}</code>
                <span className="text-muted-foreground">{formatDateTime(m.applied_at, tz)}</span>
              </li>
            ))}
          </ul>
        </SectionCard>
        <SectionCard title="Storage and email">
          <KeyValues
            items={[
              ["Storage directory", <code key="s" className="text-xs break-all">{info.storageDir}</code>],
              ["This tenant's files", `${info.files.count} files, ${bytes(info.files.bytes)}`],
              [
                "Email outbox",
                info.outbox.length ? (
                  <span key="o" className="flex flex-wrap gap-1">
                    {info.outbox.map((o) => (
                      <ToneBadge key={o.status} tone={o.status === "failed" ? "red" : o.status === "sent" ? "green" : o.status === "skipped" ? "amber" : "blue"}>
                        {o.status}: {o.n}
                      </ToneBadge>
                    ))}
                  </span>
                ) : (
                  "Empty"
                ),
              ],
            ]}
          />
        </SectionCard>
      </div>

      <h2 className="text-base font-semibold">Job queue</h2>
      <p className="text-xs text-muted-foreground">All background jobs on this installation: active and dead jobs, and everything from the last 7 days.</p>
      {kinds.length === 0 ? (
        <EmptyState framed title="No jobs" />
      ) : (
        <DataCard>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Kind</TableHead>
                {JOB_STATUSES.map((s) => (
                  <TableHead key={s} className="text-right">
                    {s}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {kinds.map((k) => (
                <TableRow key={k}>
                  <TableCell className="font-mono text-xs">{k}</TableCell>
                  {JOB_STATUSES.map((s) => {
                    const n = jobCount(k, s)
                    return (
                      <TableCell key={s} className="text-right tabular-nums">
                        {n ? <ToneBadge tone={JOB_TONE[s]}>{n}</ToneBadge> : <span className="text-muted-foreground">0</span>}
                      </TableCell>
                    )
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataCard>
      )}

      <h2 className="text-base font-semibold">Dead jobs</h2>
      <p className="text-xs text-muted-foreground">
        Jobs that failed every attempt (latest 50{actor.isSuperadmin ? ", all tenants" : ", this tenant's"}). Retrying runs them again from the first attempt.
      </p>
      {dead.length === 0 ? (
        <EmptyState framed title="No dead jobs" />
      ) : (
        <DataCard>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead>Kind</TableHead>
                <TableHead>Attempts</TableHead>
                <TableHead>Error</TableHead>
                <TableHead>Failed</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {dead.map((j) => (
                <TableRow key={j.id}>
                  <TableCell className="font-mono text-xs">{j.id}</TableCell>
                  <TableCell className="font-mono text-xs">
                    {j.kind}
                    <Disclosure title="Payload" className="mt-1" triggerClassName="text-xs text-muted-foreground">
                      <pre className="mt-1 max-w-xs overflow-x-auto rounded bg-muted/50 p-2 text-[11px]">{JSON.stringify(j.payload, null, 2)}</pre>
                    </Disclosure>
                  </TableCell>
                  <TableCell className="tabular-nums">
                    {j.attempts} / {j.max_attempts}
                  </TableCell>
                  <TableCell className="max-w-md text-xs break-words text-red-700 dark:text-red-300">{j.last_error ?? ""}</TableCell>
                  <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                    <When value={j.finished_at ?? j.created_at} timeZone={tz} />
                  </TableCell>
                  <TableCell>
                    <ActionForm action={retryJobAction.bind(null, j.id)}>
                      <SubmitButton variant="outline" size="sm">Retry</SubmitButton>
                    </ActionForm>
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
