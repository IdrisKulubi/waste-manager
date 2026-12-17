import { redirect } from "next/navigation"
import { PasswordChangeForm } from "@/components/account/password-change-form"
import { signOutAction } from "@/lib/actions/account"
import { requireUser } from "@/lib/auth/session"

export const metadata = { title: "Choose a new password", robots: { index: false, follow: false } }

/** Forced password change after first login or an admin reset (ADM-05). */
export default async function ChangePasswordPage() {
  const user = await requireUser({ allowPasswordChangePending: true })
  // Token out of date (already changed elsewhere): refresh it instead of looping.
  if (!user.mustChangePassword) redirect("/api/session/refresh")

  return (
    <main className="grid min-h-svh place-items-center bg-background px-4 py-10">
      <div className="w-full max-w-sm space-y-6">
        <header className="space-y-1">
          <h1 className="text-title-2">Choose your own password</h1>
          <p className="text-callout text-muted-foreground">
            Hello {user.fullName}. You signed in with a temporary password. Choose a new one that only you know
            before you continue.
          </p>
        </header>
        <section className="rounded-xl border bg-card p-6 text-card-foreground">
          <PasswordChangeForm forced />
        </section>
        <form action={signOutAction} className="text-center">
          <button type="submit" className="text-callout text-link underline-offset-4 hover:underline">
            Sign out
          </button>
        </form>
      </div>
    </main>
  )
}
