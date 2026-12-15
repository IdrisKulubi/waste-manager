import { auth } from "@/auth"
import { PasswordChangeForm } from "@/components/auth/PasswordChangeForm"
import { currentUserHasPassword } from "@/lib/actions/password.actions"
import { ROLE_LABELS, toAppRole } from "@/lib/nav"

export const metadata = { title: "Account – Waste Records" }

export default async function AccountPage() {
  const session = await auth()
  const hasPassword = await currentUserHasPassword()
  const role = toAppRole(session?.user?.role)

  return (
    <div className="max-w-2xl space-y-6">
      <section className="rounded-xl border bg-card p-5 text-card-foreground">
        <h2 className="text-title-3">Your account</h2>
        <dl className="mt-3 grid grid-cols-[8rem_1fr] gap-y-2 text-callout">
          <dt className="text-muted-foreground">Email</dt>
          <dd className="min-w-0 truncate">{session?.user?.email ?? "–"}</dd>
          <dt className="text-muted-foreground">Role</dt>
          <dd>{ROLE_LABELS[role]}</dd>
        </dl>
      </section>

      <PasswordChangeForm hasPassword={hasPassword} />
    </div>
  )
}
