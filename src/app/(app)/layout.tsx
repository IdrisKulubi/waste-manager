import { redirect } from "next/navigation"
import { auth, signOut } from "@/auth"
import { AppSidebar } from "@/components/app-shell/app-sidebar"
import { BottomTabBar } from "@/components/app-shell/bottom-tab-bar"
import { TopBar } from "@/components/app-shell/top-bar"
import { ACCOUNT_ITEM, ROLE_LABELS, sidebarSections, tabsForRole, toAppRole } from "@/lib/nav"

/**
 * Signed-in layout (DESIGN §7): sidebar on desktop, bottom tab bar on mobile,
 * translucent top bar on both. Every page under (app) requires a session.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user?.id) redirect("/login")

  const role = toAppRole(session.user.role)
  const name =
    [session.user.firstName, session.user.lastName].filter(Boolean).join(" ") ||
    session.user.name ||
    session.user.email ||
    "Signed in"
  const { tabs } = tabsForRole(role)

  async function signOutAction() {
    "use server"
    await signOut({ redirectTo: "/login" })
  }

  return (
    <div className="flex min-h-svh bg-background">
      <AppSidebar sections={sidebarSections(role)} account={ACCOUNT_ITEM} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar user={{ name, roleLabel: ROLE_LABELS[role] }} signOutAction={signOutAction} />
        {/* Bottom padding keeps content clear of the mobile tab bar. */}
        <main
          id="main"
          className="mx-auto w-full max-w-6xl flex-1 px-4 pt-4 pb-[calc(5rem+env(safe-area-inset-bottom))] lg:px-8 lg:pt-6 lg:pb-10"
        >
          {children}
        </main>
      </div>
      <BottomTabBar tabs={tabs} />
    </div>
  )
}
