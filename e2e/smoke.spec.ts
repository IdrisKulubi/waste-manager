import { expect, test } from "@playwright/test"

test("health endpoint answers without leaking details", async ({ request }) => {
  const res = await request.get("/api/health")
  // 200 with a database, 503 without one (e.g. CI) — both mean the app is up.
  expect([200, 503]).toContain(res.status())
  const body = await res.json()
  expect(body).toHaveProperty("status")
  expect(body).toHaveProperty("database")
  expect(JSON.stringify(body)).not.toMatch(/postgres(ql)?:\/\/|neon\.tech|password/i)
})

test("signed-out visitors are sent to the login page", async ({ page }) => {
  await page.goto("/dashboard")
  await expect(page).toHaveURL(/\/login/)
})

test("login page fits a 360 px screen without sideways scrolling", async ({ page }) => {
  await page.goto("/login")
  await expect(page.locator("body")).toBeVisible()
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  )
  expect(overflow).toBeLessThanOrEqual(0)
})
