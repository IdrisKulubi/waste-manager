"use client"

import { usePathname } from "next/navigation"
import { titleForPath } from "@/lib/nav"
import { AccountMenu, type AccountMenuUser } from "./account-menu"

/** Translucent top bar: page title + account menu (DESIGN §7.3). */
export function TopBar({ user, signOutAction }: { user: AccountMenuUser; signOutAction: () => Promise<void> }) {
  const pathname = usePathname()
  const title = titleForPath(pathname)

  return (
    <header className="material-bar sticky top-0 z-30 border-b pt-[env(safe-area-inset-top)]">
      <div className="flex h-14 items-center gap-3 px-4 lg:px-8">
        <span
          aria-hidden
          className="grid size-7 place-items-center rounded-md bg-primary text-[0.6875rem] font-bold text-primary-foreground lg:hidden"
        >
          WR
        </span>
        <h1 className="min-w-0 flex-1 truncate text-title-3 font-semibold">{title}</h1>
        <AccountMenu user={user} signOutAction={signOutAction} />
      </div>
    </header>
  )
}
