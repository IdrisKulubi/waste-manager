import { describe, expect, it } from "vitest"
import { PgDialect, pgTable, uuid } from "drizzle-orm/pg-core"
import { APP_ROLES, canAccessPath, homeForRole, type AppRole } from "@/lib/auth/roles"
import { siteScope } from "@/lib/auth/site-scope"
import { navItemsForRole, tabsForRole } from "@/lib/nav"

/** Expected access, role × URL (ADM-04). true = allowed, false = 403. */
const MATRIX: Record<string, Record<AppRole, boolean>> = {
  "/admin/users": { sys_admin: true, county_officer: false, mrf_supervisor: false, data_clerk: false, coop_admin: false, viewer: false },
  "/admin/users/new": { sys_admin: true, county_officer: false, mrf_supervisor: false, data_clerk: false, coop_admin: false, viewer: false },
  "/admin/audit": { sys_admin: true, county_officer: false, mrf_supervisor: false, data_clerk: false, coop_admin: false, viewer: false },
  "/admin/reference": { sys_admin: true, county_officer: false, mrf_supervisor: false, data_clerk: false, coop_admin: false, viewer: false },
  "/admin/reference/sites": { sys_admin: true, county_officer: false, mrf_supervisor: false, data_clerk: false, coop_admin: false, viewer: false },
  "/dashboard": { sys_admin: true, county_officer: true, mrf_supervisor: true, data_clerk: false, coop_admin: true, viewer: true },
  "/dashboard/cooperative": { sys_admin: true, county_officer: true, mrf_supervisor: false, data_clerk: false, coop_admin: true, viewer: true },
  "/record": { sys_admin: true, county_officer: false, mrf_supervisor: true, data_clerk: true, coop_admin: false, viewer: false },
  "/account": { sys_admin: true, county_officer: true, mrf_supervisor: true, data_clerk: true, coop_admin: true, viewer: true },
}

describe("page access per role (ADM-04)", () => {
  for (const [path, expected] of Object.entries(MATRIX)) {
    for (const role of APP_ROLES) {
      it(`${role} ${expected[role] ? "can" : "cannot"} open ${path}`, () => {
        expect(canAccessPath(role, path)).toBe(expected[role])
      })
    }
  }

  it("menus only list pages the role can open", () => {
    for (const role of APP_ROLES) {
      for (const item of navItemsForRole(role)) {
        expect(canAccessPath(role, item.href), `${role} → ${item.href}`).toBe(true)
      }
    }
  })

  it("every role's home page is one it can open", () => {
    for (const role of APP_ROLES) expect(canAccessPath(role, homeForRole(role))).toBe(true)
  })

  it("a data clerk sees only clerk menus", () => {
    const keys = tabsForRole("data_clerk").tabs.map((t) => t.key)
    expect(keys).toContain("record")
    expect(keys).not.toContain("users")
    expect(keys).not.toContain("audit")
    expect(keys).not.toContain("dashboard")
  })
})

describe("siteScope", () => {
  const record = pgTable("record", { siteId: uuid("site_id") })
  const dialect = new PgDialect()
  const render = (s: ReturnType<typeof siteScope>) => (s ? dialect.sqlToQuery(s) : undefined)

  it("does not limit roles that see every site", () => {
    expect(siteScope({ role: "county_officer", siteId: null }, record.siteId)).toBeUndefined()
    expect(siteScope({ role: "sys_admin", siteId: null }, record.siteId)).toBeUndefined()
  })

  it("limits site-bound roles to their own site", () => {
    const q = render(siteScope({ role: "data_clerk", siteId: "site-1" }, record.siteId))
    expect(q?.sql).toBe('"record"."site_id" = $1')
    expect(q?.params).toEqual(["site-1"])
  })

  it("shows nothing to a site-bound user with no site (fails closed)", () => {
    expect(render(siteScope({ role: "mrf_supervisor", siteId: null }, record.siteId))?.sql).toBe("false")
  })
})
