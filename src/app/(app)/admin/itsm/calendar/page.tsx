import { requirePermission } from "@/lib/auth/session"
import { loadTenantSettings } from "@/lib/itsm/config"
import { formatDate } from "@/lib/format"
import { ActionForm, SubmitButton } from "@/components/client"
import { FormField, PageHeader, SectionCard } from "@/components/common"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { ItsmTabs } from "../tabs"
import { saveCalendarAction } from "../actions"

export const metadata = { title: "Calendar & ticket behaviour" }

const DAYS = [
  [1, "Monday"],
  [2, "Tuesday"],
  [3, "Wednesday"],
  [4, "Thursday"],
  [5, "Friday"],
  [6, "Saturday"],
  [0, "Sunday"],
] as const

const COMMON_ZONES = [
  "UTC",
  "Europe/London",
  "Europe/Berlin",
  "Europe/Paris",
  "Asia/Kolkata",
  "Asia/Dubai",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "America/Sao_Paulo",
  "Africa/Johannesburg",
]

export default async function CalendarPage() {
  const actor = await requirePermission("admin.itsm")
  const s = await loadTenantSettings(actor.tenantId)
  const upcoming = s.holidays.filter((h) => h >= new Date().toISOString().slice(0, 10)).slice(0, 5)
  return (
    <>
      <PageHeader title="ITSM settings" description="Working calendar and ticket behaviour" back={{ href: "/admin", label: "Administration" }} />
      <ItsmTabs active="calendar" />
      <ActionForm action={saveCalendarAction} className="max-w-4xl space-y-4">
        <SectionCard title="Working calendar">
          <p className="mb-3 text-sm text-muted-foreground">
            SLA policies set to “business hours only” count time only inside these hours. Times on screens and in emails are shown in this time zone. Changes apply to clocks
            that start after you save.
          </p>
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField label="Time zone" htmlFor="timezone" required hint="An IANA time zone name, such as Europe/London or Asia/Kolkata">
              <Input id="timezone" name="timezone" list="tz-list" required maxLength={64} defaultValue={s.timezone} />
              <datalist id="tz-list">
                {COMMON_ZONES.map((z) => (
                  <option key={z} value={z} />
                ))}
              </datalist>
            </FormField>
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Work starts" htmlFor="workStart" required>
                <Input id="workStart" name="workStart" type="time" required defaultValue={s.work_start} />
              </FormField>
              <FormField label="Work ends" htmlFor="workEnd" required>
                <Input id="workEnd" name="workEnd" type="time" required defaultValue={s.work_end} />
              </FormField>
            </div>
            <fieldset className="sm:col-span-2">
              <legend className="mb-2 text-sm font-medium">Work days</legend>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                {DAYS.map(([d, name]) => (
                  <Label key={d} className="font-normal">
                    <Checkbox name="workDays" value={d} defaultChecked={s.work_days.includes(d)} /> {name}
                  </Label>
                ))}
              </div>
            </fieldset>
            <FormField
              label="Holidays"
              htmlFor="holidays"
              className="sm:col-span-2"
              hint={
                <>
                  One date per line as YYYY-MM-DD. You may add a name after the date (for example “2026-12-25 Christmas Day”), but only the date is kept.
                  {upcoming.length > 0 && <> Next: {upcoming.map((h) => formatDate(h)).join(", ")}.</>}
                </>
              }
            >
              <Textarea id="holidays" name="holidays" className="font-mono" rows={8} defaultValue={s.holidays.join("\n")} placeholder={"2026-12-25 Christmas Day\n2027-01-01 New Year"} />
            </FormField>
          </div>
        </SectionCard>

        <SectionCard title="Ticket behaviour">
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Longest hold" htmlFor="holdMaxHours" required hint="The longest an engineer can put a ticket on hold, in hours (1 to 8760). It resumes by itself after the chosen time.">
              <Input id="holdMaxHours" name="holdMaxHours" type="number" min={1} max={8760} required defaultValue={s.hold_max_hours} />
            </FormField>
            <FormField label="Reopen window" htmlFor="reopenWindowDays" required hint="Days after resolution during which the requester can reopen (0 to 365)">
              <Input id="reopenWindowDays" name="reopenWindowDays" type="number" min={0} max={365} required defaultValue={s.reopen_window_days} />
            </FormField>
            <FormField label="Auto-close resolved" htmlFor="autoCloseResolvedDays" required hint="Days after which resolved tickets close automatically (0 = never)">
              <Input id="autoCloseResolvedDays" name="autoCloseResolvedDays" type="number" min={0} max={365} required defaultValue={s.auto_close_resolved_days} />
            </FormField>
          </div>
          <Label className="mt-4 items-start font-normal">
            <Checkbox name="strictAssignment" defaultChecked={s.strict_assignment} className="mt-0.5" />
            <span>
              <span className="font-medium">Strict assignment</span>
              <span className="block text-muted-foreground">
                Only the assignee works a ticket: updates it, changes its status or resolves it. Other engineers can still add internal notes or pick up
                unassigned tickets, and people with “Assign and transfer any ticket” can act on any ticket. Turn this off to let any engineer work any ticket.
              </span>
            </span>
          </Label>
        </SectionCard>
        <SubmitButton>Save</SubmitButton>
      </ActionForm>
    </>
  )
}
