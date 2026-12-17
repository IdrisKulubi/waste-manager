# UAT round 1: tester pack

Taita Taveta Digital Waste Record & Reporting Tool · **26 January – 6 February 2027** (requirements §14).

| What | Where |
|---|---|
| Test site | https://waste-manager-two.vercel.app (test data only: nothing here is real) |
| Scenario sheet and defect log | `UAT-round-1.xlsx` (sheets *Scenarios*, *Defects*, *Severity*). Share it as a Google Sheet so everyone writes in one place. |
| Demo walkthrough | `../demo-guide.md` |

## 1. Accounts

Each tester uses the role that matches their job. The password is shared **by phone or in person, never by email or in the sheet**.

| Sign in as | Role | Use it for |
|---|---|---|
| `demo.clerk` | Data clerk at the MRF | Recording trips, intake, sorting, sales, disposal, deliveries (AT-02 … AT-10, AT-17) |
| `demo.supervisor` | MRF supervisor | Lists and reports for the MRF |
| `demo.coop` | Cooperative admin | Members, import, payments, R4 (AT-12, AT-13, AT-15) |
| `demo.county` | County officer | Dashboards, reports R1–R3, exports (AT-14 … AT-16) |
| `demo.viewer` | Viewer (partner) | Read-only look at everything |
| System admin | County ICT only | Creating users and reading the audit log (AT-01, AT-16, AT-17) |

County ICT may instead create a **named account per tester** (that is AT-01). Named accounts make the audit log easier to read.

## 2. How to test

1. Open the *Scenarios* sheet. Work through the rows in order: later ones use records made earlier (AT-04 uses the AT-03 trip).
2. Do the steps, then compare with *Expected result*.
3. Write **Pass**, **Fail** or **N/A**, your name and the date.
4. On a Fail, or anything odd, add a row in *Defects* and put its ID (e.g. `D-004`) in the scenario row.
5. Use a phone for at least some scenarios: most data entry at the MRF will be on a phone.

AT-11 (daily approval) is **not in round 1**: it is built next and tested in round 2. Mark it N/A.

## 3. Reporting a defect

Fill one row per problem in *Defects*. The developer needs:

- **What I did**: the steps, in order, with the values you typed.
- **What I expected** and **what happened**, including the exact message shown.
- **Phone or computer + browser**, and a **screenshot** if you can.
- **Type**: *Defect* if something does not work as the requirements say; *Change request* if you want it to work differently. Change requests are welcome but are decided separately (§14.3) and are not fixed during UAT.
- **Severity**: your best guess. The developer confirms it in triage.

| Severity | Meaning | Allowed open at handover |
|---|---|---|
| Critical | Data loss, security breach, or the tool is unusable | 0 |
| High | A Must requirement does not work, with no workaround | 0 |
| Medium | Works with a workaround, or a Should requirement fails | Listed with a fix date |
| Low | Cosmetic | Listed |

Timings (§14.3): defects are reported within 10 working days; the developer fixes them within 5 working days. The developer triages the sheet **every working day**: Status moves *Open → Fixing → Fixed - retest → Closed*. When a row says *Fixed - retest*, the reporter retests it and closes it.

## 4. Kick-off call (30 minutes)

| Min | Item |
|---|---|
| 0–5 | Purpose and dates: round 1 checks the forms and rules; round 2 (9–19 Feb) checks dashboards and reports with real data |
| 5–10 | Test site, accounts, how the password is shared; test data only, nothing is real |
| 10–20 | Live walkthrough: record a trip on a phone, see it in the list and on the dashboard, run a report |
| 20–25 | The sheet: one scenario row, one defect row; Defect vs Change request; severity |
| 25–30 | Who tests what (below), questions, next check-in |

Suggested split:

| Tester | Scenarios |
|---|---|
| MRF (clerk or supervisor) | AT-02 … AT-10, AT-17 (edit part) |
| Cooperative | AT-05 (deliveries), AT-12, AT-13, AT-15 (R4) |
| County ICT / County officer | AT-01, AT-14, AT-15 (R1–R3), AT-16, AT-17 (audit part) |

## 5. For the developer

- The scenario sheet comes from `scenarios.ts`. After changing it, rebuild with `npx tsx docs/uat/build-workbook.ts`.
- Before handing out, dry-run with the demo accounts against a dev server:
  `$env:UAT_DRYRUN="1"; npx playwright test e2e/uat --project=desktop`
  (reads `DEMO_PASSWORD` from `.env.local`). It **writes records** to the database the server uses, so run it on dev or test only, never production. AT-01 and the audit half of AT-17 need the admin and stay manual.
