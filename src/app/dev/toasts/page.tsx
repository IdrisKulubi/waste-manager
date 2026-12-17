import { notFound } from "next/navigation"
import { ToastDemo } from "./toast-demo"

export const metadata = { title: "Toasts (dev)", robots: { index: false, follow: false } }

/** Development-only showcase of the toast variants (DESIGN.md §11.1). 404 in production. */
export default function DevToastsPage() {
  if (process.env.NODE_ENV === "production") notFound()
  return (
    <main className="mx-auto max-w-2xl space-y-6 p-6">
      <div className="space-y-1">
        <h1 className="text-title-1">Toasts</h1>
        <p className="text-callout text-muted-foreground">Development only. Click to show each variant.</p>
      </div>
      <ToastDemo />
    </main>
  )
}
