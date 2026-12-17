/**
 * Roles and what each may open (requirements §3, §3.1; ADM-03, ADM-04).
 * Pure module: safe to import from client components, the proxy and tests.
 */

export const APP_ROLES = [
  "sys_admin",
  "county_officer",
  "mrf_supervisor",
  "data_clerk",
  "coop_admin",
  "viewer",
] as const
export type AppRole = (typeof APP_ROLES)[number]

export function isAppRole(value: unknown): value is AppRole {
  return typeof value === "string" && (APP_ROLES as readonly string[]).includes(value)
}

export const ROLE_LABELS: Record<AppRole, string> = {
  sys_admin: "System administrator",
  county_officer: "County officer",
  mrf_supervisor: "MRF supervisor",
  data_clerk: "Data clerk",
  coop_admin: "Cooperative admin",
  viewer: "Viewer",
}

/** Site-bound roles must have exactly one site; others must have none (ADM-03). */
export const SITE_BOUND_ROLES: readonly AppRole[] = ["mrf_supervisor", "data_clerk"]

export function isSiteBound(role: AppRole): boolean {
  return SITE_BOUND_ROLES.includes(role)
}

const ALL: readonly AppRole[] = APP_ROLES

/**
 * Who may open which area. Longest matching prefix wins.
 * Every page also checks on the server with requireRole(); this table is the
 * single source both use, so menus and server checks cannot drift apart.
 */
export const ROUTE_ACCESS: ReadonlyArray<{ prefix: string; roles: readonly AppRole[] }> = [
  { prefix: "/account", roles: ALL },
  { prefix: "/more", roles: ALL },
  { prefix: "/change-password", roles: ALL },
  { prefix: "/dashboard", roles: ["sys_admin", "county_officer", "mrf_supervisor", "coop_admin", "viewer"] },
  // §3.1: County dashboard for the County and the site supervisor; cooperative dashboard for the cooperative (County officers and viewers: aggregates only).
  { prefix: "/dashboard/cooperative", roles: ["sys_admin", "county_officer", "coop_admin", "viewer"] },
  // §3.1 "Reports": which report each role may run is in src/lib/reports/definitions.ts.
  { prefix: "/reports", roles: ["sys_admin", "county_officer", "mrf_supervisor", "coop_admin", "viewer"] },
  { prefix: "/record", roles: ["data_clerk", "mrf_supervisor", "sys_admin"] },
  { prefix: "/trips", roles: ["data_clerk", "mrf_supervisor", "county_officer", "sys_admin"] },
  { prefix: "/trips/new", roles: ["data_clerk", "mrf_supervisor", "sys_admin"] },
  { prefix: "/intake", roles: ["data_clerk", "mrf_supervisor", "county_officer", "sys_admin"] },
  { prefix: "/intake/new", roles: ["data_clerk", "mrf_supervisor", "sys_admin"] },
  { prefix: "/disposal", roles: ["data_clerk", "mrf_supervisor", "county_officer", "sys_admin"] },
  { prefix: "/disposal/new", roles: ["data_clerk", "mrf_supervisor", "sys_admin"] },
  { prefix: "/sorting", roles: ["data_clerk", "mrf_supervisor", "county_officer", "sys_admin"] },
  { prefix: "/sorting/new", roles: ["data_clerk", "mrf_supervisor", "sys_admin"] },
  { prefix: "/sales", roles: ["data_clerk", "mrf_supervisor", "county_officer", "coop_admin", "sys_admin"] },
  { prefix: "/sales/new", roles: ["data_clerk", "mrf_supervisor", "sys_admin"] },
  // Member personal data (§3.1, §12.3): cooperative and system administrators only.
  { prefix: "/members", roles: ["coop_admin", "sys_admin"] },
  { prefix: "/payments", roles: ["coop_admin", "sys_admin"] },
  { prefix: "/deliveries", roles: ["data_clerk", "mrf_supervisor", "county_officer", "coop_admin", "sys_admin"] },
  { prefix: "/deliveries/new", roles: ["data_clerk", "mrf_supervisor", "sys_admin"] },
  { prefix: "/admin", roles: ["sys_admin"] },
  { prefix: "/admin/users", roles: ["sys_admin"] },
  { prefix: "/admin/audit", roles: ["sys_admin"] },
  { prefix: "/admin/reference", roles: ["sys_admin"] },
]

/** Roles allowed for a path, or null if the path is not in the table. */
export function rolesForPath(pathname: string): readonly AppRole[] | null {
  const match = ROUTE_ACCESS.filter(
    (r) => pathname === r.prefix || pathname.startsWith(`${r.prefix}/`)
  ).sort((a, b) => b.prefix.length - a.prefix.length)[0]
  return match ? match.roles : null
}

/** True if `role` may open `pathname`. Unknown paths are allowed here and left to the page. */
export function canAccessPath(role: AppRole, pathname: string): boolean {
  const roles = rolesForPath(pathname)
  return roles === null || roles.includes(role)
}

/** Where each role lands after login. */
export function homeForRole(role: AppRole): string {
  return role === "data_clerk" ? "/record" : "/dashboard"
}
