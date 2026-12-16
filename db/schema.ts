import { sql } from "drizzle-orm"
import {
  type AnyPgColumn,
  bigserial,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgSequence,
  pgTable,
  primaryKey,
  text,
  time,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core"

/* ------------------------------------------------------------------ */
/* Enums                                                               */
/* ------------------------------------------------------------------ */

/** The six roles (requirements §3). Keep in step with APP_ROLES in src/lib/auth/roles.ts. */
export const appRoleEnum = pgEnum("app_role", [
  "sys_admin",
  "county_officer",
  "mrf_supervisor",
  "data_clerk",
  "coop_admin",
  "viewer",
])

/** Audit actions (requirements §6.4, ADM-07). */
export const auditActionEnum = pgEnum("audit_action", [
  "create",
  "update",
  "delete",
  "approve",
  "login",
  "login_failed",
  "logout",
  "password_change",
  "password_reset",
  "export",
  "restore",
])

/** Site types (requirements §6.1). */
export const siteTypeEnum = pgEnum("site_type", ["mrf", "dumpsite", "collection_point", "office"])

/** Material groups: drive chart colours and report totals (DESIGN.md §3.3). */
export const materialGroupEnum = pgEnum("material_group", [
  "organic",
  "paper",
  "plastics",
  "glass",
  "metals",
  "other",
  "residual",
])

export const vehicleTypeEnum = pgEnum("vehicle_type", ["truck", "tractor", "tuk_tuk", "handcart", "other"])
export const vehicleOwnerEnum = pgEnum("vehicle_owner", ["county", "cbo", "private", "cooperative"])
/** DQ-02: every weight says how it was obtained. No default: the user must choose. */
export const weightMethodEnum = pgEnum("weight_method", ["weighed", "estimated"])

/** INT-01 routes: A = mixed truck load; B = dry recyclables recovered at a dumpsite. */
export const intakeRouteEnum = pgEnum("intake_route", ["A", "B"])

/** INT-01 where an intake load came from. */
export const intakeSourceEnum = pgEnum("intake_source", ["truck_trip", "member_delivery", "other"])

/** DSP-01 what was disposed. */
export const disposalSourceEnum = pgEnum("disposal_source", ["mrf_residual", "direct_truck", "other"])

/** SAL-01 */
export const paymentStatusEnum = pgEnum("payment_status", ["paid", "pending"])
export const paymentMethodEnum = pgEnum("payment_method", ["cash", "mpesa", "bank"])

/** Member register (MEM-01, §6.3). Disability uses the Washington Group answers. */
export const memberSexEnum = pgEnum("member_sex", ["female", "male", "prefer_not_to_say"])
export const ageBandEnum = pgEnum("age_band", ["18-24", "25-34", "35-54", "55+"])
export const disabilityEnum = pgEnum("disability", ["none", "some", "a_lot", "cannot"])
export const memberStatusEnum = pgEnum("member_status", ["active", "inactive", "left"])

/** TRK-01 load types. */
export const loadTypeEnum = pgEnum("load_type", ["mixed", "sorted", "residual"])

export const buyerTypeEnum = pgEnum("buyer_type", ["recycler", "aggregator", "pro", "composter", "other"])

/** Timestamps are always stored with time zone; shown in Africa/Nairobi. */
const tstz = (name: string) => timestamp(name, { withTimezone: true, mode: "date" })

/** Columns every reference table has: soft on/off switch and who changed it when (ADM-06). */
const referenceColumns = () => ({
  active: boolean("active").notNull().default(true),
  createdAt: tstz("created_at").notNull().defaultNow(),
  updatedAt: tstz("updated_at").notNull().defaultNow(),
  createdById: uuid("created_by_id"),
  updatedById: uuid("updated_by_id"),
})

/* ------------------------------------------------------------------ */
/* Reference data (requirements §6.1, ADM-06)                          */
/* Rows are never hard-deleted once used: every FK to them is RESTRICT. */
/* ------------------------------------------------------------------ */

export const subCounty = pgTable(
  "sub_county",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    ...referenceColumns(),
  },
  (t) => [uniqueIndex("sub_county_name_uq").on(sql`lower(${t.name})`)]
)

export const ward = pgTable(
  "ward",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    subCountyId: uuid("sub_county_id")
      .notNull()
      .references(() => subCounty.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    ...referenceColumns(),
  },
  (t) => [uniqueIndex("ward_name_uq").on(t.subCountyId, sql`lower(${t.name})`)]
)

export const site = pgTable(
  "site",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    type: siteTypeEnum("type").notNull(),
    /** Optional for now: the seeded sites' sub-counties are not confirmed yet (decision 16 Dec 2026). */
    subCountyId: uuid("sub_county_id").references(() => subCounty.id, { onDelete: "restrict" }),
    wardId: uuid("ward_id").references(() => ward.id, { onDelete: "restrict" }),
    gpsLat: numeric("gps_lat", { precision: 9, scale: 6 }),
    gpsLng: numeric("gps_lng", { precision: 9, scale: 6 }),
    ...referenceColumns(),
  },
  (t) => [
    uniqueIndex("site_name_uq").on(sql`lower(${t.name})`),
    check("site_gps_lat_ck", sql`${t.gpsLat} is null or ${t.gpsLat} between -90 and 90`),
    check("site_gps_lng_ck", sql`${t.gpsLng} is null or ${t.gpsLng} between -180 and 180`),
    check("site_gps_pair_ck", sql`(${t.gpsLat} is null) = (${t.gpsLng} is null)`),
  ]
)

export const materialCategory = pgTable(
  "material_category",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Short upper-case code, e.g. PET. */
    code: text("code").notNull(),
    name: text("name").notNull(),
    nameSw: text("name_sw"),
    group: materialGroupEnum("group").notNull(),
    isRecyclable: boolean("is_recyclable").notNull().default(true),
    isOrganic: boolean("is_organic").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    ...referenceColumns(),
  },
  (t) => [uniqueIndex("material_category_code_uq").on(t.code), index("material_category_sort_idx").on(t.sortOrder)]
)

export const vehicle = pgTable(
  "vehicle",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Stored upper-case without spaces, e.g. KBZ123A; shown as "KBZ 123A". */
    registration: text("registration").notNull(),
    type: vehicleTypeEnum("type").notNull(),
    owner: vehicleOwnerEnum("owner").notNull(),
    capacityKg: numeric("capacity_kg", { precision: 12, scale: 2 }),
    ...referenceColumns(),
  },
  (t) => [
    uniqueIndex("vehicle_registration_uq").on(t.registration),
    check("vehicle_capacity_ck", sql`${t.capacityKg} is null or ${t.capacityKg} > 0`),
  ]
)

export const buyer = pgTable(
  "buyer",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    type: buyerTypeEnum("type").notNull(),
    contactPerson: text("contact_person"),
    /** E.164 (§7.1). */
    phone: text("phone"),
    kraPin: text("kra_pin"),
    ...referenceColumns(),
  },
  (t) => [uniqueIndex("buyer_name_uq").on(sql`lower(${t.name})`)]
)

/** Which materials a buyer takes (M2M). */
export const buyerMaterial = pgTable(
  "buyer_material",
  {
    buyerId: uuid("buyer_id")
      .notNull()
      .references(() => buyer.id, { onDelete: "cascade" }),
    materialId: uuid("material_id")
      .notNull()
      .references(() => materialCategory.id, { onDelete: "restrict" }),
  },
  (t) => [primaryKey({ columns: [t.buyerId, t.materialId] })]
)

export type SubCountyRow = typeof subCounty.$inferSelect
export type WardRow = typeof ward.$inferSelect
export type SiteRow = typeof site.$inferSelect
export type MaterialCategoryRow = typeof materialCategory.$inferSelect
export type VehicleRow = typeof vehicle.$inferSelect
export type BuyerRow = typeof buyer.$inferSelect

/* ------------------------------------------------------------------ */
/* Users (ADM-01 … ADM-05, ADM-09)                                     */
/* ------------------------------------------------------------------ */

export const appUser = pgTable(
  "app_user",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Lower-case, 3–32 chars: letters, digits, dot, dash, underscore. */
    username: text("username").notNull(),
    fullName: text("full_name").notNull(),
    /** E.164, e.g. +254712345678. Optional, unique when present. */
    phone: text("phone"),
    email: text("email"),
    passwordHash: text("password_hash").notNull(),
    role: appRoleEnum("role").notNull(),
    /** Required for site-bound roles, empty for the others (ADM-03). */
    siteId: uuid("site_id").references(() => site.id, { onDelete: "restrict" }),
    isActive: boolean("is_active").notNull().default(true),
    mustChangePassword: boolean("must_change_password").notNull().default(true),
    failedLoginCount: integer("failed_login_count").notNull().default(0),
    lockedUntil: tstz("locked_until"),
    lastLogin: tstz("last_login"),
    passwordChangedAt: tstz("password_changed_at"),
    createdAt: tstz("created_at").notNull().defaultNow(),
    updatedAt: tstz("updated_at").notNull().defaultNow(),
    createdById: uuid("created_by_id"),
    updatedById: uuid("updated_by_id"),
  },
  (t) => [
    uniqueIndex("app_user_username_uq").on(sql`lower(${t.username})`),
    uniqueIndex("app_user_phone_uq").on(t.phone),
    uniqueIndex("app_user_email_uq").on(sql`lower(${t.email})`),
    index("app_user_role_idx").on(t.role),
    /* ADM-03: site-bound roles (MRF supervisor, data clerk) have exactly one site; other roles none. */
    check("app_user_site_role_ck", sql`(${t.siteId} is not null) = (${t.role} in ('mrf_supervisor', 'data_clerk'))`),
  ]
)

export type AppUserRow = typeof appUser.$inferSelect
export type NewAppUserRow = typeof appUser.$inferInsert

/* ------------------------------------------------------------------ */
/* Audit log (ADM-07, ADM-08)                                          */
/* ------------------------------------------------------------------ */

export const auditLog = pgTable(
  "audit_log",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    at: tstz("at").notNull().defaultNow(),
    /** Null for failed logins with an unknown username, or system jobs. */
    userId: uuid("user_id").references(() => appUser.id, { onDelete: "set null" }),
    /** Snapshot, so the entry stays readable if the user is renamed. */
    username: text("username"),
    action: auditActionEnum("action").notNull(),
    /** Record type, e.g. "user", "truck_trip". */
    model: text("model").notNull(),
    recordId: text("record_id"),
    /** { before, after } for changes; { reason } for failed logins etc. */
    changes: jsonb("changes").$type<Record<string, unknown>>(),
    ipAddress: text("ip_address"),
  },
  (t) => [
    index("audit_log_at_idx").on(t.at),
    index("audit_log_user_idx").on(t.userId),
    index("audit_log_model_record_idx").on(t.model, t.recordId),
    index("audit_log_action_idx").on(t.action),
  ]
)

export type AuditLogRow = typeof auditLog.$inferSelect

/* ------------------------------------------------------------------ */
/* Operational records (requirements §6.2) — shared column set (P3)    */
/* ------------------------------------------------------------------ */

/**
 * Columns every operational record has: its site, its weight and how it was
 * obtained, who created/changed it, and soft delete (DQ-04). Spread into each table:
 *
 *   pgTable("truck_trip", { id: ..., ...operationalColumns(), tripDate: ... })
 *
 * Every list, total and indicator query must add notDeleted(table) (src/lib/records/query.ts).
 */
export const operationalColumns = () => ({
  ...recordColumns(),
  weightKg: numeric("weight_kg", { precision: 12, scale: 2 }).notNull(),
  weightMethod: weightMethodEnum("weight_method").notNull(),
})

/**
 * The part every record has, with or without a single weight: its site, notes, who
 * created/changed it, and soft delete. Records with lines (sorting, sales) use this
 * and carry weights on their lines.
 */
export const recordColumns = () => ({
  siteId: uuid("site_id")
    .notNull()
    .references(() => site.id, { onDelete: "restrict" }),
  notes: text("notes"),
  createdAt: tstz("created_at").notNull().defaultNow(),
  createdById: uuid("created_by_id")
    .notNull()
    .references(() => appUser.id, { onDelete: "restrict" }),
  updatedAt: tstz("updated_at").notNull().defaultNow(),
  updatedById: uuid("updated_by_id").references(() => appUser.id, { onDelete: "restrict" }),
  isDeleted: boolean("is_deleted").notNull().default(false),
  deletedReason: text("deleted_reason"),
  deletedAt: tstz("deleted_at"),
  deletedById: uuid("deleted_by_id").references(() => appUser.id, { onDelete: "restrict" }),
})

/** Checks every operational table carries (weight > 0; a deleted row has a reason). */
const operationalChecks = (name: string, t: { weightKg: AnyPgColumn; isDeleted: AnyPgColumn; deletedReason: AnyPgColumn }) => [
  check(`${name}_weight_ck`, sql`${t.weightKg} > 0`),
  deletedCheck(name, t),
]

/** A deleted row always has a reason (DQ-04). */
const deletedCheck = (name: string, t: { isDeleted: AnyPgColumn; deletedReason: AnyPgColumn }) =>
  check(`${name}_deleted_ck`, sql`not ${t.isDeleted} or (${t.deletedReason} is not null and length(trim(${t.deletedReason})) > 0)`)

/** TRK-01: one truck arriving at a site. `site_id` is the destination site. */
export const truckTrip = pgTable(
  "truck_trip",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tripDate: date("trip_date", { mode: "string" }).notNull(),
    /** Local (Nairobi) arrival time, "HH:MM". */
    arrivalTime: time("arrival_time").notNull(),
    vehicleId: uuid("vehicle_id")
      .notNull()
      .references(() => vehicle.id, { onDelete: "restrict" }),
    driverName: text("driver_name"),
    originSubCountyId: uuid("origin_sub_county_id")
      .notNull()
      .references(() => subCounty.id, { onDelete: "restrict" }),
    originWardId: uuid("origin_ward_id").references(() => ward.id, { onDelete: "restrict" }),
    loadType: loadTypeEnum("load_type").notNull(),
    ...operationalColumns(),
  },
  (t) => [
    index("truck_trip_site_date_idx").on(t.siteId, t.tripDate),
    index("truck_trip_vehicle_date_idx").on(t.vehicleId, t.tripDate),
    index("truck_trip_date_idx").on(t.tripDate),
    ...operationalChecks("truck_trip", t),
  ]
)

export type TruckTripRow = typeof truckTrip.$inferSelect

/**
 * INT-01: a load received at an MRF. `site_id` is the receiving MRF.
 * Route A may link one truck trip whose destination is that MRF (INT-02);
 * route B needs the dumpsite it came from (§7.1).
 */
export const intakeLoad = pgTable(
  "intake_load",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    intakeDate: date("intake_date", { mode: "string" }).notNull(),
    intakeTime: time("intake_time").notNull(),
    route: intakeRouteEnum("route").notNull(),
    sourceType: intakeSourceEnum("source_type").notNull(),
    truckTripId: uuid("truck_trip_id").references(() => truckTrip.id, { onDelete: "restrict" }),
    originSiteId: uuid("origin_site_id").references(() => site.id, { onDelete: "restrict" }),
    ...operationalColumns(),
  },
  (t) => [
    index("intake_load_site_date_idx").on(t.siteId, t.intakeDate),
    index("intake_load_date_idx").on(t.intakeDate),
    // A truck trip is received once (deleted intakes free the trip again).
    uniqueIndex("intake_load_trip_uq").on(t.truckTripId).where(sql`${t.truckTripId} is not null and not ${t.isDeleted}`),
    check("intake_load_trip_source_ck", sql`${t.truckTripId} is null or ${t.sourceType} = 'truck_trip'`),
    check("intake_load_route_b_ck", sql`${t.route} <> 'B' or ${t.originSiteId} is not null`),
    ...operationalChecks("intake_load", t),
  ]
)

/**
 * DSP-01: residual waste taken to a dumpsite. `site_id` is the site the record
 * belongs to (the MRF for MRF residual; used for site scoping); `disposal_site_id`
 * is the dumpsite it went to.
 */
export const disposal = pgTable(
  "disposal",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    disposalDate: date("disposal_date", { mode: "string" }).notNull(),
    disposalSiteId: uuid("disposal_site_id")
      .notNull()
      .references(() => site.id, { onDelete: "restrict" }),
    source: disposalSourceEnum("source").notNull(),
    truckTripId: uuid("truck_trip_id").references(() => truckTrip.id, { onDelete: "restrict" }),
    ...operationalColumns(),
  },
  (t) => [
    index("disposal_site_date_idx").on(t.siteId, t.disposalDate),
    index("disposal_dsite_date_idx").on(t.disposalSiteId, t.disposalDate),
    ...operationalChecks("disposal", t),
  ]
)

export type IntakeLoadRow = typeof intakeLoad.$inferSelect
export type DisposalRow = typeof disposal.$inferSelect

/**
 * SRT-01: one sorting session at an MRF. Recovered kg are on its lines (one per
 * material); what was rejected is `residual_kg`. May link the intake load it sorted.
 */
export const sortingBatch = pgTable(
  "sorting_batch",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sortDate: date("sort_date", { mode: "string" }).notNull(),
    intakeLoadId: uuid("intake_load_id").references(() => intakeLoad.id, { onDelete: "restrict" }),
    residualKg: numeric("residual_kg", { precision: 12, scale: 2 }).notNull().default("0"),
    /** Required when residual_kg > 0 (DQ-02). */
    residualMethod: weightMethodEnum("residual_method"),
    ...recordColumns(),
  },
  (t) => [
    index("sorting_batch_site_date_idx").on(t.siteId, t.sortDate),
    index("sorting_batch_date_idx").on(t.sortDate),
    check("sorting_batch_residual_ck", sql`${t.residualKg} >= 0 and (${t.residualKg} = 0 or ${t.residualMethod} is not null)`),
    deletedCheck("sorting_batch", t),
  ]
)

export const sortingLine = pgTable(
  "sorting_line",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    batchId: uuid("batch_id")
      .notNull()
      .references(() => sortingBatch.id, { onDelete: "cascade" }),
    materialId: uuid("material_id")
      .notNull()
      .references(() => materialCategory.id, { onDelete: "restrict" }),
    weightKg: numeric("weight_kg", { precision: 12, scale: 2 }).notNull(),
    weightMethod: weightMethodEnum("weight_method").notNull(),
  },
  (t) => [
    uniqueIndex("sorting_line_material_uq").on(t.batchId, t.materialId),
    index("sorting_line_material_idx").on(t.materialId),
    check("sorting_line_weight_ck", sql`${t.weightKg} > 0`),
  ]
)

/** SAL-01: one sale to a buyer. `total_kes` = Σ line totals, always computed on the server. */
export const sale = pgTable(
  "sale",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    saleDate: date("sale_date", { mode: "string" }).notNull(),
    buyerId: uuid("buyer_id")
      .notNull()
      .references(() => buyer.id, { onDelete: "restrict" }),
    /** Receipt, invoice or delivery note number. */
    referenceNo: text("reference_no"),
    paymentStatus: paymentStatusEnum("payment_status").notNull(),
    paymentMethod: paymentMethodEnum("payment_method"),
    totalKes: numeric("total_kes", { precision: 14, scale: 2 }).notNull(),
    ...recordColumns(),
  },
  (t) => [
    index("sale_site_date_idx").on(t.siteId, t.saleDate),
    index("sale_buyer_idx").on(t.buyerId, t.saleDate),
    check("sale_total_ck", sql`${t.totalKes} >= 0`),
    check("sale_paid_method_ck", sql`${t.paymentStatus} <> 'paid' or ${t.paymentMethod} is not null`),
    deletedCheck("sale", t),
  ]
)

export const saleLine = pgTable(
  "sale_line",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    saleId: uuid("sale_id")
      .notNull()
      .references(() => sale.id, { onDelete: "cascade" }),
    materialId: uuid("material_id")
      .notNull()
      .references(() => materialCategory.id, { onDelete: "restrict" }),
    weightKg: numeric("weight_kg", { precision: 12, scale: 2 }).notNull(),
    priceKesPerKg: numeric("price_kes_per_kg", { precision: 12, scale: 2 }).notNull(),
    lineTotalKes: numeric("line_total_kes", { precision: 14, scale: 2 }).notNull(),
  },
  (t) => [
    uniqueIndex("sale_line_material_uq").on(t.saleId, t.materialId),
    index("sale_line_material_idx").on(t.materialId),
    check("sale_line_weight_ck", sql`${t.weightKg} > 0`),
    check("sale_line_price_ck", sql`${t.priceKesPerKg} > 0`),
  ]
)

export type SortingBatchRow = typeof sortingBatch.$inferSelect
export type SaleRow = typeof sale.$inferSelect


/* ------------------------------------------------------------ cooperative (P6) */

/** Feeds member_no: TTC-0001, TTC-0002, … (never reused). */
export const memberNoSeq = pgSequence("member_no_seq", { startWith: 1 })

/**
 * Lean member register (MEM-01). Personal data (§12.3): only the cooperative
 * administrator and system administrator see these fields; other roles get
 * name + member number in pickers. No soft delete: status "left" ends membership.
 */
export const member = pgTable(
  "member",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    memberNo: text("member_no")
      .notNull()
      .default(sql`('TTC-' || lpad(nextval('member_no_seq')::text, 4, '0'))`),
    fullName: text("full_name").notNull(),
    nationalId: text("national_id"),
    /** E.164 (§7.1). Optional: not every member has a phone. */
    phone: text("phone"),
    sex: memberSexEnum("sex").notNull(),
    ageBand: ageBandEnum("age_band").notNull(),
    disability: disabilityEnum("disability").notNull(),
    subCountyId: uuid("sub_county_id")
      .notNull()
      .references(() => subCounty.id, { onDelete: "restrict" }),
    mainSiteId: uuid("main_site_id")
      .notNull()
      .references(() => site.id, { onDelete: "restrict" }),
    dateJoined: date("date_joined").notNull(),
    status: memberStatusEnum("status").notNull().default("active"),
    consentGiven: boolean("consent_given").notNull().default(false),
    consentDate: date("consent_date"),
    notes: text("notes"),
    createdAt: tstz("created_at").notNull().defaultNow(),
    createdById: uuid("created_by_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "restrict" }),
    updatedAt: tstz("updated_at").notNull().defaultNow(),
    updatedById: uuid("updated_by_id").references(() => appUser.id, { onDelete: "restrict" }),
  },
  (t) => [
    uniqueIndex("member_no_uq").on(t.memberNo),
    uniqueIndex("member_national_id_uq").on(t.nationalId).where(sql`${t.nationalId} is not null`),
    index("member_name_idx").on(sql`lower(${t.fullName})`),
    index("member_site_idx").on(t.mainSiteId),
    check("member_consent_ck", sql`${t.consentGiven} = (${t.consentDate} is not null)`),
  ]
)

/** Materials a member collects (M2M). */
export const memberMaterial = pgTable(
  "member_material",
  {
    memberId: uuid("member_id")
      .notNull()
      .references(() => member.id, { onDelete: "cascade" }),
    materialId: uuid("material_id")
      .notNull()
      .references(() => materialCategory.id, { onDelete: "restrict" }),
  },
  (t) => [primaryKey({ columns: [t.memberId, t.materialId] })]
)

/** A member's delivery of one material (DEL-01). A multi-material entry saves one row per material. */
export const memberDelivery = pgTable(
  "member_delivery",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    ...operationalColumns(),
    deliveryDate: date("delivery_date").notNull(),
    memberId: uuid("member_id")
      .notNull()
      .references(() => member.id, { onDelete: "restrict" }),
    materialId: uuid("material_id")
      .notNull()
      .references(() => materialCategory.id, { onDelete: "restrict" }),
    rateKesPerKg: numeric("rate_kes_per_kg", { precision: 12, scale: 2 }),
    /** kg × rate, calculated on the server; null when there is no rate. */
    valueKes: numeric("value_kes", { precision: 14, scale: 2 }),
    intakeLoadId: uuid("intake_load_id").references(() => intakeLoad.id, { onDelete: "restrict" }),
  },
  (t) => [
    index("member_delivery_date_idx").on(t.deliveryDate),
    index("member_delivery_member_idx").on(t.memberId, t.deliveryDate),
    index("member_delivery_site_idx").on(t.siteId, t.deliveryDate),
    ...operationalChecks("member_delivery", t),
    check("member_delivery_rate_ck", sql`${t.rateKesPerKg} is null or ${t.rateKesPerKg} > 0`),
    check("member_delivery_value_ck", sql`(${t.rateKesPerKg} is null) = (${t.valueKes} is null)`),
  ]
)

/** A payment to a member (MEM-04). A record only: no payment integration. Not site-bound. */
export const memberPayment = pgTable(
  "member_payment",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    paymentDate: date("payment_date").notNull(),
    memberId: uuid("member_id")
      .notNull()
      .references(() => member.id, { onDelete: "restrict" }),
    amountKes: numeric("amount_kes", { precision: 14, scale: 2 }).notNull(),
    method: paymentMethodEnum("method").notNull(),
    reference: text("reference"),
    periodStart: date("period_start"),
    periodEnd: date("period_end"),
    notes: text("notes"),
    createdAt: tstz("created_at").notNull().defaultNow(),
    createdById: uuid("created_by_id")
      .notNull()
      .references(() => appUser.id, { onDelete: "restrict" }),
    updatedAt: tstz("updated_at").notNull().defaultNow(),
    updatedById: uuid("updated_by_id").references(() => appUser.id, { onDelete: "restrict" }),
    isDeleted: boolean("is_deleted").notNull().default(false),
    deletedReason: text("deleted_reason"),
    deletedAt: tstz("deleted_at"),
    deletedById: uuid("deleted_by_id").references(() => appUser.id, { onDelete: "restrict" }),
  },
  (t) => [
    index("member_payment_member_idx").on(t.memberId, t.paymentDate),
    index("member_payment_date_idx").on(t.paymentDate),
    check("member_payment_amount_ck", sql`${t.amountKes} > 0`),
    check("member_payment_period_ck", sql`${t.periodStart} is null or ${t.periodEnd} is null or ${t.periodStart} <= ${t.periodEnd}`),
    deletedCheck("member_payment", t),
  ]
)

export type MemberRow = typeof member.$inferSelect
export type MemberDeliveryRow = typeof memberDelivery.$inferSelect
export type MemberPaymentRow = typeof memberPayment.$inferSelect
