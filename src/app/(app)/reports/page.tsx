import { FilePdfIcon, MicrosoftExcelLogoIcon } from "@phosphor-icons/react/dist/ssr"
import { buttonVariants } from "@/components/ui/button"
import { filterControl } from "@/components/records/list-parts"
import { isSiteBound } from "@/lib/auth/roles"
import { requireRole } from "@/lib/auth/session"
import { defaultPeriod, periodChoices, REPORT_PAGE_ROLES, REPORTS, reportsForRole, type ReportCode } from "@/lib/reports/definitions"
import { cn } from "@/lib/utils"

export const metadata = { title: "Reports – Waste Records" }

/**
 * RPT-01: the standard reports R1–R4 as PDF or Excel for a chosen month or quarter.
 * Plain GET forms: the browser downloads the file, no JavaScript needed.
 */
export default async function ReportsPage() {
  const user = await requireRole(...REPORT_PAGE_ROLES)
  const codes = reportsForRole(user.role)
  const months = periodChoices("month")
  const quarters = periodChoices("quarter")

  return (
    <div className="space-y-6">
      <section className="space-y-1">
        <h1 className="text-title-1">Reports</h1>
        <p className="text-callout text-muted-foreground">
          Choose a period and download a report as PDF or Excel.
          {isSiteBound(user.role) ? " Your reports cover your own site only." : ""} Every download is recorded in the audit log.
        </p>
      </section>

      <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-4">
        {codes.map((code) => (
          <li key={code}>
            <ReportCard code={code} months={months} quarters={quarters} />
          </li>
        ))}
      </ul>
    </div>
  )
}

function ReportCard({ code, months, quarters }: { code: ReportCode; months: ReturnType<typeof periodChoices>; quarters: ReturnType<typeof periodChoices> }) {
  const r = REPORTS[code]
  const allowsMonth = r.periods.includes("month")
  const allowsQuarter = r.periods.includes("quarter")
  const fallback = defaultPeriod(r.periods[0])
  const id = `period-${code}`

  return (
    <form action={`/api/reports/${code}`} method="get" className="flex h-full flex-col gap-4 rounded-xl border bg-card p-5">
      <div className="space-y-1">
        <p className="text-caption font-medium tracking-wide text-muted-foreground uppercase">
          {code} · for {r.audience}
        </p>
        <h2 className="text-title-3">{r.title}</h2>
        <p className="text-footnote text-muted-foreground">{r.summary}</p>
      </div>

      <div className="mt-auto space-y-3">
        <label htmlFor={id} className="block space-y-1.5">
          <span className="text-footnote font-medium">{allowsMonth && allowsQuarter ? "Month or quarter" : allowsMonth ? "Month" : "Quarter"}</span>
          <select id={id} name="period" defaultValue={fallback.key} className={cn(filterControl, "w-full")}>
            {allowsMonth && allowsQuarter ? (
              <>
                <optgroup label="Months">
                  {months.map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.label}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Quarters">
                  {quarters.map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.label}
                    </option>
                  ))}
                </optgroup>
              </>
            ) : (
              (allowsMonth ? months : quarters).map((p) => (
                <option key={p.key} value={p.key}>
                  {p.label}
                </option>
              ))
            )}
          </select>
        </label>

        {code === "R2" ? (
          <label htmlFor="notes-R2" className="block space-y-1.5">
            <span className="text-footnote font-medium">Notes for the report (optional)</span>
            <textarea id="notes-R2" name="notes" rows={3} maxLength={2000} className={cn(filterControl, "h-auto w-full py-2")} placeholder="e.g. weighbridge out of order 3–10 Nov; estimates used" />
          </label>
        ) : null}

        <div className="grid grid-cols-2 gap-2">
          <button type="submit" name="format" value="pdf" className={buttonVariants({ variant: "default" })}>
            <FilePdfIcon aria-hidden="true" /> PDF
          </button>
          <button type="submit" name="format" value="xlsx" className={buttonVariants({ variant: "outline" })}>
            <MicrosoftExcelLogoIcon aria-hidden="true" /> Excel
          </button>
        </div>
      </div>
    </form>
  )
}
