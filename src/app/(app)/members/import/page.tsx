import Link from "next/link"
import { requireRole } from "@/lib/auth/session"
import { MEMBER_DATA_ROLES } from "@/lib/members/definitions"
import { PrivacyNotice } from "../privacy-notice"
import { ImportFlow } from "./import-flow"

export const metadata = { title: "Import members – Waste Records" }

export default async function ImportMembersPage() {
  await requireRole(...MEMBER_DATA_ROLES)
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-1">
        <Link href="/members" className="text-footnote text-link hover:underline">← Members</Link>
        <h1 className="text-title-1">Import members from Excel</h1>
        <p className="text-callout text-muted-foreground">For the initial member list (MEM-02). Each row is checked before anything is saved.</p>
      </div>
      <PrivacyNotice />
      <ImportFlow />
    </div>
  )
}
