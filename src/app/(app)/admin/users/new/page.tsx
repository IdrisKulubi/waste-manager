import { createUser } from "@/lib/actions/users"
import { requireRole } from "@/lib/auth/session"
import { UserForm } from "../user-form"

export const metadata = { title: "Add user – Waste Records" }

export default async function NewUserPage() {
  await requireRole("sys_admin")

  return (
    <div className="max-w-xl space-y-4">
      <header>
        <h2 className="text-title-2">Add user</h2>
        <p className="text-callout text-muted-foreground">
          A temporary password is created for them. They must choose their own at first sign-in.
        </p>
      </header>
      <section className="rounded-xl border bg-card p-5 text-card-foreground">
        <UserForm action={createUser} mode="create" defaults={{ username: "", fullName: "", phone: "", email: "", role: "" }} />
      </section>
    </div>
  )
}
