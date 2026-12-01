import Link from "next/link"
import { requirePermission } from "@/lib/auth/session"
import { getMailSettings, listOutbox, outboxCounts, OUTBOX_STATUSES } from "@/lib/sysadmin/mail"
import { ActionForm, SubmitButton } from "@/components/client"
import { DataCard, EmptyState, FormField, FormSelect, KeyValues, PageHeader, SectionCard, TableFooterBar, type Tone, ToneBadge, When } from "@/components/common"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatDateTime } from "@/lib/format"
import { saveMailAction, testMailAction, retryOutboxAction } from "./actions"
import { FilterBar } from "@/components/common/filter-bar"

export const metadata = { title: "Email" }

const STATUS_TONE: Record<string, Tone> = { queued: "blue", sent: "green", failed: "red", skipped: "amber" }

function PasswordField({ name, label, isSet }: { name: string; label: string; isSet: boolean }) {
  return (
    <FormField label={label} htmlFor={name} hint={isSet ? "A password is set. Leave empty to keep it." : "No password is set."}>
      <Input id={name} name={name} type="password" autoComplete="new-password" maxLength={1000} placeholder={isSet ? "•••••••• (set)" : ""} />
      {isSet && (
        <Label className="mt-1 text-xs text-foreground/80 font-normal">
          <Checkbox name={`${name}_clear`} /> Clear the stored password
        </Label>
      )}
    </FormField>
  )
}

export default async function EmailPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const actor = await requirePermission("admin.settings")
  const sp = await searchParams
  const status = sp.status && (OUTBOX_STATUSES as readonly string[]).includes(sp.status) ? sp.status : ""
  const [m, outbox, counts] = await Promise.all([getMailSettings(actor), listOutbox(actor, status || null), outboxCounts(actor)])
  const tz = actor.tenant.timezone

  return (
    <>
      <PageHeader title="Email" description="Outgoing mail (SMTP), email-to-ticket (IMAP) and the outbox" back={{ href: "/admin", label: "Administration" }} />

      <div className="grid gap-6 xl:grid-cols-3">
        <ActionForm action={saveMailAction} className="space-y-6 xl:col-span-2">
          <SectionCard title="Outgoing mail (SMTP)">
            <p className="mb-3 text-xs text-muted-foreground">
              {m.envSmtpHost
                ? "Leave the server empty to use the server-wide SMTP settings from the environment."
                : "Leave the server empty to send no email (messages are marked skipped)."}
            </p>
            <div className="grid gap-4 sm:grid-cols-6">
              <FormField label="SMTP server" htmlFor="smtp_host" className="sm:col-span-3">
                <Input id="smtp_host" name="smtp_host" maxLength={253} defaultValue={m.smtp_host ?? ""} placeholder="smtp.example.com" />
              </FormField>
              <FormField label="Port" htmlFor="smtp_port" className="sm:col-span-1">
                <Input id="smtp_port" name="smtp_port" type="number" min={1} max={65535} defaultValue={m.smtp_port ?? ""} placeholder="587" />
              </FormField>
              <div className="flex items-end pb-2 sm:col-span-2">
                <Label className="font-normal">
                  <Checkbox name="smtp_secure" defaultChecked={m.smtp_secure} /> TLS from the start (port 465)
                </Label>
              </div>
              <FormField label="User name" htmlFor="smtp_user" className="sm:col-span-3">
                <Input id="smtp_user" name="smtp_user" maxLength={255} autoComplete="off" defaultValue={m.smtp_user ?? ""} />
              </FormField>
              <div className="sm:col-span-3">
                <PasswordField name="smtp_password" label="Password" isSet={m.smtp_password_set} />
              </div>
              <FormField label="From address" htmlFor="from_address" className="sm:col-span-6" hint="Messages are sent as “brand name <this address>”. Empty = the SMTP user name.">
                <Input id="from_address" name="from_address" type="email" maxLength={254} defaultValue={m.from_address ?? ""} placeholder="servicedesk@example.com" />
              </FormField>
            </div>
          </SectionCard>

          <SectionCard title="Email-to-ticket (IMAP)">
            <Label className="mb-3 items-start font-normal">
              <Checkbox name="imap_enabled" defaultChecked={m.imap_enabled} className="mt-0.5" />
              <span>
                <span className="font-medium">Create and update tickets from a mailbox</span>
                <span className="block text-xs text-muted-foreground">New messages become tickets; replies that keep the ticket number in the subject become comments.</span>
              </span>
            </Label>
            <div className="grid gap-4 sm:grid-cols-6">
              <FormField label="IMAP server" htmlFor="imap_host" className="sm:col-span-3">
                <Input id="imap_host" name="imap_host" maxLength={253} defaultValue={m.imap_host ?? ""} placeholder="imap.example.com" />
              </FormField>
              <FormField label="Port" htmlFor="imap_port" className="sm:col-span-1">
                <Input id="imap_port" name="imap_port" type="number" min={1} max={65535} defaultValue={m.imap_port ?? 993} />
              </FormField>
              <div className="flex items-end pb-2 sm:col-span-2">
                <Label className="font-normal">
                  <Checkbox name="imap_secure" defaultChecked={m.imap_secure} /> TLS (port 993)
                </Label>
              </div>
              <FormField label="User name" htmlFor="imap_user" className="sm:col-span-3">
                <Input id="imap_user" name="imap_user" maxLength={255} autoComplete="off" defaultValue={m.imap_user ?? ""} />
              </FormField>
              <div className="sm:col-span-3">
                <PasswordField name="imap_password" label="Password" isSet={m.imap_password_set} />
              </div>
              <FormField label="Folder" htmlFor="imap_folder" className="sm:col-span-3">
                <Input id="imap_folder" name="imap_folder" maxLength={200} defaultValue={m.imap_folder} />
              </FormField>
            </div>
          </SectionCard>
          <div>
            <SubmitButton pendingText="Saving…">Save email settings</SubmitButton>
          </div>
        </ActionForm>

        <div className="space-y-6">
          <SectionCard title="Send a test email">
            <ActionForm action={testMailAction} className="space-y-2">
              <Input name="to" type="email" required placeholder="you@example.com" defaultValue={actor.email.includes("@") ? actor.email : ""} />
              <p className="mt-1.5 text-xs text-muted-foreground">Uses the saved SMTP settings. Save changes first.</p>
              <SubmitButton variant="outline" pendingText="Sending…">Send test email</SubmitButton>
            </ActionForm>
          </SectionCard>
          <SectionCard title="Mailbox polling">
            <KeyValues
              items={[
                ["Status", m.imap_enabled ? <ToneBadge tone="green">On</ToneBadge> : <ToneBadge>Off</ToneBadge>],
                ["Last poll", m.imap_last_poll_at ? formatDateTime(m.imap_last_poll_at, tz) : "Never"],
                ["Last error", m.imap_last_error ? <span className="prose-plain text-red-700 dark:text-red-300">{m.imap_last_error}</span> : "None"],
              ]}
            />
          </SectionCard>
          <SectionCard title="Outbox totals">
            <KeyValues items={OUTBOX_STATUSES.map((s) => [s[0].toUpperCase() + s.slice(1), counts[s] ?? 0])} />
          </SectionCard>
        </div>
      </div>

      <DataCard
        title="Outbox"
        description="The latest 200 messages"
        toolbar={
          <FilterBar>
            <FormSelect size="sm" name="status" defaultValue={status} className="w-40" aria-label="Status">
              <option value="">Any status</option>
              {OUTBOX_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s[0].toUpperCase() + s.slice(1)}
                </option>
              ))}
            </FormSelect>
          </FilterBar>
        }
        footer={<TableFooterBar total={outbox.length} entityName="messages" />}
      >
        {outbox.length === 0 ? (
          <EmptyState title="No messages">{status ? "No messages have this status." : "Nothing has been sent yet."}</EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Time</TableHead>
                <TableHead>To</TableHead>
                <TableHead>Subject</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Attempts</TableHead>
                <TableHead>Error</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {outbox.map((o) => (
                <TableRow key={o.id}>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                    <When value={o.created_at} timeZone={tz} />
                    {o.sent_at && <div>sent {formatDateTime(o.sent_at, tz)}</div>}
                  </TableCell>
                  <TableCell className="text-sm">{o.to_address}</TableCell>
                  <TableCell className="max-w-sm text-sm">{o.subject}</TableCell>
                  <TableCell>
                    <ToneBadge tone={STATUS_TONE[o.status] ?? "gray"}>{o.status}</ToneBadge>
                  </TableCell>
                  <TableCell className="text-center tabular-nums">{o.attempts}</TableCell>
                  <TableCell className="max-w-xs text-xs break-words text-red-700 dark:text-red-300">{o.last_error ?? ""}</TableCell>
                  <TableCell>
                    {o.status === "failed" && (
                      <ActionForm action={retryOutboxAction.bind(null, o.id)}>
                        <SubmitButton variant="outline" size="sm">Retry</SubmitButton>
                      </ActionForm>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DataCard>
    </>
  )
}
