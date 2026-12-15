import { PasswordChangeForm } from "@/components/account/password-change-form"
import { ROLE_LABELS } from "@/lib/auth/roles"
import { requireUser } from "@/lib/auth/session"

export const metadata = { title: "Account – Waste Records" }

export default async function AccountPage() {
  const user = await requireUser()

  return (
    <div className="max-w-2xl space-y-6">
      <section className="rounded-xl border bg-card p-5 text-card-foreground">
        <h2 className="text-title-3">Your account</h2>
        <dl className="mt-3 grid grid-cols-[7rem_1fr] gap-y-2 text-callout">
          <dt className="text-muted-foreground">Name</dt>
          <dd className="min-w-0 truncate">{user.fullName}</dd>
          <dt className="text-muted-foreground">Username</dt>
          <dd className="min-w-0 truncate">{user.username}</dd>
          <dt className="text-muted-foreground">Phone</dt>
          <dd>{user.phone ?? "–"}</dd>
          <dt className="text-muted-foreground">Role</dt>
          <dd>{ROLE_LABELS[user.role]}</dd>
        </dl>
        <p className="mt-3 text-footnote text-muted-foreground">
          To change your name, phone or role, ask your system administrator.
        </p>
      </section>

      <section className="rounded-xl border bg-card p-5 text-card-foreground">
        <h2 className="mb-4 text-title-3">Change password</h2>
        <PasswordChangeForm />
      </section>
    </div>
  )
}
