import { PRIVACY_NOTICE } from "@/lib/members/definitions"
import { LoginForm } from "./login-form"

export const metadata = { title: "Sign in – Waste Records" }

function safeCallback(value: string | string[] | undefined): string | undefined {
  const v = Array.isArray(value) ? value[0] : value
  return v && v.startsWith("/") && !v.startsWith("//") ? v : undefined
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  return (
    <main className="grid min-h-svh place-items-center bg-background px-4 py-10">
      <div className="w-full max-w-sm space-y-8">
        <header className="space-y-3 text-center">
          <span
            aria-hidden
            className="mx-auto grid size-12 place-items-center rounded-xl bg-primary text-title-3 font-bold text-primary-foreground"
          >
            WR
          </span>
          <div>
            <h1 className="text-title-1">Waste Records</h1>
            <p className="text-callout text-muted-foreground">Taita Taveta County</p>
          </div>
        </header>

        <section className="rounded-xl border bg-card p-6 text-card-foreground">
          <LoginForm callbackUrl={safeCallback(params.callbackUrl)} />
        </section>

        <p className="text-center text-footnote text-muted-foreground">
          Forgot your password or need an account? Ask your system administrator.
        </p>
        <p className="text-center text-footnote text-muted-foreground">
          <span className="font-medium">Privacy:</span> {PRIVACY_NOTICE}
        </p>
      </div>
    </main>
  )
}
