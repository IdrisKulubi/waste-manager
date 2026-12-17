import { expect, test } from "@playwright/test"
import { enabled, signIn } from "./helpers"

/** UAT dry run AT-15: R1–R4 for the last complete period, as PDF and Excel, by the roles that may run them. */
test.skip(!enabled, "UAT dry run: set UAT_DRYRUN=1")
test.setTimeout(180_000)

const MONTH = "2026-11"
const QUARTER = "2026-Q3"

test("AT-15 County officer runs R1–R3; coop admin runs R4; County officer cannot run R4", async ({ page }) => {
  await signIn(page, "demo.county")
  for (const [code, period] of [["R1", MONTH], ["R2", MONTH], ["R3", QUARTER]]) {
    for (const format of ["pdf", "xlsx"]) {
      const res = await page.request.get(`/api/reports/${code}?period=${period}&format=${format}`)
      expect(res.status(), `${code} ${format}`).toBe(200)
      const head = (await res.body()).subarray(0, 4).toString()
      expect(head, `${code} ${format}`).toBe(format === "pdf" ? "%PDF" : "PK\u0003\u0004")
    }
  }
  expect((await page.request.get(`/api/reports/R4?period=${QUARTER}&format=pdf`)).status()).toBe(403)

  await page.context().clearCookies()
  await signIn(page, "demo.coop")
  for (const format of ["pdf", "xlsx"]) {
    expect((await page.request.get(`/api/reports/R4?period=${QUARTER}&format=${format}`)).status(), `R4 ${format}`).toBe(200)
  }
})
