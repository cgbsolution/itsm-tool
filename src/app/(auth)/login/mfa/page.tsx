import { redirect } from "next/navigation"
import { ActionForm, SubmitButton } from "@/components/client"
import { mfaAction, logoutAction } from "../../actions"
import { getSession } from "@/lib/auth/session"
import { Input } from "@/components/ui/input"

export const metadata = { title: "Two-step sign-in" }

export default async function MfaPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const s = await getSession()
  if (!s) redirect("/login")
  if (!s.mfaPending) redirect("/")
  const { next } = await searchParams
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight">Two-step sign-in</h1>
      <p className="text-sm text-muted-foreground">Enter the 6-digit code from your authenticator app, or a recovery code.</p>
      <ActionForm action={mfaAction} className="space-y-5">
        <input type="hidden" name="next" value={next ?? "/"} />
        <Input name="code" inputMode="numeric" autoComplete="one-time-code" required autoFocus className="text-center text-lg tracking-widest" placeholder="123456" />
        <SubmitButton className="w-full">Verify</SubmitButton>
      </ActionForm>
      <form action={logoutAction}>
        <SubmitButton variant="link" size="sm" className="h-auto p-0 text-muted-foreground">Cancel and sign out</SubmitButton>
      </form>
    </>
  )
}
