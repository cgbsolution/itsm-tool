import Link from "next/link"
import { ActionForm, SubmitButton } from "@/components/client"
import { requestResetAction } from "../actions"
import { Input } from "@/components/ui/input"
import { FormField } from "@/components/common"

export const metadata = { title: "Reset password" }

export default function ResetPage() {
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">Reset your password</h1>
      <p className="text-sm text-muted-foreground">We will email you a link to set a new password.</p>
      <ActionForm action={requestResetAction} className="space-y-5">
        <FormField label="Email" htmlFor="email" required>
          <Input id="email" name="email" type="email" autoComplete="username" required autoFocus placeholder="you@example.com" />
        </FormField>
        <SubmitButton className="w-full">Send reset link</SubmitButton>
      </ActionForm>
      <p className="text-sm">
        <Link href="/login">Back to sign in</Link>
      </p>
    </>
  )
}
