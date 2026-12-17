/**
 * Writes a demo plan (plan.ts) into a database, for the test server (P8).
 *
 * Reference data is found by its natural key and created only when missing, so this
 * works on a freshly seeded database. Demo accounts are created when missing (an
 * existing account is left alone, password included). Records are always new;
 * loading twice is refused (member DEMO0001 already exists).
 */
import { eq, inArray, sql } from "drizzle-orm"
import type { Database } from "../drizzle"
import * as s from "../schema"
import { multiplyDecimal, sumDecimal } from "../../src/lib/decimal"
import { DEMO_ACCOUNTS, DEMO_BUYERS, DEMO_SITES, DEMO_SUB_COUNTIES, DEMO_TAG, DEMO_VEHICLES, type DemoPlan, type DemoUsername } from "./plan"

/** Seed material list (db/seed.ts) for codes the plan uses, in case a material is missing. */
const MATERIAL_DEFAULTS: Record<string, { name: string; group: (typeof s.materialGroupEnum.enumValues)[number]; isRecyclable?: boolean; isOrganic?: boolean }> = {
  ORG: { name: "Organic / food and garden", group: "organic", isRecyclable: false, isOrganic: true },
  PAP: { name: "Paper and cardboard", group: "paper" },
  PET: { name: "Plastic – PET bottles", group: "plastics" },
  HDPE: { name: "Plastic – HDPE", group: "plastics" },
  LDPE: { name: "Plastic – LDPE / film", group: "plastics" },
  PP: { name: "Plastic – PP", group: "plastics" },
  GLS: { name: "Glass", group: "glass" },
  FER: { name: "Metal – ferrous (steel/tin)", group: "metals" },
  ALU: { name: "Metal – non-ferrous (aluminium, copper)", group: "metals" },
  TXT: { name: "Textiles", group: "other" },
  EWS: { name: "E-waste", group: "other" },
}

const CHUNK = 200
async function insertChunks<T>(rows: T[], insert: (chunk: T[]) => Promise<unknown>) {
  for (let i = 0; i < rows.length; i += CHUNK) await insert(rows.slice(i, i + CHUNK))
}

export type DemoLoadResult = { accountsCreated: string[]; accountsKept: string[]; counts: Record<string, number> }

/**
 * @param passwordHash bcrypt hash for new demo accounts (never a plain password).
 * @param adminId the system administrator that owns reference data changes.
 */
export async function loadDemo(db: Database, plan: DemoPlan, opts: { passwordHash: string; adminId: string }): Promise<DemoLoadResult> {
  const first = plan.members[0]?.nationalId
  if (first) {
    const already = await db.select({ id: s.member.id }).from(s.member).where(eq(s.member.nationalId, first))
    if (already.length > 0) throw new Error("Demo data is already loaded in this database.")
  }

  return db.transaction(async (tx) => {
    /* sub-counties and sites */
    const subCountyId: Record<string, string> = {}
    for (const name of DEMO_SUB_COUNTIES) {
      const [found] = await tx.select({ id: s.subCounty.id }).from(s.subCounty).where(sql`lower(${s.subCounty.name}) = lower(${name})`)
      subCountyId[name] = found?.id ?? (await tx.insert(s.subCounty).values({ name }).returning({ id: s.subCounty.id }))[0].id
    }
    const siteId: Record<string, string> = {}
    for (const x of DEMO_SITES) {
      const [found] = await tx.select({ id: s.site.id, subCountyId: s.site.subCountyId }).from(s.site).where(sql`lower(${s.site.name}) = lower(${x.name})`)
      if (found) {
        siteId[x.name] = found.id
        // Fill an empty sub-county so the sub-county filter can be shown; never overwrite one.
        if (!found.subCountyId) await tx.update(s.site).set({ subCountyId: subCountyId[x.subCounty] }).where(eq(s.site.id, found.id))
      } else {
        siteId[x.name] = (await tx.insert(s.site).values({ name: x.name, type: x.type, subCountyId: subCountyId[x.subCounty] }).returning({ id: s.site.id }))[0].id
      }
    }

    /* materials, vehicles, buyers */
    const materialId: Record<string, string> = {}
    const codes = Object.keys(MATERIAL_DEFAULTS)
    for (const m of await tx.select({ id: s.materialCategory.id, code: s.materialCategory.code }).from(s.materialCategory).where(inArray(s.materialCategory.code, codes))) {
      materialId[m.code] = m.id
    }
    for (const code of codes.filter((c) => !materialId[c])) {
      materialId[code] = (await tx.insert(s.materialCategory).values({ code, ...MATERIAL_DEFAULTS[code] }).returning({ id: s.materialCategory.id }))[0].id
    }
    const vehicleId: Record<string, string> = {}
    for (const v of DEMO_VEHICLES) {
      const [found] = await tx.select({ id: s.vehicle.id }).from(s.vehicle).where(eq(s.vehicle.registration, v.registration))
      vehicleId[v.registration] = found?.id ?? (await tx.insert(s.vehicle).values(v).returning({ id: s.vehicle.id }))[0].id
    }
    const buyerId: Record<string, string> = {}
    for (const b of DEMO_BUYERS) {
      const [found] = await tx.select({ id: s.buyer.id }).from(s.buyer).where(sql`lower(${s.buyer.name}) = lower(${b.name})`)
      buyerId[b.key] = found?.id ?? (await tx.insert(s.buyer).values({ name: b.name, type: b.type }).returning({ id: s.buyer.id }))[0].id
    }

    /* demo accounts */
    const userId = {} as Record<DemoUsername, string>
    const accountsCreated: string[] = []
    const accountsKept: string[] = []
    for (const a of DEMO_ACCOUNTS) {
      const [found] = await tx.select({ id: s.appUser.id }).from(s.appUser).where(sql`lower(${s.appUser.username}) = ${a.username}`)
      if (found) {
        userId[a.username] = found.id
        accountsKept.push(a.username)
        continue
      }
      const [row] = await tx
        .insert(s.appUser)
        .values({
          username: a.username,
          fullName: a.fullName,
          role: a.role,
          siteId: a.site ? siteId[a.site] : null,
          passwordHash: opts.passwordHash,
          // Shared demo accounts on the test server: no forced change, or the first
          // person to sign in would lock everyone else out.
          mustChangePassword: false,
          createdById: opts.adminId,
        })
        .returning({ id: s.appUser.id })
      userId[a.username] = row.id
      accountsCreated.push(a.username)
      await tx.insert(s.auditLog).values({
        userId: opts.adminId,
        username: "demo-loader",
        action: "create",
        model: "user",
        recordId: row.id,
        changes: { before: null, after: { username: a.username, fullName: a.fullName, role: a.role, passwordHash: "[set]" } },
      })
    }

    const clerk = userId["demo.clerk"]
    const county = userId["demo.county"]
    const coop = userId["demo.coop"]
    const by = (createdById: string) => ({ createdById, notes: DEMO_TAG })

    /* members */
    const memberId: Record<string, string> = {}
    for (const m of plan.members) {
      const [row] = await tx
        .insert(s.member)
        .values({
          fullName: m.fullName,
          nationalId: m.nationalId,
          sex: m.sex,
          ageBand: m.ageBand,
          disability: m.disability,
          subCountyId: subCountyId[m.subCounty],
          mainSiteId: siteId.MRF,
          dateJoined: m.dateJoined,
          status: m.status,
          consentGiven: true,
          consentDate: m.dateJoined,
          ...by(coop),
        })
        .returning({ id: s.member.id })
      memberId[m.key] = row.id
    }

    /* truck trips: MRF trips by the clerk, dumpsite trips by the County officer */
    const tripId: Record<string, string> = {}
    await insertChunks(plan.trips, async (chunk) => {
      const rows = await tx
        .insert(s.truckTrip)
        .values(
          chunk.map((t) => ({
            tripDate: t.date,
            arrivalTime: t.time,
            vehicleId: vehicleId[t.vehicle],
            driverName: t.driver,
            originSubCountyId: subCountyId[t.origin],
            loadType: "mixed" as const,
            siteId: siteId[t.to],
            weightKg: t.kg,
            weightMethod: t.method,
            ...by(t.to === "MRF" ? clerk : county),
          }))
        )
        .returning({ id: s.truckTrip.id })
      chunk.forEach((t, i) => (tripId[t.key] = rows[i].id))
    })

    await insertChunks(plan.intakes, (chunk) =>
      tx.insert(s.intakeLoad).values(
        chunk.map((i) => ({
          intakeDate: i.date,
          intakeTime: i.time,
          route: i.route,
          sourceType: i.trip ? ("truck_trip" as const) : ("other" as const),
          truckTripId: i.trip ? tripId[i.trip] : null,
          originSiteId: i.from ? siteId[i.from] : null,
          siteId: siteId.MRF,
          weightKg: i.kg,
          weightMethod: i.method,
          ...by(clerk),
        }))
      )
    )

    for (const b of plan.sorting) {
      const [batch] = await tx
        .insert(s.sortingBatch)
        .values({ sortDate: b.date, residualKg: b.residualKg, residualMethod: b.residualMethod, siteId: siteId.MRF, ...by(clerk) })
        .returning({ id: s.sortingBatch.id })
      await tx.insert(s.sortingLine).values(b.lines.map((l) => ({ batchId: batch.id, materialId: materialId[l.material], weightKg: l.kg, weightMethod: l.method })))
    }

    for (const x of plan.sales) {
      const lines = x.lines.map((l) => ({ materialId: materialId[l.material], weightKg: l.kg, priceKesPerKg: l.price, lineTotalKes: multiplyDecimal(l.kg, l.price) }))
      const [row] = await tx
        .insert(s.sale)
        .values({
          saleDate: x.date,
          buyerId: buyerId[x.buyer],
          paymentStatus: x.paid ? "paid" : "pending",
          paymentMethod: x.method,
          totalKes: sumDecimal(lines.map((l) => l.lineTotalKes)),
          siteId: siteId.MRF,
          ...by(clerk),
        })
        .returning({ id: s.sale.id })
      await tx.insert(s.saleLine).values(lines.map((l) => ({ ...l, saleId: row.id })))
    }

    await insertChunks(plan.disposals, (chunk) =>
      tx.insert(s.disposal).values(
        chunk.map((d) => ({
          disposalDate: d.date,
          disposalSiteId: siteId[d.to],
          source: d.source,
          truckTripId: d.trip ? tripId[d.trip] : null,
          siteId: siteId[d.site],
          weightKg: d.kg,
          weightMethod: d.method,
          ...by(d.site === "MRF" ? clerk : county),
        }))
      )
    )

    await insertChunks(plan.deliveries, (chunk) =>
      tx.insert(s.memberDelivery).values(
        chunk.map((d) => ({
          deliveryDate: d.date,
          memberId: memberId[d.member],
          materialId: materialId[d.material],
          rateKesPerKg: d.rate,
          valueKes: multiplyDecimal(d.kg, d.rate),
          siteId: siteId.MRF,
          weightKg: d.kg,
          weightMethod: d.method,
          ...by(coop),
        }))
      )
    )

    await insertChunks(plan.payments, (chunk) =>
      tx.insert(s.memberPayment).values(
        chunk.map((p) => ({
          paymentDate: p.date,
          memberId: memberId[p.member],
          amountKes: p.kes,
          method: p.method,
          reference: p.reference,
          periodStart: p.periodStart,
          periodEnd: p.periodEnd,
          ...by(coop),
        }))
      )
    )

    return {
      accountsCreated,
      accountsKept,
      counts: {
        members: plan.members.length,
        trips: plan.trips.length,
        intakes: plan.intakes.length,
        sorting: plan.sorting.length,
        sales: plan.sales.length,
        disposals: plan.disposals.length,
        deliveries: plan.deliveries.length,
        payments: plan.payments.length,
      },
    }
  })
}

