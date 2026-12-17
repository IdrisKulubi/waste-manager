/**
 * Navigation per role (DESIGN.md §7). One list drives the desktop sidebar and the
 * mobile bottom tab bar, so both always show the same places.
 *
 * Only items the role may use are shown (ADM-04). Items whose page is not built yet
 * have `ready: false` and are hidden; flip it to true in the phase that builds them.
 */

import { APP_ROLES, type AppRole } from "./auth/roles"

export { APP_ROLES, ROLE_LABELS, type AppRole } from "./auth/roles"

/** Icon names; mapped to Phosphor icons in the client components. */
export type NavIcon =
  | "record"
  | "dashboard"
  | "trips"
  | "intake"
  | "disposal"
  | "sorting"
  | "sales"
  | "today"
  | "lists"
  | "members"
  | "deliveries"
  | "payments"
  | "reports"
  | "records"
  | "users"
  | "reference"
  | "audit"
  | "account"
  | "more"

export type NavSection = "Work" | "Insight" | "Admin"

export interface NavItem {
  key: string
  label: string
  href: string
  icon: NavIcon
  section: NavSection
  roles: readonly AppRole[]
  ready: boolean
}

const ALL = APP_ROLES

/** In order of importance; the mobile tab bar takes the first 4 for each role (§7.2). */
export const NAV_ITEMS: readonly NavItem[] = [
  { key: "record", label: "Record", href: "/record", icon: "record", section: "Work", roles: ["data_clerk", "mrf_supervisor"], ready: true },
  { key: "today", label: "Today", href: "/today", icon: "today", section: "Work", roles: ["mrf_supervisor"], ready: false },
  { key: "dashboard", label: "Dashboard", href: "/dashboard", icon: "dashboard", section: "Insight", roles: ["mrf_supervisor", "coop_admin", "county_officer", "sys_admin", "viewer"], ready: true },
  { key: "trips", label: "Truck trips", href: "/trips", icon: "trips", section: "Work", roles: ["data_clerk", "mrf_supervisor", "county_officer", "sys_admin"], ready: true },
  { key: "intake", label: "MRF intake", href: "/intake", icon: "intake", section: "Work", roles: ["data_clerk", "mrf_supervisor", "county_officer", "sys_admin"], ready: true },
  { key: "disposal", label: "Disposal", href: "/disposal", icon: "disposal", section: "Work", roles: ["data_clerk", "mrf_supervisor", "county_officer", "sys_admin"], ready: true },
  { key: "sorting", label: "Sorting", href: "/sorting", icon: "sorting", section: "Work", roles: ["data_clerk", "mrf_supervisor", "county_officer", "sys_admin"], ready: true },
  { key: "members", label: "Members", href: "/members", icon: "members", section: "Work", roles: ["coop_admin", "sys_admin"], ready: true },
  { key: "deliveries", label: "Deliveries", href: "/deliveries", icon: "deliveries", section: "Work", roles: ["coop_admin", "data_clerk", "mrf_supervisor", "county_officer", "sys_admin"], ready: true },
  { key: "payments", label: "Payments", href: "/payments", icon: "payments", section: "Work", roles: ["coop_admin", "sys_admin"], ready: true },
  { key: "sales", label: "Sales", href: "/sales", icon: "sales", section: "Work", roles: ["data_clerk", "mrf_supervisor", "county_officer", "coop_admin", "sys_admin"], ready: true },
  { key: "reports", label: "Reports", href: "/reports", icon: "reports", section: "Insight", roles: ["mrf_supervisor", "coop_admin", "county_officer", "viewer", "sys_admin"], ready: true },
  { key: "records", label: "All records", href: "/records", icon: "records", section: "Insight", roles: ["county_officer", "sys_admin"], ready: false },
  { key: "lists", label: "Lists", href: "/lists", icon: "lists", section: "Admin", roles: ["mrf_supervisor"], ready: false },
  { key: "users", label: "Users", href: "/admin/users", icon: "users", section: "Admin", roles: ["sys_admin"], ready: true },
  { key: "reference", label: "Reference lists", href: "/admin/reference", icon: "reference", section: "Admin", roles: ["sys_admin"], ready: true },
  { key: "audit", label: "Audit log", href: "/admin/audit", icon: "audit", section: "Admin", roles: ["sys_admin"], ready: true },
]

export const ACCOUNT_ITEM: NavItem = {
  key: "account", label: "Account", href: "/account", icon: "account", section: "Admin", roles: ALL, ready: true,
}

const MORE_ITEM: NavItem = {
  key: "more", label: "More", href: "/more", icon: "more", section: "Admin", roles: ALL, ready: true,
}

const MAX_TABS = 5

export function navItemsForRole(role: AppRole): NavItem[] {
  return NAV_ITEMS.filter((item) => item.ready && item.roles.includes(role))
}

/** Sidebar groups, in section order, skipping empty sections. */
export function sidebarSections(role: AppRole): { section: NavSection; items: NavItem[] }[] {
  const items = navItemsForRole(role)
  return (["Work", "Insight", "Admin"] as const)
    .map((section) => ({ section, items: items.filter((i) => i.section === section) }))
    .filter((group) => group.items.length > 0)
}

/** Mobile tab bar: up to 5 tabs; the last one is "More" (overflow + account). */
export function tabsForRole(role: AppRole): { tabs: NavItem[]; overflow: NavItem[] } {
  const items = navItemsForRole(role)
  const main = items.slice(0, MAX_TABS - 1)
  return { tabs: [...main, MORE_ITEM], overflow: items.slice(MAX_TABS - 1) }
}

/** True if `pathname` is the item's page or below it. */
export function isActivePath(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`)
}

/** Page title for the top bar, from the current path. */
export function titleForPath(pathname: string): string {
  const all = [...NAV_ITEMS, ACCOUNT_ITEM, MORE_ITEM]
  const match = all
    .filter((item) => isActivePath(pathname, item.href))
    .sort((a, b) => b.href.length - a.href.length)[0]
  return match?.label ?? "Waste Records"
}
