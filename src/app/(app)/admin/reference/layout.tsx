import { requireRole } from "@/lib/auth/session"
import { ReferenceTabs } from "./reference-tabs"

/** Reference lists (ADM-06): system administrator only. */
export default async function ReferenceLayout({ children }: { children: React.ReactNode }) {
  await requireRole("sys_admin")
  return (
    <div className="space-y-6">
      <ReferenceTabs />
      {children}
    </div>
  )
}
