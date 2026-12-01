import Link from "next/link"
import { redirect } from "next/navigation"
import { Mail } from "lucide-react"
import { ActionForm, SubmitButton } from "@/components/client"
import { FormField } from "@/components/common"
import { PasswordInput } from "@/components/common/password-input"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { loginAction } from "../actions"
import { currentActor } from "@/lib/auth/session"
import { q } from "@/lib/db"

export const metadata = { title: "Sign in" }

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const [actor, oidc, { next }] = await Promise.all([
    currentActor(),
    q<{ id: string; name: string }>("select id, name from auth_providers where kind = 'oidc' and enabled order by name"),
    searchParams,
  ])
  if (actor) redirect("/")
  return (
    <>
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Sign in</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">Enter your email and password to continue.</p>
      </div>
      <ActionForm action={loginAction} className="space-y-5">
        <input type="hidden" name="next" value={next ?? "/"} />
        <FormField label="Email" htmlFor="email" required>
          <div className="relative">
            <Mail className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input id="email" name="email" type="email" autoComplete="username" required autoFocus placeholder="you@example.com" className="pl-10" />
          </div>
        </FormField>
        <FormField label="Password" htmlFor="password" required>
          <PasswordInput id="password" name="password" autoComplete="current-password" required placeholder="Enter your password" />
        </FormField>
        <div className="text-right text-sm">
          <Link href="/reset">Forgot your password?</Link>
        </div>
        <SubmitButton size="lg" className="w-full font-semibold" pendingText="Signing in…">
          Sign in
        </SubmitButton>
      </ActionForm>
      {oidc.length > 0 && (
        <div className="space-y-2 border-t pt-5">
          {oidc.map((p) => (
            <Button key={p.id} asChild variant="outline" className="w-full">
              <a href={`/api/auth/oidc/${p.id}/start?next=${encodeURIComponent(next ?? "/")}`}>Sign in with {p.name}</a>
            </Button>
          ))}
        </div>
      )}
      <p className="text-center text-sm text-muted-foreground">No account yet? Ask your IT administrator to invite you.</p>
    </>
  )
}
