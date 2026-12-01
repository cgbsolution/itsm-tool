"use client"
/** Client form components: forms bound to server actions, confirmations, dialogs and flash messages. */
import { createContext, startTransition, useActionState, useContext, useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react"
import { useFormStatus } from "react-dom"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { AlertTriangle, Loader2 } from "lucide-react"
import { toast } from "sonner"
import type { FormState } from "@/lib/actions"
import { cn } from "@/lib/utils"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { SelectControl, type SelectOption } from "@/components/common/select-control"

type Action = (prev: FormState, fd: FormData) => Promise<FormState>

/** The submit button that started the running action, so only that one shows a spinner. */
const PendingContext = createContext<{ pending: boolean; submitter: HTMLElement | null }>({ pending: false, submitter: null })

/** Set inside a FormDialog: closes it after the action succeeds. */
const CloseDialogContext = createContext<(() => void) | null>(null)

/**
 * A form for a server action. Success is a toast and an error stays in the form. What the
 * person typed is kept when validation fails, and the form ignores input while it runs.
 * With `confirm`, a dialog asks first.
 */
export function ActionForm({
  action,
  children,
  className,
  confirm,
  resetOnSuccess,
  id,
}: {
  action: Action
  children: ReactNode
  className?: string
  confirm?: string
  resetOnSuccess?: boolean
  id?: string
}) {
  const [state, dispatch, pending] = useActionState(action, null)
  const [submitter, setSubmitter] = useState<HTMLElement | null>(null)
  const [asking, setAsking] = useState<FormData | null>(null)
  const ref = useRef<HTMLFormElement>(null)
  const closeDialog = useContext(CloseDialogContext)

  const closeRef = useRef(closeDialog)
  useEffect(() => {
    closeRef.current = closeDialog
  })
  useEffect(() => {
    if (!state?.ok) return
    toast.success(state.ok, { id: state.at })
    if (resetOnSuccess) ref.current?.reset()
    closeRef.current?.()
  }, [state, resetOnSuccess])

  const run = (fd: FormData) => startTransition(() => dispatch(fd))

  return (
    <form
      id={id}
      ref={ref}
      // blocks input while the action runs. Not a <fieldset disabled>: that needs a wrapper, and
      // layout classes on the form (space-y, flex, grid) would then not reach the fields
      inert={pending}
      aria-busy={pending}
      className={className}
      onSubmit={(e) => {
        e.preventDefault()
        e.stopPropagation() // a dialog's form must not also submit the form around it
        const by = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null
        const fd = new FormData(e.currentTarget, by)
        setSubmitter(by)
        if (confirm) setAsking(fd)
        else run(fd)
      }}
    >
      <PendingContext.Provider value={{ pending, submitter }}>{children}</PendingContext.Provider>
      {state?.error && (
        <p
          role="alert"
          className="col-span-full w-full rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 not-first:mt-3 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
        >
          {state.error}
        </p>
      )}
      {confirm && (
        <AlertDialog open={asking !== null} onOpenChange={(open) => !open && setAsking(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <div className="flex items-start gap-4 text-left">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300">
                  <AlertTriangle className="size-5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <AlertDialogTitle>Please confirm</AlertDialogTitle>
                  <AlertDialogDescription className="mt-1 break-words">{confirm}</AlertDialogDescription>
                </div>
              </div>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel type="button">Cancel</AlertDialogCancel>
              <AlertDialogAction
                type="button"
                onClick={() => {
                  if (asking) run(asking)
                  setAsking(null)
                }}
              >
                Continue
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </form>
  )
}

/** Submit button with a spinner while its form is running. */
export function SubmitButton({ children, pendingText, disabled, ...props }: Omit<ComponentProps<typeof Button>, "type" | "asChild"> & { pendingText?: string }) {
  const ref = useRef<HTMLButtonElement>(null)
  const form = useContext(PendingContext)
  const { pending: native } = useFormStatus()
  const [mine, setMine] = useState(false)
  useEffect(() => {
    setMine(form.pending && (form.submitter === null || form.submitter === ref.current))
  }, [form])
  const busy = native || mine
  const iconOnly = props.size?.startsWith("icon")
  return (
    <Button ref={ref} type="submit" disabled={disabled || native || form.pending} {...props}>
      {busy && <Loader2 className="animate-spin" aria-hidden />}
      {busy && pendingText ? pendingText : busy && iconOnly ? null : children}
    </Button>
  )
}

/** A button that opens a dialog. An ActionForm inside closes it when its action succeeds. */
export function FormDialog({
  trigger,
  title,
  description,
  children,
  className,
}: {
  trigger: ReactNode
  title: ReactNode
  description?: ReactNode
  children: ReactNode
  className?: string
}) {
  const [open, setOpen] = useState(false)
  // an action that redirects back to this page reports success with ?flash=
  const flash = useSearchParams().get("flash")
  const [lastFlash, setLastFlash] = useState(flash)
  if (flash !== lastFlash) {
    setLastFlash(flash)
    if (flash) setOpen(false)
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className={cn("max-h-[90vh] overflow-y-auto sm:max-w-lg", className)} {...(description ? {} : { "aria-describedby": undefined })}>
        <DialogHeader>
          <DialogTitle className="text-base">{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <CloseDialogContext.Provider value={() => setOpen(false)}>{children}</CloseDialogContext.Provider>
      </DialogContent>
    </Dialog>
  )
}

/** Shows ?flash= / ?error= from the URL once as a toast, then removes it from the address. */
export function FlashFromUrl() {
  const params = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()
  const flash = params.get("flash")
  const error = params.get("error")
  useEffect(() => {
    if (!flash && !error) return
    // the id stops React's development double-run from showing it twice
    if (error) toast.error(error, { id: `error:${error}`, duration: 10_000 })
    else if (flash) toast.success(flash, { id: `flash:${flash}` })
    const next = new URLSearchParams(params.toString())
    next.delete("flash")
    next.delete("error")
    const s = next.toString()
    router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false })
  }, [flash, error, params, pathname, router])
  return null
}

/** Category → sub-category pair of selects. */
export function CategoryPicker({
  categories,
  type,
  defaultValue,
  name = "categoryId",
}: {
  categories: { id: string; parent_id: string | null; name: string; ticket_types: string[] | null; is_active: boolean }[]
  type: string
  defaultValue?: string | null
  name?: string
}) {
  const offered = categories.filter((c) => c.is_active && (!c.ticket_types || c.ticket_types.includes(type)))
  const parents = offered.filter((c) => !c.parent_id)
  const initial = categories.find((c) => c.id === defaultValue)
  const [parent, setParent] = useState<string>(initial ? initial.parent_id ?? initial.id : "")
  const [child, setChild] = useState<string>(initial?.parent_id ? initial.id : "")
  const subs = categories.filter((c) => c.parent_id === parent && c.is_active)
  const toOptions = (rows: { id: string; name: string }[], empty: string): SelectOption[] => [
    { value: "", label: empty },
    ...rows.map((c) => ({ value: c.id, label: c.name })),
  ]
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <Field>
        <FieldLabel htmlFor="cat-parent">Category</FieldLabel>
        <SelectControl
          id="cat-parent"
          options={toOptions(parents, "Choose a category")}
          value={parent}
          onValueChange={(v) => {
            setParent(v)
            setChild("")
          }}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="cat-child">Sub-category</FieldLabel>
        <SelectControl
          id="cat-child"
          options={toOptions(subs, !parent ? "Choose a category first" : subs.length ? "Choose a sub-category" : "No sub-categories")}
          value={child}
          onValueChange={setChild}
          disabled={!subs.length}
        />
      </Field>
      <input type="hidden" name={name} value={child || parent} />
    </div>
  )
}

const IMPACT: SelectOption[] = [
  { value: "", label: "Not set" },
  { value: "high", label: "High: many people or a site" },
  { value: "medium", label: "Medium: a team" },
  { value: "low", label: "Low: one person" },
]
const URGENCY: SelectOption[] = [
  { value: "", label: "Not set" },
  { value: "high", label: "High: work has stopped" },
  { value: "medium", label: "Medium: work is slowed" },
  { value: "low", label: "Low: can wait" },
]
const PRIORITY: Record<string, string> = { critical: "P1 · Critical", high: "P2 · High", medium: "P3 · Medium", low: "P4 · Low" }

/** Impact × urgency with a live priority preview from the tenant's matrix. */
export function PriorityPicker({
  matrix,
  defaultImpact,
  defaultUrgency,
  defaultPriority,
  allowOverride,
}: {
  matrix: { impact: string; urgency: string; priority: string }[]
  defaultImpact?: string | null
  defaultUrgency?: string | null
  defaultPriority?: string | null
  allowOverride: boolean
}) {
  const [impact, setImpact] = useState(defaultImpact ?? "")
  const [urgency, setUrgency] = useState(defaultUrgency ?? "")
  const fromMatrix = matrix.find((m) => m.impact === impact && m.urgency === urgency)?.priority
  return (
    <div className="grid gap-5 sm:grid-cols-3">
      <Field>
        <FieldLabel htmlFor="impact">Impact</FieldLabel>
        <SelectControl id="impact" name="impact" options={IMPACT} value={impact} onValueChange={setImpact} />
      </Field>
      <Field>
        <FieldLabel htmlFor="urgency">Urgency</FieldLabel>
        <SelectControl id="urgency" name="urgency" options={URGENCY} value={urgency} onValueChange={setUrgency} />
      </Field>
      <Field>
        <FieldLabel htmlFor="priority">Priority</FieldLabel>
        {allowOverride ? (
          <SelectControl
            id="priority"
            name="priority"
            defaultValue={defaultPriority ?? ""}
            options={[
              { value: "", label: fromMatrix ? `From matrix: ${PRIORITY[fromMatrix]}` : "From impact × urgency" },
              ...Object.entries(PRIORITY).map(([value, label]) => ({ value, label: `Override: ${label}` })),
            ]}
          />
        ) : (
          <Input id="priority" readOnly tabIndex={-1} value={fromMatrix ? PRIORITY[fromMatrix] : "Set impact and urgency"} className="bg-muted/60" />
        )}
      </Field>
    </div>
  )
}

/** Shows a group of fields only when a select has a value, e.g. when="type=custom". */
export function Reveal({ when, children }: { when: string; children: ReactNode }) {
  const [name, expected] = when.split("=")
  const [value, setValue] = useState("")
  useEffect(() => {
    const el = document.querySelector<HTMLSelectElement | HTMLInputElement>(`[name="${name}"]`)
    if (!el) return
    const update = () => setValue(el.value)
    update()
    el.addEventListener("change", update)
    return () => el.removeEventListener("change", update)
  }, [name])
  return value === expected ? <>{children}</> : null
}
