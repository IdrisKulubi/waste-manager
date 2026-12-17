import { expect, test } from "@playwright/test"

/**
 * Smoke test for a deployed server (P8): `npm run test:smoke` with E2E_BASE_URL set to
 * the HTTPS URL. Sign-in checks run only when E2E_USERNAME and E2E_PASSWORD are set
 * (use a demo account that can see the County dashboard, e.g. demo.county).
 * Locally (no E2E_BASE_URL) this file is skipped; e2e/smoke.spec.ts covers that.
 */
const deployed = !!process.env.E2E_BASE_URL
const username = process.env.E2E_USERNAME
const password = process.env.E2E_PASSWORD

test.describe("deployed server", () => {
  test.skip(!deployed, "Set E2E_BASE_URL to run against a deployed server.")

  test("health is ok with the database up, over HTTPS", async ({ request, baseURL }) => {
    expect(baseURL).toMatch(/^https:\/\//)
    const res = await request.get("/api/health")
    expect(res.status()).toBe(200)
    expect(await res.json()).toMatchObject({ status: "ok", database: "ok" })
  })

  test("security headers are sent", async ({ request }) => {
    const res = await request.get("/login")
    const h = res.headers()
    expect(h["strict-transport-security"]).toContain("max-age=")
    expect(h["content-security-policy"]).toContain("frame-ancestors 'none'")
    expect(h["x-content-type-options"]).toBe("nosniff")
    expect(h["x-frame-options"]).toBe("DENY")
  })

  test("signs in and shows the County dashboard", async ({ page }) => {
    test.skip(!username || !password, "Set E2E_USERNAME and E2E_PASSWORD to test sign-in.")
    await page.goto("/login?callbackUrl=%2Fdashboard")
    await page.getByLabel("Username or phone number").fill(username!)
    await page.getByLabel("Password", { exact: true }).fill(password!)
    await page.getByRole("button", { name: "Sign in" }).click()
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 20_000 })
    await expect(page.getByText("Received at MRF").first()).toBeVisible()

    const cookies = await page.context().cookies()
    const session = cookies.find((c) => c.name.includes("authjs.session-token"))
    expect(session?.secure).toBe(true)
    expect(session?.httpOnly).toBe(true)
  })
})
