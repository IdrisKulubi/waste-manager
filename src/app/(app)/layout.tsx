import type { Metadata } from "next"
import { AppSidebar } from "@/components/app-shell/app-sidebar"
import { BottomTabBar } from "@/components/app-shell/bottom-tab-bar"
import { TopBar } from "@/components/app-shell/top-bar"
import { signOutAction } from "@/lib/actions/account"
import { requireUser } from "@/lib/auth/session"
import { ACCOUNT_ITEM, ROLE_LABELS, sidebarSections, tabsForRole } from "@/lib/nav"

/**
 * Signed-in layout (DESIGN §7): sidebar on desktop, bottom tab bar on mobile,
 * translucent top bar on both. Every page under (app) requires an active user;
 * each page also checks its own role with requireRole().
 */
/** Signed-in pages hold personal data: never index them, even if a crawler gets in. */
export const metadata: Metadata = {
  robots: { index: false, follow: false, nocache: true },
  alternates: { canonical: null },
  openGraph: null,
}

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser()
  const { tabs, overflow } = tabsForRole(user.role)

  return (
    <div className="flex min-h-svh bg-background">
      <AppSidebar sections={sidebarSections(user.role)} account={ACCOUNT_ITEM} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar user={{ name: user.fullName, roleLabel: ROLE_LABELS[user.role] }} signOutAction={signOutAction} />
        {/* Bottom padding keeps content clear of the mobile tab bar. */}
        <main
          id="main"
          className="w-full min-w-0 flex-1 px-4 pt-4 pb-[calc(5rem+env(safe-area-inset-bottom))] lg:px-8 lg:pt-6 lg:pb-10"
        >
          {children}
        </main>
      </div>
      <BottomTabBar tabs={tabs} more={[...overflow, ACCOUNT_ITEM]} />
    </div>
  )
}
