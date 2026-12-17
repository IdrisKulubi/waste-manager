# Workshop 1 demo script (about 10 minutes)

**Where:** https://waste-manager-two.vercel.app on a phone (the clerk's view) and a laptop on the projector (the County view).
**Accounts:** `demo.clerk` on the phone, then `demo.county` and `demo.coop` on the laptop. The shared password is sent privately.
**Data:** the test server holds about two months of DEMO records, so the dashboards are full before you record anything.

Before the session: open `/api/health` (it should say `"status":"ok"`), sign in once with each account, and close any other tabs.

| Time | Who / where | Do | Say |
|---|---|---|---|
| 0:00 | Laptop | Show the sign-in page with the County coat of arms. | "One tool, one sign-in per person; each role sees only what it needs." |
| 0:30 | Phone, `demo.clerk` | Sign in. The **Record** page opens. | "This is what an MRF clerk sees: six buttons, nothing else." |
| 1:00 | Phone | **Truck trip**: today, vehicle `DEMO01`, from Voi, to MRF, **3,200 kg weighed**. Save. | "Each record takes under a minute. Weighed or estimated is always asked." |
| 2:30 | Phone | **MRF intake**: route A, pick the trip just saved. The weight fills in. Save. | "Route A is a truck from the County; route B is material from a dumpsite." |
| 3:30 | Phone | **Sorting**: today, intake load sorted = the one just saved; materials recovered: PET 180 kg, Organic 1,400 kg, Paper 300 kg; residual 450 kg. Save. | "Recovery rate is worked out for you; nothing to calculate by hand." |
| 5:00 | Phone | **Sale**: buyer `DEMO Coast Plastics Recyclers`, PET 150 kg at KES 22, paid by M-Pesa. Save. | "The total is calculated; the receipt number is optional." |
| 6:00 | Laptop, `demo.county` | Open **Dashboard** (this month). Point at Received, Recovered, Sold, Disposed, Recovery rate, Diversion, Estimated share. | "Today's trip is already in these numbers. Estimated share shows how much is not yet weighed." |
| 7:00 | Laptop | Set **Material = PET**, then **Site = Riata dumpsite**; show the charts change. Clear the filters. | "Every figure can be filtered by period, sub-county, site and material." |
| 8:00 | Laptop | Click the **Received** tile to drill into the intake list; show **Export** (Excel). | "Every number can be traced back to the records behind it and exported." |
| 9:00 | Laptop, `demo.coop` | Open the **Cooperative** dashboard: active members by age and sex, kg delivered, revenue, payments. | "Members' personal details are visible only to the cooperative admin." |
| 9:45 | — | Questions. Note feedback in PROGRESS.md → Change log. | |

**If something fails:** go on with the pre-loaded data (the dashboards are already full). Note the time and the screen so it can be checked against the Vercel logs afterwards.

**After the demo:** records entered during the demo stay on the test server, which is fine. To reset for a rehearsal, see "Loading the demo data" in [deploy.md](deploy.md).
