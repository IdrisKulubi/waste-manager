import { execFileSync } from "node:child_process"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { expect, test } from "@playwright/test"
import { choose, chooseNth, enabled, expectToast, radio, save, searchNth, signIn, todayNairobi } from "./helpers"

/** UAT dry run: cooperative (AT-12, AT-13), County officer (AT-14, AT-16), sale edit (AT-17, first half). */
test.describe.configure({ mode: "serial" })
test.skip(!enabled, "UAT dry run: set UAT_DRYRUN=1")

const TODAY = todayNairobi()
const RUN = Math.random().toString(36).slice(2, 7).toUpperCase()

function memberSheet(): string {
  const out = join(tmpdir(), `uat-members-${RUN}.xlsx`)
  execFileSync("npx", ["tsx", "e2e/uat/member-sheet.ts", RUN, out], { shell: process.platform === "win32", stdio: "inherit" })
  return out
}

test("AT-12 coop admin imports members from Excel with 2 bad rows", async ({ page }) => {
  await signIn(page, "demo.coop")
  await page.goto("/members/import")
  await page.locator('input[type="file"][name="file"]').setInputFiles(memberSheet())
  await page.getByRole("button", { name: "Check file" }).click()
  const fixTable = page.locator("table").filter({ hasText: "What to fix" })
  await expect(fixTable).toBeVisible({ timeout: 30_000 })
  await expect(fixTable.getByText(`UAT ${RUN} Bad Sex`)).toBeVisible()
  await expect(fixTable.getByText(`UAT ${RUN} Bad Date`)).toBeVisible()
  await page.getByRole("button", { name: "Import 3 members" }).click()
  await expect(page.getByText(/3 members? imported|imported 3/i).first()).toBeVisible({ timeout: 30_000 })
  await page.goto(`/members?q=UAT+${RUN}`)
  await expect(page.getByText(`UAT ${RUN} Good Three`).filter({ visible: true }).first()).toBeVisible()
  await expect(page.getByText(`UAT ${RUN} Bad Sex`)).toHaveCount(0)
})

test("AT-13 coop admin records a payment; it shows in the member summary and the cooperative dashboard", async ({ page }) => {
  await signIn(page, "demo.coop")
  const paymentsTile = async () => {
    await page.goto("/dashboard/cooperative")
    await page.getByText("Payments to members").first().waitFor()
    const text = await page.locator("main").innerText()
    const m = /Payments to\s+members\s+KES ([\d,]+)/.exec(text)
    return m ? Number(m[1].replace(/,/g, "")) : NaN
  }
  const before = await paymentsTile()
  await page.goto("/payments/new")
  await searchNth(page, "Member", `UAT ${RUN} Good One`, 0)
  await page.locator('input[name="paymentDate"]').fill(TODAY)
  await page.locator('input[name="amountKes"]').fill("777")
  await radio(page, "method", "mpesa")
  await page.locator('input[name="reference"]').fill(`UAT${RUN}`)
  await save(page)
  await expectToast(page, /saved/i)
  await page.goto(`/members?q=UAT+${RUN}+Good+One`)
  await page.getByRole("row").filter({ hasText: `UAT ${RUN} Good One` }).getByRole("link").first().click()
  await page.waitForURL(/\/members\/[0-9a-f-]{36}$/)
  await expect(page.getByText(/KES 777/).first()).toBeVisible()
  expect(await paymentsTile()).toBe(before + 777)
})

test("AT-14 County officer: no member list; cooperative dashboard has aggregates only", async ({ page }) => {
  await signIn(page, "demo.county")
  const res = await page.goto("/members")
  expect(res!.status()).toBe(403)
  await page.goto("/dashboard/cooperative")
  await expect(page.getByText("Active members").first()).toBeVisible()
  // No member names: the UAT import names, or demo members ("DEMO <first> M…/W…/K… surname").
  await expect(page.getByText(/UAT .* Good One|DEMO (Amina|Wanjiru|Grace|Juma|Peter|Hassan|Mwangi|Faith|Esther|Mercy) /)).toHaveCount(0)
  expect((await page.request.get("/api/export/members?format=csv")).status()).toBe(403)
})

test("AT-16 every list exports to Excel and CSV (County officer)", async ({ page }) => {
  await signIn(page, "demo.county")
  for (const list of ["trips", "intake", "disposal", "sorting", "sales", "deliveries"]) {
    for (const format of ["xlsx", "csv"]) {
      const res = await page.request.get(`/api/export/${list}?format=${format}`)
      expect(res.status(), `${list} ${format}`).toBe(200)
      const body = await res.body()
      if (format === "xlsx") expect(body.subarray(0, 2).toString()).toBe("PK")
      else expect(body.toString("utf8").replace(/^\uFEFF/, "").split("\n").length).toBeGreaterThan(1)
    }
  }
})

test("AT-16b coop admin exports members and payments", async ({ page }) => {
  await signIn(page, "demo.coop")
  for (const list of ["members", "payments"]) {
    for (const format of ["xlsx", "csv"]) {
      expect((await page.request.get(`/api/export/${list}?format=${format}`)).status(), `${list} ${format}`).toBe(200)
    }
  }
})

test("AT-17 (first half) clerk edits today's sale", async ({ page }) => {
  await signIn(page, "demo.clerk")
  await page.goto("/sales/new")
  await choose(page, "buyerId", "DEMO Glass")
  await chooseNth(page, "lineMaterial", 0, "Glass")
  await page.locator('input[name="lineKg"]').first().fill("40")
  await page.locator('input[name="linePrice"]').first().fill("3")
  await radio(page, "paymentStatus", "pending")
  await save(page)
  await expectToast(page, /saved/i)
  await page.getByRole("button", { name: /view/i }).first().click()
  await page.waitForURL(/\/sales\/[0-9a-f-]{36}$/)
  await page.getByRole("link", { name: "Change sale" }).first().click()
  await page.locator('input[name="linePrice"]').first().fill("3.5")
  await page.getByRole("button", { name: "Save changes" }).click()
  await page.waitForURL(/\/sales\/[0-9a-f-]{36}$/)
  await expect(page.getByText(/KES 140/).first()).toBeVisible()
  console.log("AT-17 sale to check in the audit log:", page.url())
})
