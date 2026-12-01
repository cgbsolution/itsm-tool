/** Form building blocks that render on the server. Interactive parts are in their own client files. */
import { Children, Fragment, isValidElement, type ComponentProps, type ReactNode } from "react"
import type { LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"
import { IconChip, type ChipTone } from "@/components/common/stat-card"
import { SelectControl, type SelectOption } from "@/components/common/select-control"

/** Label, control and hint, stacked. */
export function FormField({
  label,
  htmlFor,
  hint,
  children,
  className,
  required,
}: {
  label: ReactNode
  htmlFor?: string
  hint?: ReactNode
  children: ReactNode
  className?: string
  required?: boolean
}) {
  return (
    <Field className={className}>
      <FieldLabel htmlFor={htmlFor} required={required}>
        {label}
      </FieldLabel>
      {children}
      {hint && <FieldDescription>{hint}</FieldDescription>}
    </Field>
  )
}

/** Icon, title and description above a group of fields. */
export function SectionLegend({ icon, tone, title, description }: { icon: LucideIcon; tone?: ChipTone; title: ReactNode; description?: ReactNode }) {
  return (
    <div className="mb-5 flex items-center gap-3">
      <IconChip icon={icon} tone={tone} />
      <div className="min-w-0">
        <h2 className="text-base font-semibold">{title}</h2>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
    </div>
  )
}

function textOf(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return ""
  if (typeof node === "string" || typeof node === "number") return String(node)
  return Children.toArray(node).map(textOf).join("")
}

function collect(children: ReactNode, group: string | undefined, out: SelectOption[]) {
  Children.forEach(children, (child) => {
    if (!isValidElement<{ children?: ReactNode; value?: string | number; label?: string; disabled?: boolean }>(child)) return
    const { props, type } = child
    if (type === "option") {
      const label = textOf(props.children)
      out.push({ value: String(props.value ?? label), label, group, disabled: props.disabled || undefined })
    } else if (type === "optgroup") {
      collect(props.children, props.label, out)
    } else if (type === Fragment) {
      collect(props.children, group, out)
    } else {
      throw new Error("FormSelect: children must be <option> or <optgroup>")
    }
  })
}

/**
 * The shadcn Select for forms, written like a native one:
 *   <FormSelect name="type" defaultValue={…}><option value="">All types</option>…</FormSelect>
 *
 * It submits under `name`, accepts an empty value, supports `required`, and gets a search box
 * when the list is long. A disabled option with an empty value is the placeholder. The options
 * are read here, so only plain data is sent to the browser.
 */
export function FormSelect({ children, className, ...props }: Omit<ComponentProps<typeof SelectControl>, "options"> & { children: ReactNode }) {
  const options: SelectOption[] = []
  collect(children, undefined, options)
  return <SelectControl options={options} className={cn(className)} {...props} />
}
