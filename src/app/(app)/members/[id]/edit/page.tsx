import Link from "next/link"
import { notFound } from "next/navigation"
import { requireRole } from "@/lib/auth/session"
import { MEMBER_DATA_ROLES } from "@/lib/members/definitions"
import { loadMember, loadMemberRefs } from "@/lib/members/queries"
import { isUuid } from "@/lib/records/page-helpers"
import { todayNairobi } from "@/lib/time"
import { MemberForm } from "../../member-form"

export const metadata = { title: "Change member – Waste Records" }

export default async function EditMemberPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  await requireRole(...MEMBER_DATA_ROLES)
  if (!isUuid(id)) notFound()
  const m = await loadMember(id)
  if (!m) notFound()
  const refs = await loadMemberRefs({ subCountyId: m.subCountyId, siteId: m.mainSiteId, materialIds: m.materials.map((x) => x.id) })
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-1">
        <Link href={`/members/${id}`} className="text-footnote text-link hover:underline">← {m.fullName}</Link>
        <h1 className="text-title-1">Change member {m.memberNo}</h1>
      </div>
      <MemberForm
        mode="edit"
        memberId={id}
        defaults={{
          fullName: m.fullName,
          nationalId: m.nationalId ?? "",
          phone: m.phone ?? "",
          sex: m.sex,
          ageBand: m.ageBand,
          disability: m.disability,
          subCountyId: m.subCountyId,
          mainSiteId: m.mainSiteId,
          materialIds: JSON.stringify(m.materials.map((x) => x.id)),
          dateJoined: m.dateJoined,
          status: m.status,
          consentGiven: m.consentGiven ? "yes" : "no",
          consentDate: m.consentDate ?? "",
          notes: m.notes ?? "",
        }}
        options={refs}
        today={todayNairobi()}
      />
    </div>
  )
}
