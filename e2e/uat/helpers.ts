import { expect, type Page } from "@playwright/test"
import { readFileSync } from "node:fs"

/** UAT dry run helpers. Runs only with UAT_DRYRUN=1 against a dev server holding the demo data. */
export const enabled = process.env.UAT_DRYRUN === "1"
const password = () => process.env.DEMO_PASSWORD ?? readFileSync(".env.local", "utf8").match(/^DEMO_PASSWORD=(.*)$/m)?.[1]?.trim() ?? ""

export function todayNairobi(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi" }).format(new Date())
}

export async function signIn(page: Page, username: string) {
  await page.goto("/login")
  await page.getByLabel("Username or phone number").fill(username)
  await page.getByLabel("Password", { exact: true }).fill(password())
  await page.getByRole("button", { name: "Sign in" }).click()
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 60_000 })
}

/** Choose the option of a native <select name=…> whose text contains `text`. */
export async function choose(page: Page, name: string, text: string | RegExp) {
  const select = page.locator(`select[name="${name}"]`)
  await expect(select).toBeEnabled()
  const options = await select.locator("option").evaluateAll((os) => os.map((o) => ({ value: (o as HTMLOptionElement).value, text: o.textContent ?? "" })))
  const match = options.find((o) => (typeof text === "string" ? o.text.includes(text) : text.test(o.text)))
  if (!match) throw new Error(`No option "${text}" in ${name}: ${options.map((o) => o.text).join(" | ")}`)
  await select.selectOption(match.value)
}

/** Choose by partial text in the n-th <select name=…> (line rows). */
export async function chooseNth(page: Page, name: string, n: number, text: string) {
  const select = page.locator(`select[name="${name}"]`).nth(n)
  const options = await select.locator("option").evaluateAll((os) => os.map((o) => ({ value: (o as HTMLOptionElement).value, text: o.textContent ?? "" })))
  const match = options.find((o) => o.text.includes(text))
  if (!match) throw new Error(`No option "${text}" in ${name}[${n}]`)
  await select.selectOption(match.value)
}

/** Click a radio in a choice group by name and value. */
export async function radio(page: Page, name: string, value: string) {
  await page.locator(`input[type="radio"][name="${name}"][value="${value}"]`).check({ force: true })
}

/** Pick in a SearchPicker combobox by its label. */
export async function search(page: Page, label: string, text: string) {
  const box = page.getByRole("combobox", { name: label })
  await box.fill(text)
  await page.getByRole("option").filter({ hasText: text }).first().click()
}

/** Pick the n-th match (0-based) in a SearchPicker. */
export async function searchNth(page: Page, label: string, text: string, n: number) {
  const box = page.getByRole("combobox", { name: label })
  await box.fill(text)
  await page.getByRole("option").nth(n).click()
}

/** "3456" → "3,456" (how the app shows kg). */
export const grouped = (kg: string | number) => Number(kg).toLocaleString("en-KE")

export async function save(page: Page, noun: RegExp = /^Save /) {
  await page.getByRole("button", { name: noun }).click()
}

export async function expectToast(page: Page, text: RegExp) {
  await expect(page.getByText(text).first()).toBeVisible({ timeout: 20_000 })
}
