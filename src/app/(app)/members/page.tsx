import Link from "next/link"
import { UploadSimpleIcon } from "@phosphor-icons/react/dist/ssr"
import { EmptyList, FilterBar, FilterSelect, ListHeader, Pagination, ResultBar, Stat } from "@/components/records/list-parts"
import { Badge } from "@/components/ui/badge"
import { buttonVariants } from "@/components/ui/button"
import { requireRole } from "@/lib/auth/session"
import { formatDate } from "@/lib/format"
import { MEMBER_DATA_ROLES, MEMBER_STATUS_LABELS, MEMBER_STATUSES, memberParamsToQuery, parseMemberParams, SEX_LABELS } from "@/lib/members/definitions"
import { loadMemberPage, loadMemberRefs } from "@/lib/members/queries"
import { PAGE_SIZE, toQueryString } from "@/lib/records/list-params"
import { cn } from "@/lib/utils"
import { PrivacyNotice } from "./privacy-notice"

export const metadata = { title: "Members – Waste Records" }

type Search = Promise<Record<string, string | string[] | undefined>>

/** MEM-03: the member register. Cooperative and system administrators only (§12.3). */
export default async function MembersPage({ searchParams }: { searchParams: Search }) {
  await requireRole(...MEMBER_DATA_ROLES)
  const p = parseMemberParams(await searchParams)
  const [data, refs] = await Promise.all([loadMemberPage(p), loadMemberRefs()])
  const query = memberParamsToQuery(p)
  const pages = Math.max(1, Math.ceil(data.matched / PAGE_SIZE))
  const filtered = Object.values(query).some(Boolean)
  const t = data.totals

  return (
    <div className="space-y-6">
      <ListHeader title="Members" description="The cooperative's member register." newHref="/members/new" newLabel="Add member" />
      <div className="-mt-3 flex flex-wrap gap-2">
        <Link href="/members/import" className={cn(buttonVariants({ variant: "outline", size: "sm" }), "gap-1.5")}>
          <UploadSimpleIcon className="size-4" aria-hidden="true" />
          Import from Excel
        </Link>
      </div>
      <PrivacyNotice />

      <form className="flex flex-wrap items-end gap-3 rounded-xl border bg-card p-3" action="/members">
        <label className="min-w-56 flex-1 space-y-1">
          <span className="text-footnote font-medium">Search</span>
          <input
            name="q"
            type="search"
            defaultValue={p.q}
            placeholder="Name, member no., ID or phone"
            className="h-11 w-full rounded-md border border-input bg-card px-3 text-callout outline-none focus-visible:ring-3 focus-visible:ring-ring/30 sm:h-10"
          />
        </label>
        {p.status && <input type="hidden" name="status" value={p.status} />}
        {p.siteId && <input type="hidden" name="site" value={p.siteId} />}
        {p.subCountyId && <input type="hidden" name="subcounty" value={p.subCountyId} />}
        {p.consent && <input type="hidden" name="consent" value={p.consent} />}
        <button className={cn(buttonVariants({ variant: "outline" }), "h-11 sm:h-10")}>Search</button>
      </form>

      <FilterBar clearHref="/members" filtered={filtered} showDeleted={null}>
        {p.q && <input type="hidden" name="q" value={p.q} />}
        <FilterSelect label="Status" name="status" value={p.status} all="Any status" options={MEMBER_STATUSES.map((s) => ({ value: s, label: MEMBER_STATUS_LABELS[s] }))} />
        <FilterSelect label="Main site" name="site" value={p.siteId} all="All sites" options={refs.sites} />
        <FilterSelect label="Sub-county" name="subcounty" value={p.subCountyId} all="All sub-counties" options={refs.subCounties} />
        <FilterSelect label="Consent" name="consent" value={p.consent} all="Any" options={[{ value: "yes", label: "Recorded" }, { value: "no", label: "Not recorded" }]} />
      </FilterBar>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Members" value={t.total.toLocaleString("en-KE")} sub="in the register" />
        <Stat label="Active" value={t.active.toLocaleString("en-KE")} />
        <Stat label="Active women" value={t.women.toLocaleString("en-KE")} />
        <Stat label="Active, no consent" value={t.noConsent.toLocaleString("en-KE")} sub="can't receive deliveries" />
      </div>

      <ResultBar matched={data.matched} noun={["member", "members"]} filtered={filtered} exportHref={data.matched > 0 ? `/api/export/members${toQueryString(query)}` : null} />

      {data.rows.length === 0 ? (
        <EmptyList filtered={filtered} noun="members" newHref="/members/new" newLabel="Add a member" />
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full text-callout">
            <thead className="border-b bg-muted/40 text-left text-footnote text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">No.</th>
                <th className="px-4 py-2.5 font-medium">Name</th>
                <th className="hidden px-4 py-2.5 font-medium md:table-cell">Phone</th>
                <th className="hidden px-4 py-2.5 font-medium lg:table-cell">Sex · age</th>
                <th className="hidden px-4 py-2.5 font-medium sm:table-cell">Main site</th>
                <th className="hidden px-4 py-2.5 font-medium lg:table-cell">Joined</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {data.rows.map((r) => (
                <tr key={r.id} className="relative hover:bg-muted/50">
                  <td className="px-4 py-2.5 whitespace-nowrap tabular-nums">
                    <Link href={`/members/${r.id}`} className="after:absolute after:inset-0">{r.memberNo}</Link>
                  </td>
                  <td className="px-4 py-2.5 font-medium">{r.fullName}</td>
                  <td className="hidden px-4 py-2.5 tabular-nums md:table-cell">{r.phone ?? "–"}</td>
                  <td className="hidden px-4 py-2.5 lg:table-cell">{SEX_LABELS[r.sex]} · {r.ageBand}</td>
                  <td className="hidden px-4 py-2.5 sm:table-cell">{r.mainSiteName}</td>
                  <td className="hidden px-4 py-2.5 lg:table-cell">{formatDate(r.dateJoined)}</td>
                  <td className="px-4 py-2.5">
                    <span className="flex flex-wrap gap-1">
                      {r.status === "active" ? <Badge variant="secondary">Active</Badge> : <Badge variant="outline">{MEMBER_STATUS_LABELS[r.status]}</Badge>}
                      {!r.consentGiven && r.status === "active" && <Badge variant="outline" className="border-warning text-warning">No consent</Badge>}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={p.page} pages={pages} basePath="/members" query={query} />
    </div>
  )
}
