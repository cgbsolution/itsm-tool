import Link from "next/link"
import { redirect } from "next/navigation"
import { ActionForm, SubmitButton } from "@/components/client"
import { confirmMfaAction, logoutAction } from "../../actions"
import { getSession } from "@/lib/auth/session"
import { pendingMfaSecret } from "@/lib/auth/mfa"
import { otpauthUrl } from "@/lib/auth/totp"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export const metadata = { title: "Set up two-step sign-in" }

export default async function MfaSetupPage() {
  const s = await getSession()
  if (!s) redirect("/login")
  if (s.mfaPending) redirect("/login/mfa")
  const secret = await pendingMfaSecret(s.actor.id)
  if (!secret) {
    return (
      <div className="text-center text-sm">
        <p>Two-step sign-in is on for your account.</p>
        <Button asChild className="mt-4"><Link href="/">Continue</Link></Button>
      </div>
    )
  }
  const url = otpauthUrl(secret, s.actor.email, s.actor.tenant.brandName)
  const grouped = secret.match(/.{1,4}/g)?.join(" ")
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">Set up two-step sign-in</h1>
      {s.actor.tenant.requireMfa && <p className="text-sm text-muted-foreground">Your organisation requires it.</p>}
      <ol className="list-decimal space-y-2 pl-5 text-sm text-foreground/80">
        <li>Open an authenticator app (Microsoft Authenticator, Google Authenticator, FreeOTP…).</li>
        <li>
          Add an account with this setup key (time-based):
          <div className="mt-1 rounded bg-muted px-2 py-1 text-center font-mono text-sm tracking-wider select-all">{grouped}</div>
          <a href={url} className="text-xs">or open it in an authenticator on this device</a>
        </li>
        <li>Enter the 6-digit code it shows.</li>
      </ol>
      <ActionForm action={confirmMfaAction} className="space-y-5">
        <Input name="code" inputMode="numeric" autoComplete="one-time-code" required className="text-center text-lg tracking-widest" placeholder="123456" />
        <SubmitButton className="w-full">Turn on</SubmitButton>
      </ActionForm>
      <div className="flex justify-between text-xs">
        <Link href="/">Continue to the app</Link>
        <form action={logoutAction}>
          <SubmitButton variant="link" size="sm" className="h-auto p-0 text-muted-foreground">Sign out</SubmitButton>
        </form>
      </div>
    </>
  )
}
