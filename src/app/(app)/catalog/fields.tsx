/** Inputs for a catalog item's request form (server component). Field names are "f.<key>". */
import { FormField, FormSelect } from "@/components/common"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import type { FormField as RequestField } from "@/lib/catalog/forms"

function Control({ f }: { f: RequestField }) {
  const name = `f.${f.key}`
  const id = `f-${f.key}`
  const common = { id, name, required: f.required, "aria-describedby": f.help ? `${id}-help` : undefined }
  switch (f.type) {
    case "textarea":
      return <Textarea {...common} rows={4} maxLength={10_000} />
    case "number":
      return <Input {...common} type="number" step="any" inputMode="decimal" />
    case "date":
      return <Input {...common} type="date" min="1900-01-01" max="2200-12-31" />
    case "email":
      return <Input {...common} type="email" maxLength={320} autoComplete="email" />
    case "select":
      return (
        <FormSelect {...common} defaultValue="">
          <option value="">— Choose —</option>
          {f.options.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </FormSelect>
      )
    default:
      return <Input {...common} type="text" maxLength={500} />
  }
}

export function RequestFields({ fields }: { fields: RequestField[] }) {
  return (
    <div className="space-y-4">
      {fields.map((f) => {
        const help = f.help ? (
          <p className="mt-1.5 text-xs text-muted-foreground" id={`f-${f.key}-help`}>
            {f.help}
          </p>
        ) : null
        if (f.type === "checkbox") {
          return (
            <div key={f.key}>
              <Label className="items-start text-foreground font-normal">
                <Checkbox name={`f.${f.key}`} required={f.required} className="mt-0.5" />
                <span>
                  {f.label}
                  {f.required && <span className="text-red-600 dark:text-red-300"> *</span>}
                </span>
              </Label>
              {help}
            </div>
          )
        }
        if (f.type === "multiselect") {
          return (
            <fieldset key={f.key}>
              <legend className="mb-2 text-sm font-medium">
                {f.label}
                {f.required && <span className="text-red-600 dark:text-red-300"> *</span>}
              </legend>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {f.options.map((o) => (
                  <Label key={o} className="text-foreground font-normal">
                    <Checkbox name={`f.${f.key}`} value={o} /> {o}
                  </Label>
                ))}
              </div>
              {help}
            </fieldset>
          )
        }
        return (
          <FormField key={f.key} label={f.label} htmlFor={`f-${f.key}`} required={f.required}>
            <Control f={f} />
            {help}
          </FormField>
        )
      })}
    </div>
  )
}
