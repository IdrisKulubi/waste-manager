import { ShieldCheckIcon } from "@phosphor-icons/react/dist/ssr"
import { PRIVACY_NOTICE } from "@/lib/members/definitions"

/** §12.3 privacy notice, shown in the member register. */
export function PrivacyNotice() {
  return (
    <aside className="flex gap-3 rounded-xl border bg-muted/30 p-4 text-footnote text-muted-foreground">
      <ShieldCheckIcon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p>{PRIVACY_NOTICE}</p>
    </aside>
  )
}
