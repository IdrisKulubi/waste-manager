import { eq } from "drizzle-orm"
import db from "@/db/drizzle"
import { site } from "@/db/schema"
import { isSiteBound } from "@/lib/auth/roles"
import { userForApi } from "@/lib/auth/session"
import { audit } from "@/lib/audit"
import { buildReport } from "@/lib/reports/build"
import { canRunReport, isReportCode, REPORT_PAGE_ROLES, reportFileName, resolveReportPeriod } from "@/lib/reports/definitions"
import { reportToXlsx } from "@/lib/reports/excel"
import { reportToPdf } from "@/lib/reports/pdf"

/**
 * GET /api/reports/R1?period=2026-12&format=pdf|xlsx[&notes=…]
 * Standard reports R1–R4 (RPT-01). Site-bound users get their own site only.
 * Every download is audited (RPT-04).
 */
export const dynamic = "force-dynamic"
export const runtime = "nodejs"
export const maxDuration = 60

const NOTES_MAX = 2000

export async function GET(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { user, response } = await userForApi(...REPORT_PAGE_ROLES)
  if (!user) return response
  const { code } = await params
  if (!isReportCode(code)) return Response.json({ error: "Unknown report" }, { status: 404 })
  if (!canRunReport(user.role, code)) return Response.json({ error: "Forbidden" }, { status: 403 })

  const sp = new URL(request.url).searchParams
  const format = sp.get("format") === "xlsx" ? "xlsx" : "pdf"
  const period = resolveReportPeriod(code, sp.get("period"))
  const notes = code === "R2" ? (sp.get("notes") ?? "").slice(0, NOTES_MAX) : null

  const siteId = isSiteBound(user.role) ? user.siteId : null
  const siteName = siteId ? ((await db.select({ name: site.name }).from(site).where(eq(site.id, siteId)))[0]?.name ?? null) : null

  const started = Date.now()
  const doc = await buildReport(code, period, { scope: { role: user.role, siteId: user.siteId }, siteId, siteName, generatedBy: `${user.fullName} (${user.username})`, notes })
  const body = format === "pdf" ? await reportToPdf(doc) : await reportToXlsx(doc)
  const ms = Date.now() - started

  await db.transaction(async (tx) => {
    await audit(tx, {
      user,
      action: "export",
      model: `report_${code}`,
      changes: { format, period: period.key, from: period.from, to: period.to, siteId, ms },
    })
  })

  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": format === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${reportFileName(code, period, format)}"`,
      "Cache-Control": "no-store",
    },
  })
}
