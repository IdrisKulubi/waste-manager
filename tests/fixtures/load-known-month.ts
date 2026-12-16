/**
 * Loads the known-month fixture (known-month.ts) into a database.
 *
 * Reference data (sub-counties, sites, materials, vehicle, buyers) is found by its
 * natural key and only created when missing, so this works on an empty test
 * database and on a copy of the real one (a Neon test branch). Records are always
 * new; loading twice is refused (members FIX0001… already exist).
 */
import { eq, inArray, sql } from "drizzle-orm"
import type { Database } from "../../db/drizzle"
import * as s from "../../db/schema"
import { multiplyDecimal, sumDecimal } from "../../src/lib/decimal"
import * as F from "./known-month"

export async function loadKnownMonth(db: Database, createdById: string) {
  const already = await db.select({ id: s.member.id }).from(s.member).where(inArray(s.member.nationalId, F.MEMBERS.map((m) => m.nationalId)))
  if (already.length > 0) throw new Error("The known-month fixture is already loaded in this database.")

  return db.transaction(async (tx) => {
    /* reference data: find or create */
    const subCountyId: Record<string, string> = {}
    for (const name of F.SUB_COUNTIES) {
      const [found] = await tx.select({ id: s.subCounty.id }).from(s.subCounty).where(sql`lower(${s.subCounty.name}) = lower(${name})`)
      subCountyId[name] = found?.id ?? (await tx.insert(s.subCounty).values({ name }).returning({ id: s.subCounty.id }))[0].id
    }
    const siteId: Record<string, string> = {}
    for (const x of F.SITES) {
      const [found] = await tx.select({ id: s.site.id }).from(s.site).where(sql`lower(${s.site.name}) = lower(${x.name})`)
      siteId[x.name] =
        found?.id ?? (await tx.insert(s.site).values({ name: x.name, type: x.type, subCountyId: subCountyId[x.subCounty] }).returning({ id: s.site.id }))[0].id
    }
    const materialId: Record<string, string> = {}
    for (const m of F.MATERIALS) {
      const [found] = await tx.select({ id: s.materialCategory.id }).from(s.materialCategory).where(eq(s.materialCategory.code, m.code))
      materialId[m.code] = found?.id ?? (await tx.insert(s.materialCategory).values(m).returning({ id: s.materialCategory.id }))[0].id
    }
    const [vehicleFound] = await tx.select({ id: s.vehicle.id }).from(s.vehicle).where(eq(s.vehicle.registration, F.VEHICLE.registration))
    const vehicleId = vehicleFound?.id ?? (await tx.insert(s.vehicle).values(F.VEHICLE).returning({ id: s.vehicle.id }))[0].id
    const buyerId: Record<string, string> = {}
    for (const b of F.BUYERS) {
      const [found] = await tx.select({ id: s.buyer.id }).from(s.buyer).where(sql`lower(${s.buyer.name}) = lower(${b.name})`)
      buyerId[b.key] = found?.id ?? (await tx.insert(s.buyer).values({ name: b.name, type: b.type }).returning({ id: s.buyer.id }))[0].id
    }

    const base = { createdById, notes: F.FIXTURE_TAG }
    const deleted = (d?: boolean) => (d ? { isDeleted: true, deletedReason: "Fixture: deleted on purpose", deletedAt: new Date(), deletedById: createdById } : {})

    /* members */
    const memberId: Record<string, string> = {}
    for (const m of F.MEMBERS) {
      const [row] = await tx
        .insert(s.member)
        .values({
          fullName: m.fullName,
          nationalId: m.nationalId,
          sex: m.sex,
          ageBand: m.ageBand,
          disability: m.disability,
          subCountyId: subCountyId.Voi,
          mainSiteId: siteId.MRF,
          dateJoined: "2026-09-01",
          status: "active",
          consentGiven: true,
          consentDate: "2026-09-01",
          ...base,
        })
        .returning({ id: s.member.id })
      memberId[m.key] = row.id
    }

    /* truck trips */
    const tripId: Record<string, string> = {}
    for (const t of F.TRUCK_TRIPS) {
      const [row] = await tx
        .insert(s.truckTrip)
        .values({
          tripDate: t.date,
          arrivalTime: "09:00",
          vehicleId,
          originSubCountyId: subCountyId[t.origin],
          loadType: "mixed",
          siteId: siteId[t.to],
          weightKg: t.kg,
          weightMethod: t.method,
          ...base,
          ...deleted("deleted" in t && t.deleted),
        })
        .returning({ id: s.truckTrip.id })
      tripId[t.key] = row.id
    }

    /* intake */
    for (const i of F.INTAKES) {
      await tx.insert(s.intakeLoad).values({
        intakeDate: i.date,
        intakeTime: "10:00",
        route: i.route as "A" | "B",
        sourceType: "trip" in i ? "truck_trip" : "other",
        truckTripId: "trip" in i ? tripId[i.trip as string] : null,
        originSiteId: "from" in i ? siteId[i.from as string] : null,
        siteId: siteId.MRF,
        weightKg: i.kg,
        weightMethod: i.method,
        ...base,
        ...deleted("deleted" in i && i.deleted),
      })
    }

    /* sorting */
    for (const b of F.SORTING) {
      const [batch] = await tx
        .insert(s.sortingBatch)
        .values({ sortDate: b.date, residualKg: b.residual.kg, residualMethod: b.residual.method, siteId: siteId.MRF, ...base, ...deleted("deleted" in b && b.deleted) })
        .returning({ id: s.sortingBatch.id })
      await tx.insert(s.sortingLine).values(b.lines.map((l) => ({ batchId: batch.id, materialId: materialId[l.material], weightKg: l.kg, weightMethod: l.method })))
    }

    /* sales */
    for (const x of F.SALES) {
      const lines = x.lines.map((l) => ({ materialId: materialId[l.material], weightKg: l.kg, priceKesPerKg: l.price, lineTotalKes: multiplyDecimal(l.kg, l.price) }))
      const [row] = await tx
        .insert(s.sale)
        .values({
          saleDate: x.date,
          buyerId: buyerId[x.buyer],
          paymentStatus: "paid",
          paymentMethod: "cash",
          totalKes: sumDecimal(lines.map((l) => l.lineTotalKes)),
          siteId: siteId.MRF,
          ...base,
          ...deleted("deleted" in x && x.deleted),
        })
        .returning({ id: s.sale.id })
      await tx.insert(s.saleLine).values(lines.map((l) => ({ ...l, saleId: row.id })))
    }

    /* disposal */
    for (const d of F.DISPOSALS) {
      await tx.insert(s.disposal).values({
        disposalDate: d.date,
        disposalSiteId: siteId[d.to],
        source: d.source as "mrf_residual" | "direct_truck" | "other",
        truckTripId: "trip" in d ? tripId[d.trip as string] : null,
        siteId: siteId[d.site],
        weightKg: d.kg,
        weightMethod: d.method,
        ...base,
        ...deleted("deleted" in d && d.deleted),
      })
    }

    /* member deliveries */
    for (const d of F.DELIVERIES) {
      const rate = "rate" in d ? (d.rate as string) : null
      await tx.insert(s.memberDelivery).values({
        deliveryDate: d.date,
        memberId: memberId[d.member],
        materialId: materialId[d.material],
        rateKesPerKg: rate,
        valueKes: rate ? multiplyDecimal(d.kg, rate) : null,
        siteId: siteId.MRF,
        weightKg: d.kg,
        weightMethod: d.method,
        ...base,
        ...deleted("deleted" in d && d.deleted),
      })
    }

    /* payments */
    for (const p of F.PAYMENTS) {
      await tx.insert(s.memberPayment).values({
        paymentDate: p.date,
        memberId: memberId[p.member],
        amountKes: p.kes,
        method: p.method as "cash" | "mpesa",
        ...base,
        ...deleted("deleted" in p && p.deleted),
      })
    }

    return { siteId, materialId, subCountyId, memberId }
  })
}
