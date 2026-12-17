# Demo guide: accounts and what to try

**Site:** https://waste-manager-two.vercel.app (or http://localhost:3000 locally)
**Password for every demo account:** the `DEMO_PASSWORD` line in your `.env.local`. It isn't written here on purpose; share it privately.

Sign in with the **username** (not an email) and the password. To switch account: avatar (top right) → **Sign out**.

## The accounts

| Username | Role | Lands on | Can see |
|---|---|---|---|
| `admin` | System administrator | Dashboard | Everything, plus Users, Reference lists, Audit log |
| `demo.county` | County officer | Dashboard | All records and both dashboards (no member names) |
| `demo.supervisor` | MRF supervisor | Dashboard | Records and dashboard for the **MRF only** |
| `demo.clerk` | Data clerk | Record | Enters records at the **MRF only**; no dashboard |
| `demo.coop` | Cooperative admin | Cooperative dashboard | Members, deliveries, payments, sales |
| `demo.viewer` | Viewer (partner) | Dashboard | Dashboards only, read-only |

The demo data covers **17 Oct – 16 Dec 2026**. Everything is labelled DEMO.

## Test run (about 15 minutes)

### 1. Data clerk: record a load from start to finish (use a phone if you can)
Sign in as `demo.clerk`.
1. **Record → Truck trip:** today, vehicle `DEMO01`, from Voi, to MRF, 3200 kg, weighed. Save.
2. **Record → MRF intake:** route A, pick the trip you just saved (the weight fills in). Save.
3. **Record → Sorting:** pick that intake; PET 180, Organic 1400, Paper 300; residual 450. Save.
4. **Record → Sale:** buyer `DEMO Coast Plastics Recyclers`, PET 150 kg at 22, paid, M-Pesa. Save.

✅ Each save shows a confirmation, and the record appears in its list (Truck trips, MRF intake, …).

### 2. County officer: the dashboard
Sign out, then sign in as `demo.county`.
1. **Dashboard**, period **This month**. The tiles are full. Your 3,200 kg trip is included in Received and Truck deliveries.
2. Change **Period → Last month**: November figures appear.
3. Set **Material = PET** and click **Show**: Recovery rate and Diversion show "–" (expected).
4. Set **Site = Riata dumpsite**: only Disposed and Truck deliveries have figures.
5. Click the **Received at MRF** tile: it opens the intake list for that period.
6. Scroll down to **Monthly summary by site** → **Excel**: a file downloads.

✅ Member names never appear for this account.

### 2b. County officer: reports
1. Open **Reports**. You see R1, R2 and R3 (R4 is for the cooperative).
2. **R1 Monthly waste summary**, month **November 2026** → **PDF**. Check that 2–3 figures match the dashboard for *Last month*.
3. **R2 Quarterly report**, **Q4 2026**, type a note → **Excel**. It opens with a Summary sheet and one sheet per table.

### 3. Cooperative admin
Sign in as `demo.coop`.
1. You land on the **Cooperative dashboard**: active members, kg delivered, sales revenue, payments.
2. Scroll down: the **member table** with names is visible (only coop admin and system admin see it).
3. Open **Members**: 24 DEMO members. Open **Payments**: weekly payments.
4. **Reports**: only **R4 Cooperative monthly report**. Download it as PDF; it shows member counts by group, never names.

### 4. MRF supervisor
Sign in as `demo.supervisor`.
1. **Dashboard:** the Site filter is fixed to **MRF**.
2. **Truck trips:** only trips to the MRF are listed (no dumpsite trips).

### 5. Viewer
Sign in as `demo.viewer`.
1. **Dashboard** works; the tiles have **no** click-through arrows.
2. There is no **Record** menu. Typing `/trips/new` in the address bar shows "You don’t have access to this page".

### 6. Phone check
On a phone using **mobile data**: open the site, check the **padlock** in the address bar, and sign in as `demo.clerk`. The pages fit the screen with no sideways scrolling.

## If something goes wrong
Note the account, the page (copy the address) and the time, and take a screenshot. That's enough to find it in the logs.
