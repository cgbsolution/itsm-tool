"use client"
/** "Export tickets" on /reports: choose the dates, the tickets and the columns, then download the file. */
import { useEffect, useId, useRef, useState, type FormEvent } from "react"
import { Download, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { PRIORITIES, PRIORITY_LABELS, TICKET_TYPES, TICKET_TYPE_LABELS } from "@/lib/itsm/vocab"
import { DATE_BASES, EXPORT_VIEWS, groupsForType, type ExportFormat, type ExportGroup } from "@/lib/reports/export-fields"
import { cn, qs } from "@/lib/utils"
import { SelectControl, type SelectOption } from "@/components/common/select-control"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"

type Period = { label: string; from: string; to: string }

type Props = {
  /** every column this person may export */
  fieldGroups: ExportGroup[]
  assignmentGroups: { id: string; name: string }[]
  periods: Period[]
  /** what the report shows now; the dialog starts with it */
  initial: { from: string; to: string; type: string }
}

export function ExportDialog(props: Props) {
  const [open, setOpen] = useState(false)
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Download /> Export tickets
        </Button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[90vh] flex-col gap-0 p-0 sm:max-w-4xl">
        <DialogHeader className="border-b px-6 py-4">
          <DialogTitle className="text-base">Export tickets</DialogTitle>
          <DialogDescription>Choose the dates, the tickets and the fields you need in the file.</DialogDescription>
        </DialogHeader>
        {/* mounted on opening, so it always starts from the report on screen with every field selected */}
        <ExportForm {...props} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  )
}

const options = (labels: Record<string, string>): SelectOption[] => Object.entries(labels).map(([value, label]) => ({ value, label }))

const TYPE_OPTIONS: SelectOption[] = [{ value: "", label: "All types" }, ...TICKET_TYPES.map((t) => ({ value: t, label: TICKET_TYPE_LABELS[t] }))]
const PRIORITY_OPTIONS: SelectOption[] = [{ value: "", label: "All priorities" }, ...[...PRIORITIES].reverse().map((p) => ({ value: p, label: PRIORITY_LABELS[p] }))]
const SLA_OPTIONS: SelectOption[] = [
  { value: "", label: "Any" },
  { value: "breached", label: "Breached" },
]
const FORMATS: { value: ExportFormat; label: string }[] = [
  { value: "xlsx", label: "Excel (.xlsx)" },
  { value: "csv", label: "CSV" },
]

/** The file, or the server's reason why there is none. */
async function fetchExport(url: string, signal: AbortSignal) {
  const res = await fetch(url, { signal })
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null
    throw new Error(body?.error ?? `The export failed (error ${res.status}). Try a shorter period.`)
  }
  return {
    file: await res.blob(),
    name: /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ?? "tickets",
    rows: Number(res.headers.get("X-Export-Rows")),
    truncated: res.headers.has("X-Export-Truncated"),
  }
}

function saveFile(file: Blob, name: string) {
  const a = document.createElement("a")
  a.href = URL.createObjectURL(file)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
}

function ExportForm({ fieldGroups, assignmentGroups, periods, initial, onDone }: Props & { onDone: () => void }) {
  const uid = useId()
  const id = (name: string) => `${uid}-${name}`
  const [filters, setFilters] = useState({ date: "created", from: initial.from, to: initial.to, type: initial.type, view: "all", priority: "", group: "", sla: "" })
  const [format, setFormat] = useState<ExportFormat>("xlsx")
  // the cleared fields, so that fields which appear with another record type start selected
  const [off, setOff] = useState<ReadonlySet<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // closing the dialog stops a download that is still running
  const running = useRef<AbortController | null>(null)
  useEffect(() => () => running.current?.abort(), [])

  const set = (patch: Partial<typeof filters>) => {
    setFilters((f) => ({ ...f, ...patch }))
    setError(null)
  }
  const tick = (keys: string[], on: boolean) => {
    setOff((before) => {
      const next = new Set(before)
      for (const k of keys) if (on) next.delete(k)
      else next.add(k)
      return next
    })
    setError(null)
  }

  const groups = groupsForType(fieldGroups, filters.type)
  const all = groups.flatMap((g) => g.fields.map((f) => f.key))
  const chosen = all.filter((k) => !off.has(k))

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    if (!chosen.length) return setError("Select at least one field.")
    if (filters.from && filters.to && filters.from > filters.to) return setError("The From date is after the To date.")
    const controller = new AbortController()
    running.current = controller
    setBusy(true)
    setError(null)
    try {
      const result = await fetchExport(`/api/export/tickets${qs({ ...filters, format, fields: chosen.join(",") })}`, controller.signal)
      if (result.rows === 0) return setError("No tickets match these dates and filters.")
      saveFile(result.file, result.name)
      const count = `${result.rows.toLocaleString("en")} ${result.rows === 1 ? "ticket" : "tickets"}`
      if (result.truncated) toast.warning(`Only the first ${count} were exported. Choose a shorter period to get the rest.`, { duration: 10_000 })
      else toast.success(`Exported ${count} to ${result.name}`)
      onDone()
    } catch (err) {
      if (controller.signal.aborted) return
      setError(err instanceof TypeError ? "Could not reach the server. Check your connection and try again." : (err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const select = (name: keyof typeof filters, label: string, opts: SelectOption[]) => (
    <Field>
      <FieldLabel htmlFor={id(name)}>{label}</FieldLabel>
      <SelectControl id={id(name)} size="sm" options={opts} value={filters[name]} onValueChange={(v) => set({ [name]: v })} />
    </Field>
  )

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-col" aria-busy={busy}>
      <div className="relative flex min-h-0 flex-col gap-6 overflow-y-auto px-6 py-5">
        <section className="flex flex-col gap-4" aria-labelledby={id("which")}>
          <h3 id={id("which")} className="text-sm font-semibold">
            Which tickets
          </h3>
          <div className="flex flex-wrap gap-2">
            {[...periods, { label: "All dates", from: "", to: "" }].map((p) => {
              const active = p.from === filters.from && p.to === filters.to
              return (
                <Button key={p.label} type="button" size="sm" variant={active ? "default" : "outline"} aria-pressed={active} onClick={() => set({ from: p.from, to: p.to })}>
                  {p.label}
                </Button>
              )
            })}
          </div>
          <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
            <Field>
              <FieldLabel htmlFor={id("from")}>From</FieldLabel>
              <Input id={id("from")} type="date" className="h-9" value={filters.from} max={filters.to || undefined} onChange={(e) => set({ from: e.target.value })} />
            </Field>
            <Field>
              <FieldLabel htmlFor={id("to")}>To</FieldLabel>
              <Input id={id("to")} type="date" className="h-9" value={filters.to} min={filters.from || undefined} onChange={(e) => set({ to: e.target.value })} />
            </Field>
            {select("date", "Filter dates by", options(DATE_BASES))}
            {select("type", "Record type", TYPE_OPTIONS)}
            {select("view", "Status", options(EXPORT_VIEWS))}
            {select("priority", "Priority", PRIORITY_OPTIONS)}
            {select("group", "Assignment group", [{ value: "", label: "All groups" }, ...assignmentGroups.map((g) => ({ value: g.id, label: g.name }))])}
            {select("sla", "SLA", SLA_OPTIONS)}
          </div>
        </section>

        <section className="flex flex-col gap-4" aria-labelledby={id("fields")}>
          <div className="flex flex-wrap items-center gap-2">
            <h3 id={id("fields")} className="text-sm font-semibold">
              Fields in the file
            </h3>
            <span className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
              {chosen.length} of {all.length} selected
            </span>
            <div className="ml-auto flex gap-2">
              <Button type="button" variant="outline" size="sm" disabled={chosen.length === all.length} onClick={() => tick(all, true)}>
                Select all
              </Button>
              <Button type="button" variant="outline" size="sm" disabled={!chosen.length} onClick={() => tick(all, false)}>
                Clear all
              </Button>
            </div>
          </div>
          <div className="gap-4 sm:columns-2 md:columns-3">
            {groups.map((g) => {
              const keys = g.fields.map((f) => f.key)
              const full = keys.every((k) => !off.has(k))
              return (
                <div key={g.label} role="group" aria-label={g.label} className="mb-4 break-inside-avoid rounded-xl border p-4">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{g.label}</span>
                    {keys.length > 1 && (
                      <Button type="button" variant="link" size="sm" className="h-auto p-0 text-xs" aria-label={`${full ? "Clear" : "Select"} all ${g.label} fields`} onClick={() => tick(keys, !full)}>
                        {full ? "Clear" : "Select all"}
                      </Button>
                    )}
                  </div>
                  <div className="space-y-2.5">
                    {g.fields.map((f) => (
                      <Label key={f.key} className="items-start font-normal">
                        <Checkbox checked={!off.has(f.key)} onCheckedChange={(v) => tick([f.key], v === true)} />
                        <span className="pt-px">{f.label}</span>
                      </Label>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      </div>

      <DialogFooter className="items-center gap-3 border-t px-6 py-4 sm:justify-between">
        <RadioGroup value={format} onValueChange={(v) => setFormat(v as ExportFormat)} aria-label="File type" className="flex gap-5">
          {FORMATS.map((f) => (
            <Label key={f.value} className="font-normal">
              <RadioGroupItem value={f.value} />
              {f.label}
            </Label>
          ))}
        </RadioGroup>
        <FieldError className="flex-1 text-sm">{error}</FieldError>
        <div className="flex gap-2">
          <DialogClose asChild>
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </DialogClose>
          <Button type="submit" disabled={busy}>
            <Loader2 className={cn("animate-spin", !busy && "hidden")} aria-hidden />
            <Download className={cn(busy && "hidden")} aria-hidden />
            {busy ? "Preparing…" : "Download"}
          </Button>
        </div>
      </DialogFooter>
    </form>
  )
}
