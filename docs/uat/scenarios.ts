/**
 * UAT round 1 scenario sheet (requirements §14.2, AT-01 … AT-17), the one source for
 * docs/uat/UAT-round-1.xlsx. Rebuild with `npx tsx docs/uat/build-workbook.ts`.
 */
export type Scenario = { id: string; title: string; account: string; steps: string[]; expected: string; note?: string }

export const SCENARIOS: Scenario[] = [
  {
    id: "AT-01",
    title: "Admin creates a data clerk; the clerk must change the password",
    account: "System admin (County ICT), then the new clerk",
    steps: [
      "Sign in as the system admin. Open Users → Add user.",
      "Create a Data clerk for the MRF with a temporary password.",
      "Sign out. Sign in as the new clerk with the temporary password.",
      "Set a new password when asked.",
      "Sign in as the admin again. Open Audit log and find the new user.",
    ],
    expected: "The clerk can sign in; the tool forces a new password before anything else; the audit log shows the user was created.",
  },
  {
    id: "AT-02",
    title: "Clerk opens a Chakaleri record by its link",
    account: "demo.county, then demo.clerk",
    steps: [
      "As demo.county: Truck log → filter Site = Chakaleri dumpsite → open any trip and copy the address from the browser bar.",
      "Sign out. As demo.clerk (MRF only), paste that address into the browser bar.",
    ],
    expected: "The clerk does not see the record (\"not found\" or \"no access\").",
  },
  {
    id: "AT-03",
    title: "Clerk records a truck trip to the MRF (estimated weight)",
    account: "demo.clerk",
    steps: [
      "Record → Truck trip. Today's date and a time, vehicle DEMO01, came from Voi, load Mixed waste.",
      "Weight 3,500 kg, choose Estimated. Save trip.",
      "Open Truck log: the trip is at the top.",
      "Open Dashboard (as demo.county): today's tonnes and the estimated share include it.",
    ],
    expected: "Saved; it appears in the list and on the dashboard; the estimated share changes.",
  },
  {
    id: "AT-04",
    title: "Clerk records a route A intake linked to that trip",
    account: "demo.clerk",
    steps: ["Record → MRF intake. Route A, came on Truck trip.", "Pick the trip from AT-03 in the list.", "Check the weight, then Save intake."],
    expected: "The weight is filled in from the trip; the intake saves.",
  },
  {
    id: "AT-05",
    title: "Route B intake from Riata plus 3 member deliveries",
    account: "demo.clerk",
    steps: [
      "Record → MRF intake. Route B, came on Other, from Riata dumpsite, time and weight (e.g. 420 kg, weighed). Save.",
      "Record → Member delivery, three times: pick a member, add a material and kg, Weighed. Save each.",
      "As demo.coop: open one of those members.",
    ],
    expected: "All four save; the member's delivery totals include the new kg.",
  },
  {
    id: "AT-06",
    title: "Sorting batch with 4 materials and residual",
    account: "demo.clerk",
    steps: [
      "Record → Sorting. Add 4 lines, e.g. Organic 900, PET 150, Paper 220.5, Glass 80 (all weighed).",
      "Residual 260 kg, estimated. Check the totals shown, then Save.",
    ],
    expected: "Recovered shows 1,350.5 kg and residual 260 kg (work it out by hand to compare).",
  },
  {
    id: "AT-07",
    title: "Sale with 2 lines",
    account: "demo.clerk",
    steps: [
      "Record → Sale. Buyer DEMO Coast Plastics Recyclers.",
      "Line 1: PET 100 kg at 22 KES/kg. Add material. Line 2: HDPE 50 kg at 28 KES/kg.",
      "Paid by M-Pesa. Check the totals, then Save.",
      "As demo.county: Dashboard revenue includes it.",
    ],
    expected: "Lines show KES 2,200 and KES 1,400; the sale total is KES 3,600; revenue goes up.",
  },
  {
    id: "AT-08",
    title: "Disposal at Chakaleri",
    account: "demo.clerk",
    steps: ["Record → Disposal. Dumpsite Chakaleri, What was disposed: MRF residual, 500 kg weighed. Save.", "As demo.county: check disposed tonnes and the diversion rate."],
    expected: "Saved; disposed total and diversion rate change.",
  },
  {
    id: "AT-09",
    title: "Future date or a weight of 0",
    account: "demo.clerk",
    steps: ["Start a new truck trip. Enter 0 kg and try to save.", "Change the date to tomorrow and try to save."],
    expected: "Both are refused with a clear message; nothing is saved.",
  },
  {
    id: "AT-10",
    title: "The same truck trip twice",
    account: "demo.clerk",
    steps: ["Enter the AT-03 trip again with the same vehicle, date, time and weight. Save."],
    expected: "A duplicate warning appears with \"Save anyway\" or change the details. Don't press Save anyway.",
  },
  {
    id: "AT-11",
    title: "Supervisor approves the day; clerk tries to edit",
    account: "demo.supervisor, demo.clerk",
    steps: ["Not in round 1: daily approval is a Should item built in the next phase."],
    expected: "Edit blocked after approval; supervisor can edit with a reason.",
    note: "NOT TESTABLE IN ROUND 1 (built in P11, tested in round 2). Mark N/A.",
  },
  {
    id: "AT-12",
    title: "Coop admin imports members from Excel with 2 bad rows",
    account: "demo.coop",
    steps: [
      "Members → Import from Excel → Download the template.",
      "Fill 5 rows: 3 correct, 1 with Sex = \"Unknown\", 1 with Date joined = 31/02/2026.",
      "Upload it and press Check file. Read the \"What to fix\" table.",
      "Import the good rows. Search Members for the new names.",
    ],
    expected: "The 2 bad rows are listed with what to fix; the 3 good rows are imported.",
  },
  {
    id: "AT-13",
    title: "Coop admin records a payment to a member",
    account: "demo.coop",
    steps: ["Note the \"Payments to members\" figure on the Cooperative dashboard.", "Record a payment: a member, today, KES 777, M-Pesa, a reference. Save.", "Open that member, then the dashboard again."],
    expected: "The member summary shows the payment; the dashboard figure goes up by KES 777.",
  },
  {
    id: "AT-14",
    title: "County officer opens the member list",
    account: "demo.county",
    steps: ["Type /members after the site address.", "Open Dashboard → Cooperative."],
    expected: "Members is not available; the cooperative dashboard shows totals and groups only, no member names.",
  },
  {
    id: "AT-15",
    title: "Reports R1–R4 as PDF and Excel",
    account: "demo.county (R1–R3), demo.coop (R4)",
    steps: [
      "Reports. R1 for last month, R2 for last month, R3 for last quarter: download each as PDF and Excel.",
      "As demo.coop: R4 for last quarter, PDF and Excel.",
      "Pick 2 figures per report and check them by hand against the lists.",
    ],
    expected: "All files download and open; the figures match the hand check.",
  },
  {
    id: "AT-16",
    title: "Export each list to Excel and CSV",
    account: "demo.county; demo.coop for Members and Payments",
    steps: ["On each list (Truck log, Intake, Disposal, Sorting, Sales, Deliveries; Members and Payments as coop admin) press Excel, then CSV.", "Open each file."],
    expected: "Files open correctly with the rows on screen (admin checks the audit log shows the exports).",
  },
  {
    id: "AT-17",
    title: "Edit a sale, then check the audit log",
    account: "demo.clerk, then the system admin",
    steps: ["As demo.clerk: open today's sale → Change sale → change a price → Save changes.", "As the admin: Audit log → find that sale."],
    expected: "The audit entry shows the old and the new value.",
  },
]

export const SEVERITIES = [
  ["Critical", "Data loss, security breach, or the tool is unusable", "0 open at handover"],
  ["High", "A Must requirement does not work, with no workaround", "0 open at handover"],
  ["Medium", "Works with a workaround, or a Should requirement fails", "Listed with a fix date"],
  ["Low", "Cosmetic", "Listed"],
] as const
