"use client"

import { useActionState, useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { CheckCircleIcon, DownloadSimpleIcon, WarningCircleIcon } from "@phosphor-icons/react"
import { FormMessage } from "@/components/forms/form-field"
import { Button, buttonVariants } from "@/components/ui/button"
import { notify } from "@/components/ui/toast"
import { confirmMemberImport, previewMemberImport, type ImportState } from "@/lib/actions/members"
import { cn } from "@/lib/utils"

const MAX_BYTES = 900 * 1024

/** MEM-02 in two steps: check the file (nothing saved), then import the rows that passed. */
export function ImportFlow() {
  const router = useRouter()
  const [preview, checkFile, checking] = useActionState<ImportState | undefined, FormData>(previewMemberImport, undefined)
  const [done, importRows, importing] = useActionState<ImportState | undefined, FormData>(confirmMemberImport, undefined)

  useEffect(() => {
    if (done?.ok) {
      notify.success(done.message ?? "Members imported.")
      router.push("/members")
    }
  }, [done, router])

  const results = preview?.ok ? (preview.results ?? []) : []
  const bad = results.filter((r) => r.errors.length > 0)

  return (
    <div className="space-y-6">
      <section className="space-y-3 rounded-xl border bg-card p-4">
        <h2 className="text-title-3">1. Fill in the template</h2>
        <p className="text-callout text-muted-foreground">
          One member per row. The Lists sheet shows the sub-counties, sites and material codes the file can use. Keep the column names in row 1.
        </p>
        <a href="/api/members/template" className={cn(buttonVariants({ variant: "outline" }), "h-11 gap-1.5 sm:h-10")}>
          <DownloadSimpleIcon className="size-4" aria-hidden="true" />
          Download template (.xlsx)
        </a>
      </section>

      <section className="space-y-3 rounded-xl border bg-card p-4">
        <h2 className="text-title-3">2. Check the file</h2>
        <p className="text-callout text-muted-foreground">Nothing is saved at this step.</p>
        <form
          action={checkFile}
          onSubmit={(e) => {
            const f = (e.currentTarget.elements.namedItem("file") as HTMLInputElement).files?.[0]
            if (f && f.size > MAX_BYTES) {
              e.preventDefault()
              notify.error("The file is over 900 KB. Remove other sheets or split the list.")
            }
          }}
          className="flex flex-wrap items-center gap-3"
        >
          <input
            type="file"
            name="file"
            required
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            className="max-w-full text-callout file:mr-3 file:h-10 file:rounded-md file:border file:bg-card file:px-3 file:text-callout file:font-medium"
          />
          <Button type="submit" disabled={checking} className="h-11 sm:h-10">
            {checking ? "Checking…" : "Check file"}
          </Button>
        </form>
        {preview && !preview.ok && <FormMessage tone="error">{preview.message}</FormMessage>}
      </section>

      {preview?.ok && (
        <section className="space-y-4 rounded-xl border bg-card p-4">
          <h2 className="text-title-3">3. Import</h2>
          <div className="flex flex-wrap gap-4 text-callout">
            <span className="flex items-center gap-1.5">
              <CheckCircleIcon className="size-5 text-success" aria-hidden="true" />
              {preview.validCount} row{preview.validCount === 1 ? "" : "s"} ready
            </span>
            {bad.length > 0 && (
              <span className="flex items-center gap-1.5">
                <WarningCircleIcon className="size-5 text-destructive" aria-hidden="true" />
                {bad.length} row{bad.length === 1 ? "" : "s"} with errors (won&apos;t be imported)
              </span>
            )}
          </div>

          {bad.length > 0 && (
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-callout">
                <thead className="border-b bg-muted/40 text-left text-footnote text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 font-medium">Row</th>
                    <th className="px-3 py-2 font-medium">Name</th>
                    <th className="px-3 py-2 font-medium">What to fix</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {bad.map((r) => (
                    <tr key={r.row} className="align-top">
                      <td className="px-3 py-2 tabular-nums">{r.row}</td>
                      <td className="px-3 py-2">{r.name}</td>
                      <td className="px-3 py-2">
                        <ul className="list-disc space-y-0.5 pl-4 text-destructive">
                          {r.errors.map((e) => (
                            <li key={e}>{e}</li>
                          ))}
                        </ul>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {done && !done.ok && <FormMessage tone="error">{done.message}</FormMessage>}
          <form action={importRows} className="flex flex-wrap items-center gap-3">
            <input type="hidden" name="rowsJson" value={preview.rowsJson ?? "[]"} />
            <Button type="submit" disabled={importing || !preview.validCount} className="h-11 sm:h-10">
              {importing ? "Importing…" : `Import ${preview.validCount} member${preview.validCount === 1 ? "" : "s"}`}
            </Button>
            <span className="text-footnote text-muted-foreground">
              {bad.length > 0 ? "Or fix the rows in the file and check it again." : "Member numbers are given in row order."}
            </span>
          </form>
        </section>
      )}

      <Link href="/members" className="inline-block text-footnote text-link hover:underline">
        Back to members
      </Link>
    </div>
  )
}
