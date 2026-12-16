import Link from "next/link"
import { DownloadSimpleIcon, PlusIcon } from "@phosphor-icons/react/dist/ssr"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { isSiteBound, rolesForPath } from "@/lib/auth/roles"
import { requireRole } from "@/lib/auth/session"
import { formatDate, formatKg, formatPct } from "@/lib/format"
import { ratio } from "@/lib/decimal"
import { PAGE_SIZE, toQueryString } from "@/lib/records/list-params"
import { RECORDING_ROLES } from "@/lib/records/rules"
import { formatRegistration } from "@/lib/reference/definitions"
import { LOAD_TYPE_LABELS, LOAD_TYPES, parseTripParams, tripParamsToQuery } from "@/lib/trips/definitions"
import { loadTripFilterOptions, loadTripPage } from "@/lib/trips/queries"
import { cn } from "@/lib/utils"

export const metadata = { title: "Truck trips – Waste Records" }

type Search = Promise<Record<string, string | string[] | undefined>>

const control =
  "h-11 w-full min-w-0 rounded-md border border-input bg-card px-3 text-body outline-none hover:border-border-strong focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/30 sm:h-10 sm:text-callout"

/** TRK-02 list with URL filters, totals over every matching trip (TRK-04) and export (RPT-02). */
export default async function TripsPage({ searchParams }: { searchParams: Search }) {
  const user = await requireRole(...rolesForPath("/trips")!)
  const p = parseTripParams(await searchParams)
  const isAdmin = user.role === "sys_admin"
  if (!isAdmin) p.deleted = false
  const [data, opts] = await Promise.all([loadTripPage(user, p), loadTripFilterOptions()])

  const query = tripParamsToQuery(p)
  const pages = Math.max(1, Math.ceil(data.matched / PAGE_SIZE))
  const filtered = Object.values({ ...query, deleted: null }).some(Boolean)
  const estimatedShare = ratio(data.totals.estimatedKg, data.totals.kg)
  const canRecord = RECORDING_ROLES.includes(user.role)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-title-1">Truck trips</h1>
          <p className="text-callout text-muted-foreground">Every truck arrival, with where it came from and its load.</p>
        </div>
        {canRecord && (
          <Link href="/trips/new" className={cn(buttonVariants(), "h-11 gap-2 sm:h-10")}>
            <PlusIcon className="size-4" aria-hidden="true" />
            Record trip
          </Link>
        )}
      </div>

      <form method="get" className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2 lg:grid-cols-[repeat(6,minmax(0,1fr))_auto]">
        <label className="space-y-1">
          <span className="text-footnote text-muted-foreground">From</span>
          <input type="date" name="from" defaultValue={p.from ?? ""} className={control} />
        </label>
        <label className="space-y-1">
          <span className="text-footnote text-muted-foreground">To</span>
          <input type="date" name="to" defaultValue={p.to ?? ""} className={control} />
        </label>
        {!isSiteBound(user.role) && (
          <label className="space-y-1">
            <span className="text-footnote text-muted-foreground">Destination</span>
            <select name="site" defaultValue={p.siteId ?? ""} className={control}>
              <option value="">All sites</option>
              {opts.sites.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </label>
        )}
        <label className="space-y-1">
          <span className="text-footnote text-muted-foreground">Vehicle</span>
          <select name="vehicle" defaultValue={p.vehicleId ?? ""} className={control}>
            <option value="">All vehicles</option>
            {opts.vehicles.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-footnote text-muted-foreground">Came from</span>
          <select name="subcounty" defaultValue={p.subCountyId ?? ""} className={control}>
            <option value="">All sub-counties</option>
            {opts.subCounties.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="text-footnote text-muted-foreground">Load</span>
          <select name="load" defaultValue={p.loadType ?? ""} className={control}>
            <option value="">All loads</option>
            {LOAD_TYPES.map((t) => (
              <option key={t} value={t}>{LOAD_TYPE_LABELS[t]}</option>
            ))}
          </select>
        </label>
        <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-1">
          <button type="submit" className={cn(buttonVariants({ variant: "outline" }), "h-11 flex-1 sm:h-10")}>Filter</button>
          {filtered && (
            <Link href="/trips" className={cn(buttonVariants({ variant: "ghost" }), "h-11 sm:h-10")}>Clear</Link>
          )}
        </div>
        {isAdmin && (
          <label className="flex items-center gap-2 text-footnote text-muted-foreground sm:col-span-2 lg:col-span-7">
            <input type="checkbox" name="deleted" value="1" defaultChecked={p.deleted} className="size-4" />
            Show deleted trips too
          </label>
        )}
      </form>

      {/* Totals over every matching trip, not just this page (deleted trips never count). */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Trips" value={data.totals.trips.toLocaleString("en-KE")} />
        <Stat label="Total weight" value={formatKg(data.totals.kg)} />
        <Stat label="Weighed" value={formatKg(data.totals.weighedKg)} />
        <Stat label="Estimated" value={formatKg(data.totals.estimatedKg)} sub={estimatedShare === null ? undefined : `${formatPct(estimatedShare)} of the total`} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-callout text-muted-foreground">
          {data.matched === 0 ? "No trips" : `${data.matched.toLocaleString("en-KE")} trip${data.matched === 1 ? "" : "s"}`}
          {filtered ? " match the filters" : ""}
        </p>
        {data.totals.trips > 0 && (
          <div className="flex gap-2">
            {(["xlsx", "csv"] as const).map((f) => (
              <a
                key={f}
                href={`/api/export/trips${toQueryString({ ...query, deleted: null, format: f })}`}
                className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")}
              >
                <DownloadSimpleIcon className="size-4" aria-hidden="true" />
                {f === "xlsx" ? "Excel" : "CSV"}
              </a>
            ))}
          </div>
        )}
      </div>

      {data.rows.length === 0 ? (
        <div className="rounded-xl border border-dashed p-10 text-center">
          <p className="text-callout text-muted-foreground">
            {filtered ? "No trips match these filters." : "No truck trips yet."}{" "}
            {canRecord && (
              <Link href="/trips/new" className="font-medium text-link hover:underline">Record a trip</Link>
            )}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border bg-card">
          {/* Phones: cards. md and up: a table. */}
          <ul className="divide-y md:hidden">
            {data.rows.map((t) => (
              <li key={t.id}>
                <Link href={`/trips/${t.id}`} className={cn("flex items-start justify-between gap-3 px-4 py-3 hover:bg-muted/50", t.isDeleted && "opacity-60")}>
                  <div className="min-w-0">
                    <p className="font-medium">{formatRegistration(t.registration)}</p>
                    <p className="truncate text-footnote text-muted-foreground">
                      {formatDate(t.tripDate)} {t.arrivalTime.slice(0, 5)} · {t.subCountyName} → {t.siteName}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-medium tabular-nums">{formatKg(t.weightKg)}</p>
                    <p className="text-footnote text-muted-foreground">{t.isDeleted ? "Deleted" : t.weightMethod === "estimated" ? "Estimated" : "Weighed"}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-callout">
              <thead className="border-b bg-muted/40 text-left text-footnote text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Date</th>
                  <th className="px-4 py-2.5 font-medium">Vehicle</th>
                  <th className="px-4 py-2.5 font-medium">Driver</th>
                  <th className="px-4 py-2.5 font-medium">Came from</th>
                  <th className="px-4 py-2.5 font-medium">Destination</th>
                  <th className="px-4 py-2.5 font-medium">Load</th>
                  <th className="px-4 py-2.5 text-right font-medium">Weight</th>
                  <th className="px-4 py-2.5 font-medium">Method</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.rows.map((t) => (
                  <tr key={t.id} className={cn("relative hover:bg-muted/50", t.isDeleted && "text-muted-foreground line-through decoration-muted-foreground/50")}>
                    <td className="px-4 py-2.5 whitespace-nowrap">
                      <Link href={`/trips/${t.id}`} className="after:absolute after:inset-0">
                        {formatDate(t.tripDate)} <span className="text-muted-foreground">{t.arrivalTime.slice(0, 5)}</span>
                      </Link>
                    </td>
                    <td className="px-4 py-2.5 font-medium whitespace-nowrap">{formatRegistration(t.registration)}</td>
                    <td className="px-4 py-2.5">{t.driverName ?? "–"}</td>
                    <td className="px-4 py-2.5">{t.wardName ? `${t.wardName}, ${t.subCountyName}` : t.subCountyName}</td>
                    <td className="px-4 py-2.5">{t.siteName}</td>
                    <td className="px-4 py-2.5">{LOAD_TYPE_LABELS[t.loadType]}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">{formatKg(t.weightKg)}</td>
                    <td className="px-4 py-2.5">
                      {t.isDeleted ? (
                        <Badge variant="destructive">Deleted</Badge>
                      ) : t.weightMethod === "estimated" ? (
                        <Badge variant="outline">Estimated</Badge>
                      ) : (
                        <span className="text-muted-foreground">Weighed</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t bg-muted/40 font-medium">
                <tr>
                  <td className="px-4 py-2.5" colSpan={6}>
                    Total, all {data.totals.trips.toLocaleString("en-KE")} matching trips
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums whitespace-nowrap">{formatKg(data.totals.kg)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {pages > 1 && (
        <nav className="flex items-center justify-between gap-3" aria-label="Pages">
          <PageLink disabled={p.page <= 1} href={`/trips${toQueryString({ ...query, page: p.page - 1 })}`}>Previous</PageLink>
          <span className="text-footnote text-muted-foreground">Page {p.page} of {pages}</span>
          <PageLink disabled={p.page >= pages} href={`/trips${toQueryString({ ...query, page: p.page + 1 })}`}>Next</PageLink>
        </nav>
      )}

      {data.totals.trips > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Breakdown title="By vehicle" rows={data.byVehicle.map((r) => ({ key: r.label, label: r.label, trips: r.trips, kg: r.kg }))} />
          <Breakdown title="By day" note={data.byDay.length === 31 ? "Latest 31 days shown" : undefined} rows={data.byDay.map((r) => ({ key: r.label, label: formatDate(r.label), trips: r.trips, kg: r.kg }))} />
        </div>
      )}
    </div>
  )
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <p className="text-footnote text-muted-foreground">{label}</p>
      <p className="mt-1 text-title-2 tabular-nums">{value}</p>
      {sub && <p className="text-footnote text-muted-foreground">{sub}</p>}
    </div>
  )
}

function Breakdown({ title, note, rows }: { title: string; note?: string; rows: { key: string; label: string; trips: number; kg: string }[] }) {
  return (
    <section className="rounded-xl border bg-card">
      <header className="flex items-baseline justify-between border-b px-4 py-3">
        <h2 className="text-title-3">{title}</h2>
        {note && <span className="text-footnote text-muted-foreground">{note}</span>}
      </header>
      <table className="w-full text-callout">
        <thead className="text-left text-footnote text-muted-foreground">
          <tr>
            <th className="px-4 py-2 font-medium">{title === "By vehicle" ? "Vehicle" : "Date"}</th>
            <th className="px-4 py-2 text-right font-medium">Trips</th>
            <th className="px-4 py-2 text-right font-medium">Weight</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((r) => (
            <tr key={r.key}>
              <td className="px-4 py-2">{r.label}</td>
              <td className="px-4 py-2 text-right tabular-nums">{r.trips}</td>
              <td className="px-4 py-2 text-right tabular-nums">{formatKg(r.kg)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

function PageLink({ href, disabled, children }: { href: string; disabled: boolean; children: React.ReactNode }) {
  return disabled ? (
    <span className={cn(buttonVariants({ variant: "outline", size: "sm" }), "pointer-events-none opacity-50")}>{children}</span>
  ) : (
    <Link href={href} className={buttonVariants({ variant: "outline", size: "sm" })}>{children}</Link>
  )
}
