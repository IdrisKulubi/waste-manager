import Link from "next/link"
import { requireRole } from "@/lib/auth/session"
import { MEMBER_DATA_ROLES } from "@/lib/members/definitions"
import { loadMemberRefs } from "@/lib/members/queries"
import { todayNairobi } from "@/lib/time"
import { MemberForm } from "../member-form"
import { PrivacyNotice } from "../privacy-notice"

export const metadata = { title: "Add member – Waste Records" }

export default async function NewMemberPage() {
  await requireRole(...MEMBER_DATA_ROLES)
  const refs = await loadMemberRefs()
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-1">
        <Link href="/members" className="text-footnote text-link hover:underline">← Members</Link>
        <h1 className="text-title-1">Add member</h1>
        <p className="text-callout text-muted-foreground">The member number is given automatically.</p>
      </div>
      <PrivacyNotice />
      <MemberForm mode="create" defaults={{ status: "active" }} options={refs} today={todayNairobi()} />
    </div>
  )
}
