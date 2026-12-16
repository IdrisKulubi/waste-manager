"use client"

import { useState } from "react"
import { signIn } from "next-auth/react"
import { SpinnerGapIcon } from "@phosphor-icons/react"
import { Button } from "@/components/ui/button"
import { FormField, FormMessage, PasswordInput, TextInput } from "@/components/forms/form-field"

export function LoginForm({ callbackUrl }: { callbackUrl?: string }) {
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setPending(true)
    const form = new FormData(event.currentTarget)
    try {
      const result = await signIn("credentials", {
        identifier: String(form.get("identifier") ?? ""),
        password: String(form.get("password") ?? ""),
        redirect: false,
      })
      if (result?.error) {
        setError(
          result.code === "locked"
            ? "This account is locked for 15 minutes after too many wrong passwords. Try again later or ask your system administrator."
            : "The username, phone number or password is not correct."
        )
        setPending(false)
        return
      }
      // The proxy sends the person on: forced password change, or their home page.
      window.location.assign(callbackUrl ?? "/")
    } catch {
      setError("Could not reach the server. Check your connection and try again.")
      setPending(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      {error && <FormMessage tone="error">{error}</FormMessage>}

      <FormField id="identifier" label="Username or phone number">
        {(a11y) => (
          <TextInput
            {...a11y}
            name="identifier"
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            autoFocus
          />
        )}
      </FormField>

      <FormField id="password" label="Password">
        {(a11y) => <PasswordInput {...a11y} name="password" autoComplete="current-password" required />}
      </FormField>

      <Button type="submit" disabled={pending} className="h-11 sm:h-10 w-full rounded-md text-subhead font-medium">
        {pending && <SpinnerGapIcon className="size-5 animate-spin" aria-hidden />}
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  )
}
