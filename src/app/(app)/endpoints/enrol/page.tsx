import fs from "node:fs"
import path from "node:path"
import { requirePermission } from "@/lib/auth/session"
import { config } from "@/lib/config"
import { licenseStatus } from "@/lib/license"
import { q1 } from "@/lib/db"
import { listDeviceGroups, listEnrollmentTokens } from "@/lib/endpoints/queries"
import { ActionForm, SubmitButton } from "@/components/client"
import { FormSelect, PageHeader, SectionCard, ToneBadge, When } from "@/components/common"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatDateTime } from "@/lib/format"
import { installCommands } from "@/lib/endpoints/vocab"
import { CommandLine, TokenCreateForm } from "../client"
import { createTokenAction, revokeTokenAction } from "../actions"
import { Field, FieldLabel } from "@/components/ui/field"

export const metadata = { title: "Enrol devices" }

const TOKEN_TONE = { active: "green", revoked: "red", expired: "gray", used_up: "gray" } as const
const TOKEN_LABEL = { active: "Active", revoked: "Revoked", expired: "Expired", used_up: "Used up" } as const

export default async function EnrolPage() {
  const actor = await requirePermission("endpoint.manage")
  const tz = actor.tenant.timezone
  const [tokens, groups, license, count] = await Promise.all([
    listEnrollmentTokens(actor.tenantId),
    listDeviceGroups(actor.tenantId),
    licenseStatus(),
    q1<{ n: number }>("select count(*) as n from devices where tenant_id = $1 and status = 'active'", [actor.tenantId]),
  ])
  const server = config.appUrl()
  const placeholder = installCommands(server, "<token>")
  const hasAgent = {
    windows: fs.existsSync(path.join(process.cwd(), "agent", "windows", "itsm-agent.ps1")),
    linux: fs.existsSync(path.join(process.cwd(), "agent", "linux", "itsm-agent.py")),
  }
  const used = count?.n ?? 0

  return (
    <>
      <PageHeader
        back={{ href: "/endpoints", label: "Devices" }}
        title="Enrol devices"
        description={`${used} of ${license.maxDevices} licensed devices in use${license.mode !== "licensed" ? ` (${license.mode})` : ""}`}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard title="1. Create an enrolment token">
          <TokenCreateForm action={createTokenAction} serverUrl={server}>
            <Field>
              <FieldLabel htmlFor="tname">Name</FieldLabel>
              <Input id="tname" name="name" required minLength={2} maxLength={100} placeholder="e.g. Head office laptops, November rollout" />
            </Field>
            <div className="grid gap-5 sm:grid-cols-3">
              <Field>
                <FieldLabel htmlFor="tgroup">Device group</FieldLabel>
                <FormSelect id="tgroup" name="groupId" defaultValue={groups.find((g) => g.name === "Production")?.id ?? ""}>
                  <option value="">— No group —</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>{g.name} (ring {g.ring})</option>
                  ))}
                </FormSelect>
              </Field>
              <Field>
                <FieldLabel htmlFor="texp">Expires</FieldLabel>
                <Input id="texp" name="expiresAt" type="datetime-local" />
              </Field>
              <Field>
                <FieldLabel htmlFor="tmax">Max uses</FieldLabel>
                <Input id="tmax" name="maxUses" type="number" min={1} max={1000000} placeholder="Unlimited" />
              </Field>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">New devices join the chosen group. Times are in {tz}. Give each rollout its own token and revoke it when done.</p>
            <SubmitButton>Create token</SubmitButton>
          </TokenCreateForm>
        </SectionCard>

        <SectionCard title="2. Install the agent">
          <div className="space-y-4 text-sm">
            <div>
              <h3 className="mb-1 font-medium">Windows</h3>
              <p className="mb-2 text-foreground/80">
                {hasAgent.windows ? <a href="/api/agent/download/windows">Download itsm-agent.ps1</a> : <span className="text-muted-foreground">itsm-agent.ps1 (not in this build yet)</span>}{" "}
                while signed in here, copy it to the device, then run in an <strong>administrator</strong> PowerShell in that folder:
              </p>
              <CommandLine command={placeholder.windows} />
            </div>
            <div>
              <h3 className="mb-1 font-medium">Linux</h3>
              <p className="mb-2 text-foreground/80">
                {hasAgent.linux ? <a href="/api/agent/download/linux">Download itsm-agent.py</a> : <span className="text-muted-foreground">itsm-agent.py (not in this build yet)</span>}{" "}
                (needs Python 3), copy it to the device, then run in that folder:
              </p>
              <CommandLine command={placeholder.linux} />
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              The agent only makes outbound connections to {server}; nothing needs to reach the device. It enrols, sends an inventory and a patch scan,
              then checks in every minute. Replace &lt;token&gt; with a token from step 1; the commands are filled in for you when you create one.
            </p>
          </div>
        </SectionCard>
      </div>

      <SectionCard title="Enrolment tokens" bodyClassName="p-0">
        {tokens.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">No tokens yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Token</TableHead>
                  <TableHead>Group</TableHead>
                  <TableHead>Uses</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tokens.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell className="font-medium">{t.name}</TableCell>
                    <TableCell className="font-mono text-xs text-muted-foreground">{t.prefix}…</TableCell>
                    <TableCell className="text-foreground/80">{t.group_name ?? "—"}</TableCell>
                    <TableCell className="text-foreground/80">
                      {t.uses}
                      {t.max_uses !== null ? ` / ${t.max_uses}` : ""}
                    </TableCell>
                    <TableCell className="text-xs whitespace-nowrap text-muted-foreground">{t.expires_at ? formatDateTime(t.expires_at, tz) : "Never"}</TableCell>
                    <TableCell className="text-xs whitespace-nowrap text-muted-foreground">
                      <When value={t.created_at} timeZone={tz} />
                      {t.created_by_name ? ` by ${t.created_by_name}` : ""}
                    </TableCell>
                    <TableCell><ToneBadge tone={TOKEN_TONE[t.state]}>{TOKEN_LABEL[t.state]}</ToneBadge></TableCell>
                    <TableCell className="text-right">
                      {!t.revoked_at && (
                        <ActionForm action={revokeTokenAction.bind(null, t.id)} confirm={`Revoke "${t.name}"? Devices already enrolled keep working.`}>
                          <SubmitButton variant="outline" size="sm">Revoke</SubmitButton>
                        </ActionForm>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </SectionCard>
    </>
  )
}
