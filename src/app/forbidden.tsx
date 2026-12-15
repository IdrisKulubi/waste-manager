import Link from "next/link"

/** Shown with HTTP 403 when requireRole() refuses a page (ADM-04). */
export default function Forbidden() {
  return (
    <div className="mx-auto max-w-md space-y-3 py-16 text-center">
      <p className="text-footnote font-medium tracking-wide text-muted-foreground uppercase">403</p>
      <h2 className="text-title-2">You don’t have access to this page</h2>
      <p className="text-callout text-muted-foreground">
        Your role does not include this page. If you need it, ask your system administrator.
      </p>
      <Link href="/" className="inline-block text-callout font-medium text-primary underline-offset-4 hover:underline">
        Go to your home page
      </Link>
    </div>
  )
}
