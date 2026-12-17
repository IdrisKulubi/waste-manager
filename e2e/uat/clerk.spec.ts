import { expect, test } from "@playwright/test"
import { choose, chooseNth, enabled, expectToast, grouped, radio, save, searchNth, signIn, todayNairobi } from "./helpers"

/**
 * UAT dry run, clerk scenarios AT-02 … AT-10 (requirements §14.2), as demo.clerk (MRF).
 * Writes real records to the database the dev server uses: run on dev/test only.
 */
test.describe.configure({ mode: "serial" })
test.skip(!enabled, "UAT dry run: set UAT_DRYRUN=1")

const TODAY = todayNairobi()
const KG = String(3000 + Math.floor(Math.random() * 900)) // unique per run
// A fresh arrival time per run, so AT-10 is about this run's trip only.
const TIME = `${String(6 + Math.floor(Math.random() * 12)).padStart(2, "0")}:${String(Math.floor(Math.random() * 60)).padStart(2, "0")}`
const tomorrow = () => new Date(Date.parse(`${TODAY}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10)

test("AT-02 clerk cannot open a Chakaleri record by URL", async ({ browser }) => {
  const county = await (await browser.newContext()).newPage()
  await signIn(county, "demo.county")
  await county.goto("/trips")
  await choose(county, "site", "Chakaleri")
  await county.getByRole("button", { name: /show|filter|apply/i }).first().click()
  await county.waitForURL(/site=/)
  const href = await county.locator('a[href^="/trips/"]').filter({ hasNotText: /new/i }).first().getAttribute("href")
  expect(href).toMatch(/^\/trips\/[0-9a-f-]{36}$/)

  const clerk = await (await browser.newContext()).newPage()
  await signIn(clerk, "demo.clerk")
  const res = await clerk.goto(href!)
  expect([403, 404]).toContain(res!.status())
  await expect(clerk.getByText(/don.t have access|could not be found/i).first()).toBeVisible()
})

test("AT-03 truck trip to the MRF, estimated; AT-09 future date and 0 kg blocked; AT-10 duplicate warned", async ({ page }) => {
  await signIn(page, "demo.clerk")
  await page.goto("/trips/new")
  const fill = async (kg: string) => {
    await page.locator('input[name="tripDate"]').fill(TODAY)
    await page.locator('input[name="arrivalTime"]').fill(TIME)
    await choose(page, "vehicleId", "DEMO01")
    await page.locator('input[name="driverName"]').fill("UAT dry run")
    await choose(page, "originSubCountyId", "Voi")
    await radio(page, "loadType", "mixed")
    await page.locator('input[name="weightKg"]').fill(kg)
    await radio(page, "weightMethod", "estimated")
  }

  // AT-09: weight 0 → clear message, nothing saved
  await fill("0")
  await save(page)
  await expect(page.getByText(/more than 0|greater than 0|above 0|must be more/i).first()).toBeVisible()

  // AT-09: future date → the date field refuses it (max = today) and the server would too
  const date = page.locator('input[name="tripDate"]')
  await date.fill(tomorrow())
  expect(await date.evaluate((el: HTMLInputElement) => el.validity.valid)).toBe(false)

  // AT-03
  await fill(KG)
  await save(page)
  await expectToast(page, /saved/i)
  await page.goto("/trips")
  await expect(page.getByText(`${grouped(KG)} kg`, { exact: true }).filter({ visible: true }).first()).toBeVisible()

  // AT-10: same trip again → duplicate warning with "Save anyway"
  await page.goto("/trips/new")
  await fill(KG)
  await save(page)
  await expect(page.getByRole("button", { name: "Save anyway" })).toBeVisible()
})

test("AT-04 route A intake linked to the trip: weight pre-filled", async ({ page }) => {
  await signIn(page, "demo.clerk")
  await page.goto("/intake/new")
  await radio(page, "route", "A")
  await radio(page, "sourceType", "truck_trip")
  await choose(page, "truckTripId", grouped(KG))
  await expect(page.locator('input[name="weightKg"]')).toHaveValue(new RegExp(`^${KG}(\\.00)?$`))
  await radio(page, "weightMethod", "estimated")
  await save(page)
  await expectToast(page, /saved/i)
})

test("AT-05 route B intake from Riata plus 3 member deliveries", async ({ page }) => {
  await signIn(page, "demo.clerk")
  await page.goto("/intake/new")
  await radio(page, "route", "B")
  await radio(page, "sourceType", "other")
  await choose(page, "originSiteId", "Riata")
  await page.locator('input[name="intakeTime"]').fill("14:30")
  await page.locator('input[name="weightKg"]').fill(String(300 + Math.floor(Math.random() * 300)))
  await radio(page, "weightMethod", "weighed")
  await save(page)
  await expectToast(page, /saved/i)

  for (const [n, kg] of [[0, "12"], [1, "7.5"], [2, "20"]] as const) {
    await page.goto("/deliveries/new")
    await searchNth(page, "Member", "DEMO", n)
    await chooseNth(page, "lineMaterial", 0, "PET bottles")
    await page.locator('input[name="lineKg"]').first().fill(kg)
    await page.locator('select[name="lineMethod"]').first().selectOption("weighed")
    await save(page)
    await expectToast(page, /saved/i)
  }
})

test("AT-06 sorting batch with 4 materials and residual: totals correct", async ({ page }) => {
  await signIn(page, "demo.clerk")
  await page.goto("/sorting/new")
  const lines = [["Organic / food and garden", "900"], ["Plastic – PET bottles", "150"], ["Paper and cardboard", "220.5"], ["Glass", "80"]]
  for (let i = 0; i < lines.length; i++) {
    if (i > 0) await page.getByRole("button", { name: "Add material" }).click()
    await chooseNth(page, "lineMaterial", i, lines[i][0])
    await page.locator('input[name="lineKg"]').nth(i).fill(lines[i][1])
    await page.locator('select[name="lineMethod"]').nth(i).selectOption("weighed")
  }
  await expect(page.getByText("Recovered 1,350.5 kg").first()).toBeVisible()
  await page.locator('input[name="residualKg"]').fill("260")
  await radio(page, "residualMethod", "estimated")
  await save(page)
  await expectToast(page, /saved/i)
})

test("AT-07 sale with 2 lines: line and sale totals calculated", async ({ page }) => {
  await signIn(page, "demo.clerk")
  await page.goto("/sales/new")
  await choose(page, "buyerId", "DEMO Coast Plastics")
  const lines = [["Plastic – PET bottles", "100", "22"], ["Plastic – HDPE", "50", "28"]]
  for (let i = 0; i < lines.length; i++) {
    if (i > 0) await page.getByRole("button", { name: "Add material" }).click()
    await chooseNth(page, "lineMaterial", i, lines[i][0])
    await page.locator('input[name="lineKg"]').nth(i).fill(lines[i][1])
    await page.locator('input[name="linePrice"]').nth(i).fill(lines[i][2])
  }
  await expect(page.getByText(/KES 2,200/).first()).toBeVisible()
  await expect(page.getByText(/KES 3,600/).first()).toBeVisible()
  await radio(page, "paymentStatus", "paid")
  await radio(page, "paymentMethod", "mpesa")
  await save(page)
  await expectToast(page, /saved/i)
})

test("AT-08 disposal at Chakaleri", async ({ page }) => {
  await signIn(page, "demo.clerk")
  await page.goto("/disposal/new")
  await choose(page, "disposalSiteId", "Chakaleri")
  await radio(page, "source", "mrf_residual")
  await page.locator('input[name="weightKg"]').fill("500")
  await radio(page, "weightMethod", "weighed")
  await save(page)
  await expectToast(page, /saved/i)
})
