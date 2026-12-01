import { redirect } from "next/navigation"
import { ActionForm, SubmitButton } from "@/components/client"
import { changePasswordAction, logoutAction } from "../../actions"
import { getSession } from "@/lib/auth/session"
import { Input } from "@/components/ui/input"
import { Field, FieldLabel } from "@/components/ui/field"

export const metadata = { title: "Change password" }

export default async function ChangePasswordPage() {
  const s = await getSession()
  if (!s) redirect("/login")
  if (s.mfaPending) redirect("/login/mfa")
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">Change your password</h1>
      {s.actor.mustChangePassword && <p className="text-sm text-muted-foreground">You need to choose a new password before you continue.</p>}
      <ActionForm action={changePasswordAction} className="space-y-5">
        <Field>
          <FieldLabel htmlFor="current">Current password</FieldLabel>
          <Input id="current" name="current" type="password" autoComplete="current-password" required />
        </Field>
        <Field>
          <FieldLabel htmlFor="password">New password</FieldLabel>
          <Input id="password" name="password" type="password" autoComplete="new-password" required />
        </Field>
        <Field>
          <FieldLabel htmlFor="confirm">Repeat new password</FieldLabel>
          <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
        </Field>
        <SubmitButton className="w-full">Change password</SubmitButton>
      </ActionForm>
      <form action={logoutAction}>
        <SubmitButton variant="link" size="sm" className="h-auto p-0 text-muted-foreground">Sign out</SubmitButton>
      </form>
    </>
  )
}
