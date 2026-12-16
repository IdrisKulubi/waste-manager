# Known-month fixture (P7)

A small dataset for **October 2026** with answers worked out by hand. It is used two ways:

1. **Automated tests:** `tests/unit/indicators.test.ts` runs the real indicator SQL on an in-memory Postgres (PGlite, every migration applied) loaded with this data. Nothing touches Neon.
2. **Exit test:** `npm run db:fixture -- --yes` loads the same records into the database in `POSTGRES_URL`. Use a **Neon test branch**: the records are test data, and the 4 FIXTURE members can't be deleted. The script refuses to run twice on the same database.

The data is in `known-month.ts`. Every block also has records that must **not** count: one soft-deleted record and one dated in September.

## Expected dashboard figures: October 2026, no filters

Open `/dashboard?period=custom&from=2026-10-01&to=2026-10-31`.

| Tile | Shows | Working |
|---|---|---|
| Received at MRF | **1.40 t**, 28.6% estimated | 1,000 + 400 kg (300 deleted, 800 in September) |
| Recovered | **0.73 t**, residual 0.16 t, 52.1% estimated | PET 120 + PAP 200 + ORG 300 + PET 80 + ALU 30 = 730 kg; residual material (RES 50 kg) is not recovered; the 999 kg batch is deleted |
| Sold | **0.28 t**, KES 6,800 | 150 + 100 + 25 = 275 kg; 3,000 + 800 + 3,000 KES |
| Disposed | **2.20 t**, 92.7% estimated | 160 + 2,000 + 40 kg (90 deleted) |
| Recovery rate | **52.1%** | 730 ÷ 1,400 |
| Diversion from dumpsite | **24.9%** | 730 ÷ (730 + 2,200) |
| Estimated share | **65.1%** | (400 + 380 + 2,040) ÷ (1,400 + 730 + 2,200) |
| Truck deliveries | **3.00 t**, 2 trips, 66.7% estimated | 1,000 + 2,000 kg (500 deleted, 800 in September) |

Charts: recovered by material ORG 0.30 t, PAP 0.20 t, PET 0.20 t, ALU 0.03 t. Trucks by origin: Voi 1.00 t, Mwatate 2.00 t. The trend shows September received 0.80 t.

## Cooperative dashboard: October 2026

Open `/dashboard/cooperative?period=custom&from=2026-10-01&to=2026-10-31`.

| Tile | Shows | Working |
|---|---|---|
| Active members | **3** | Members One, Two and Three (Four's October delivery is deleted) |
| kg delivered | **39 kg**, 13 kg per active member, 51.3% estimated | 10 + 20 + 5 + 4 |
| Sales revenue | **KES 6,800**, 275 kg sold | as above |
| Average price | **KES 24.73/kg** | 6,800 ÷ 275 |
| Payments to members | **KES 575**, 2 payments | 500 + 75 (100 deleted, 50 in September) |

Top buyers: FIXTURE recycler KES 3,800, then FIXTURE scrap dealer KES 3,000. Members by sex: 2 female, 1 male; by difficulty: 2 none, 1 some. Average price by material: PET 20, PAP 8, ALU 120 KES/kg.

## With filters

| Filter | Expected |
|---|---|
| Site **Riata dumpsite** | Received 0, recovered 0, sold 0, **disposed 2.16 t** (160 from the MRF plus 2,000 tipped directly; disposal counts at both ends), trucks **2.00 t** |
| Material **PET** | Recovered **0.20 t** (40% estimated), sold **0.15 t** / KES 3,000, member deliveries 15 kg by 2 members; received stays 1.40 t ("all materials"); recovery and diversion show "–" |
| Sub-county **Mwatate** | Disposed 0.04 t (Chakaleri), trucks 2.00 t (origin Mwatate), received 0. On a copy of the real database this depends on which sub-county each site is set to |

Database already has data? If the branch is a copy of the development database, other months' records don't affect October. Sites, materials, the vehicle and buyers are reused by name or code when they already exist.
