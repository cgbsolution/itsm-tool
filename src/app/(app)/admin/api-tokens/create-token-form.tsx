"use client"
/** Create-token form that shows the new token once, with a copy button. */
import { startTransition, useActionState, useEffect, useRef, useState } from "react"
import { createTokenAction, type CreateTokenState } from "./actions"
import { FormSelect } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Field, FieldLabel } from "@/components/ui/field"

export function CreateTokenForm({ users, selfId }: { users: { id: string; label: string }[]; selfId: string | null }) {
  const [state, dispatch, pending] = useActionState<CreateTokenState, FormData>(createTokenAction, null)
  const [copied, setCopied] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)
  useEffect(() => {
    if (state?.token) formRef.current?.reset()
  }, [state])
  return (
    <div className="space-y-3">
      {state?.token && (
        <div role="status" className="rounded-md bg-emerald-50 dark:bg-emerald-500/15 p-3 text-sm text-emerald-800 dark:text-emerald-300 ring-1 ring-emerald-200 dark:ring-emerald-500/30">
          <p className="font-medium">Token created. Copy it now: it will not be shown again.</p>
          <div className="mt-2 flex gap-2">
            <Input readOnly value={state.token} className="font-mono text-xs" aria-label="New API token" onFocus={(e) => e.currentTarget.select()} />
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                void navigator.clipboard?.writeText(state.token!).then(() => setCopied(true))
              }}
            >
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>
        </div>
      )}
      <form
        ref={formRef}
        inert={pending}
        className="grid gap-5 sm:grid-cols-4"
        onSubmit={(e) => {
          e.preventDefault()
          const fd = new FormData(e.currentTarget)
          setCopied(false)
          startTransition(() => dispatch(fd))
        }}
      >
        <Field className="sm:col-span-2">
            <FieldLabel htmlFor="token-name">
              Name <span className="text-red-600 dark:text-red-300">*</span>
            </FieldLabel>
            <Input id="token-name" name="name" required maxLength={100} placeholder="HR sync, monitoring…" />
          </Field>
          <Field>
            <FieldLabel htmlFor="token-user">
              Acts as
            </FieldLabel>
            <FormSelect id="token-user" name="userId" defaultValue={selfId ?? users[0]?.id ?? ""} required>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.id === selfId ? `Me (${u.label})` : u.label}
                </option>
              ))}
            </FormSelect>
          </Field>
          <Field>
            <FieldLabel htmlFor="token-expiry">
              Expires after (days)
            </FieldLabel>
            <Input id="token-expiry" name="expiresDays" type="number" min={1} max={3650} placeholder="Never" />
          </Field>
          <div className="sm:col-span-4">
            <Button type="submit" disabled={pending}>
              {pending ? "Creating…" : "Create token"}
            </Button>
          </div>
      </form>
      {state?.error && (
        <p role="alert" className="rounded-md bg-red-50 dark:bg-red-500/15 px-3 py-2 text-sm text-red-700 dark:text-red-300 ring-1 ring-red-200 dark:ring-red-500/30">
          {state.error}
        </p>
      )}
    </div>
  )
}
