import { ActionForm, SubmitButton } from "@/components/client"
import { setPasswordWithTokenAction } from "../../actions"
import { q1 } from "@/lib/db"
import { sha256Hex } from "@/lib/crypto"
import { Input } from "@/components/ui/input"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"

export const metadata = { title: "Set password" }

export default async function SetPasswordPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const row = await q1<{ purpose: string }>(
    "select purpose from auth_tokens where token_hash = $1 and used_at is null and expires_at > now()",
    [sha256Hex(token)]
  )
  if (!row) {
    return <p className="text-center text-sm text-foreground/80">This link has expired or was already used. Ask for a new one.</p>
  }
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">{row.purpose === "invite" ? "Welcome — choose a password" : "Choose a new password"}</h1>
      <ActionForm action={setPasswordWithTokenAction.bind(null, token)} className="space-y-5">
        <Field>
          <FieldLabel htmlFor="password">New password</FieldLabel>
          <Input id="password" name="password" type="password" autoComplete="new-password" required />
          <FieldDescription>At least 10 characters. Mix letters with numbers or symbols, or use a long passphrase.</FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor="confirm">Repeat it</FieldLabel>
          <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
        </Field>
        <SubmitButton className="w-full">Set password</SubmitButton>
      </ActionForm>
    </>
  )
}
