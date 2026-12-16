import Link from "next/link"
import { Badge } from "@/components/ui/badge"
import { Breakdown, EmptyList, FilterBar, FilterDate, FilterSelect, ListHeader, Pagination, ResultBar, WeightTotals } from "@/components/records/list-parts"
import { isSiteBound, rolesForPath } from "@/lib/auth/roles"
import { requireRole } from "@/lib/auth/session"
import { formatDate, formatKg } from "@/lib/format"
import { PAGE_SIZE, toQueryString } from "@/lib/records/list-params"
import { RECORDING_ROLES } from "@/lib/records/rules"
import { formatRegistration } from "@/lib/reference/definitions"
import { LOAD_TYPE_LABELS, LOAD_TYPES, parseTripParams, tripParamsToQuery } from "@/lib/trips/definitions"
import { loadTripFilterOptions, loadTripPage } from "@/lib/trips/queries"
import { cn } from "@/lib/utils"

export const metadata = { title: "Truck trips – Waste Records" }

type Search = Promise<Record<string, string | string[] | undefined>>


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
  const canRecord = RECORDING_ROLES.includes(user.role)

  return (
    <div className="space-y-6">
      <ListHeader title="Truck trips" description="Every truck arrival, with where it came from and its load." newHref={canRecord ? "/trips/new" : undefined} newLabel="Record trip" />

      <FilterBar clearHref="/trips" filtered={filtered} showDeleted={isAdmin ? p.deleted : null}>
        <FilterDate label="From" name="from" value={p.from} />
        <FilterDate label="To" name="to" value={p.to} />
        {!isSiteBound(user.role) && <FilterSelect label="Destination" name="site" value={p.siteId} all="All sites" options={opts.sites} />}
        <FilterSelect label="Vehicle" name="vehicle" value={p.vehicleId} all="All vehicles" options={opts.vehicles} />
        <FilterSelect label="Came from" name="subcounty" value={p.subCountyId} all="All sub-counties" options={opts.subCounties} />
        <FilterSelect label="Load" name="load" value={p.loadType} all="All loads" options={LOAD_TYPES.map((t) => ({ value: t, label: LOAD_TYPE_LABELS[t] }))} />
      </FilterBar>

      {/* Totals over every matching trip, not just this page (deleted trips never count). */}
      <WeightTotals countLabel="Trips" totals={{ ...data.totals, count: data.totals.trips }} />

      <ResultBar
        matched={data.matched}
        noun={["trip", "trips"]}
        filtered={filtered}
        exportHref={data.totals.trips > 0 ? `/api/export/trips${toQueryString({ ...query, deleted: null })}` : null}
      />

      {data.rows.length === 0 ? (
        <EmptyList filtered={filtered} noun="truck trips" newHref={canRecord ? "/trips/new" : undefined} newLabel="Record a trip" />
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

      <Pagination page={p.page} pages={pages} basePath="/trips" query={query} />

      {data.totals.trips > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Breakdown title="By vehicle" column="Vehicle" countLabel="Trips" rows={data.byVehicle.map((r) => ({ key: r.label, label: r.label, count: r.trips, kg: r.kg }))} />
          <Breakdown title="By day" column="Date" countLabel="Trips" note={data.byDay.length === 31 ? "Latest 31 days shown" : undefined} rows={data.byDay.map((r) => ({ key: r.label, label: formatDate(r.label), count: r.trips, kg: r.kg }))} />
        </div>
      )}
    </div>
  )
}
