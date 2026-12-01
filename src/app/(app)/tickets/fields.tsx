/** Ticket form fields shared by the new and edit pages (server component). */
import { CategoryPicker, PriorityPicker } from "@/components/client"
import { FormField, FormSelect, SectionCard } from "@/components/common"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import type { ItsmConfig, CustomFieldRow } from "@/lib/itsm/config"
import { CHANGE_TYPES, CHANGE_TYPE_LABELS, RISKS, type TicketType } from "@/lib/itsm/vocab"
import { toLocalInput } from "@/lib/validate"
import { CalendarClock, ClipboardList, Stethoscope } from "lucide-react"

export function CustomFieldInputs({ fields, values }: { fields: CustomFieldRow[]; values?: Record<string, unknown> }) {
  if (!fields.length) return null
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      {fields.map((f) => {
        const name = `custom.${f.key}`
        const v = values?.[f.key]
        const common = { id: name, name, required: f.required && f.field_type !== "checkbox" }
        let control
        switch (f.field_type) {
          case "textarea":
            control = <Textarea {...common} defaultValue={(v as string) ?? ""} rows={3} />
            break
          case "number":
            control = <Input {...common} type="number" step="any" defaultValue={(v as number) ?? ""} />
            break
          case "date":
            control = <Input {...common} type="date" defaultValue={(v as string) ?? ""} />
            break
          case "email":
            control = <Input {...common} type="email" defaultValue={(v as string) ?? ""} />
            break
          case "select":
            control = (
              <FormSelect {...common} defaultValue={(v as string) ?? ""}>
                <option value="">—</option>
                {f.options.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </FormSelect>
            )
            break
          case "multiselect":
            control = (
              <div id={name} role="group" aria-label={f.label} className="grid max-h-48 gap-2.5 overflow-y-auto rounded-lg border bg-card p-3">
                {f.options.map((o) => (
                  <Label key={o} className="font-normal">
                    <Checkbox name={`${name}[]`} value={o} defaultChecked={((v as string[]) ?? []).includes(o)} /> {o}
                  </Label>
                ))}
              </div>
            )
            break
          case "checkbox":
            control = (
              <Label className="font-normal">
                <Checkbox name={name} defaultChecked={!!v} /> {f.help_text ?? "Yes"}
              </Label>
            )
            break
          default:
            control = <Input {...common} defaultValue={(v as string) ?? ""} />
        }
        return (
          <FormField key={f.id} label={f.label} htmlFor={name} hint={f.field_type === "checkbox" ? undefined : f.help_text} required={f.required}>
            {control}
          </FormField>
        )
      })}
    </div>
  )
}

export type FieldDefaults = Partial<{
  subject: string
  description: string | null
  category_id: string | null
  impact: string | null
  urgency: string | null
  priority: string | null
  contact: string | null
  location: string | null
  custom: Record<string, unknown>
  change_type: string | null
  risk: string | null
  justification: string | null
  implementation_plan: string | null
  backout_plan: string | null
  test_plan: string | null
  planned_start: Date | null
  planned_end: Date | null
  cab_group_id: string | null
  root_cause: string | null
  workaround: string | null
  known_error: boolean
}>

const DETAILS_HINT: Record<TicketType, string> = {
  incident: "Tell us what’s going on, so it reaches the right person.",
  service_request: "Tell us what you need and when.",
  problem: "The underlying issue behind one or more incidents.",
  change: "What will change, and why.",
}

/** One card per topic. The page puts them in a column. */
export function TicketFields({
  type,
  config,
  staff,
  defaults = {},
  cabGroups = [],
  timeZone,
  editing,
}: {
  type: TicketType
  config: ItsmConfig
  staff: boolean
  defaults?: FieldDefaults
  cabGroups?: { id: string; name: string }[]
  timeZone: string
  editing?: boolean
}) {
  const fields = config.customFields.filter((f) => !f.ticket_types || f.ticket_types.includes(type))
  return (
    <>
      <SectionCard icon={ClipboardList} tone="violet" title={type === "change" ? "Change details" : "Issue details"} description={DETAILS_HINT[type]} bodyClassName="space-y-5">
        <FormField label="Subject" htmlFor="subject" required>
          <Input id="subject" name="subject" required minLength={3} maxLength={300} defaultValue={defaults.subject ?? ""} placeholder="Short summary" />
        </FormField>
        <FormField label={type === "change" ? "Description and scope" : "Description"} htmlFor="description">
          <Textarea
            id="description"
            name="description"
            rows={6}
            className="min-h-32"
            defaultValue={defaults.description ?? ""}
            placeholder={type === "incident" ? "What happened, what you expected, and any error messages…" : undefined}
          />
        </FormField>
        <CategoryPicker categories={config.categories} type={type} defaultValue={defaults.category_id} />
        <PriorityPicker
          matrix={config.matrix}
          defaultImpact={defaults.impact}
          defaultUrgency={defaults.urgency}
          defaultPriority={editing ? defaults.priority : undefined}
          allowOverride={staff}
        />
        {type !== "change" && (
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField label="Contact" htmlFor="contact">
              <Input id="contact" name="contact" maxLength={200} defaultValue={defaults.contact ?? ""} placeholder="Phone or extension" />
            </FormField>
            <FormField label="Location" htmlFor="location">
              <Input id="location" name="location" maxLength={200} defaultValue={defaults.location ?? ""} placeholder="Office, floor or desk" />
            </FormField>
          </div>
        )}
        <CustomFieldInputs fields={fields} values={defaults.custom} />
      </SectionCard>

      {type === "problem" && (
        <SectionCard icon={Stethoscope} tone="amber" title="Problem details" description="What is known so far about the cause." bodyClassName="space-y-5">
          <FormField label="Workaround" htmlFor="workaround" hint="How affected people can carry on until the root cause is fixed.">
            <Textarea id="workaround" name="workaround" rows={3} className="min-h-24" defaultValue={defaults.workaround ?? ""} />
          </FormField>
          {editing && (
            <>
              <FormField label="Root cause" htmlFor="rootCause">
                <Textarea id="rootCause" name="rootCause" rows={3} className="min-h-24" defaultValue={defaults.root_cause ?? ""} />
              </FormField>
              <div>
                <input type="hidden" name="knownError" value="false" />
                <Label className="font-normal">
                  <Checkbox name="knownError" value="true" defaultChecked={!!defaults.known_error} /> Known error (published workaround)
                </Label>
              </div>
            </>
          )}
        </SectionCard>
      )}

      {type === "change" && (
        <SectionCard icon={CalendarClock} tone="amber" title="Change plan" description="Type, risk, schedule, and how to roll it out or back." bodyClassName="space-y-5">
          <div className="grid gap-5 sm:grid-cols-3">
            <FormField label="Change type" htmlFor="changeType">
              <FormSelect id="changeType" name="changeType" defaultValue={defaults.change_type ?? "normal"}>
                {CHANGE_TYPES.map((c) => (
                  <option key={c} value={c}>{CHANGE_TYPE_LABELS[c]}</option>
                ))}
              </FormSelect>
            </FormField>
            <FormField label="Risk" htmlFor="risk">
              <FormSelect id="risk" name="risk" defaultValue={defaults.risk ?? ""}>
                <option value="">Not set</option>
                {RISKS.map((r) => (
                  <option key={r} value={r}>{r[0].toUpperCase() + r.slice(1)}</option>
                ))}
              </FormSelect>
            </FormField>
            <FormField label="Approval board" htmlFor="cabGroupId">
              <FormSelect id="cabGroupId" name="cabGroupId" defaultValue={defaults.cab_group_id ?? ""}>
                <option value="">Default CAB</option>
                {cabGroups.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </FormSelect>
            </FormField>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField label="Planned start" htmlFor="plannedStart" hint={`Time zone: ${timeZone}`}>
              <Input id="plannedStart" name="plannedStart" type="datetime-local" defaultValue={toLocalInput(defaults.planned_start, timeZone)} />
            </FormField>
            <FormField label="Planned end" htmlFor="plannedEnd">
              <Input id="plannedEnd" name="plannedEnd" type="datetime-local" defaultValue={toLocalInput(defaults.planned_end, timeZone)} />
            </FormField>
          </div>
          <FormField label="Reason for the change" htmlFor="justification">
            <Textarea id="justification" name="justification" rows={2} defaultValue={defaults.justification ?? ""} />
          </FormField>
          <FormField label="Implementation plan" htmlFor="implementationPlan">
            <Textarea id="implementationPlan" name="implementationPlan" rows={4} className="min-h-24" defaultValue={defaults.implementation_plan ?? ""} placeholder="Steps to carry out the change" />
          </FormField>
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField label="Back-out plan" htmlFor="backoutPlan">
              <Textarea id="backoutPlan" name="backoutPlan" rows={3} className="min-h-24" defaultValue={defaults.backout_plan ?? ""} placeholder="How to undo it if it goes wrong" />
            </FormField>
            <FormField label="Test plan" htmlFor="testPlan">
              <Textarea id="testPlan" name="testPlan" rows={3} className="min-h-24" defaultValue={defaults.test_plan ?? ""} />
            </FormField>
          </div>
        </SectionCard>
      )}
    </>
  )
}
