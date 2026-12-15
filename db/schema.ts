import { sql } from "drizzle-orm"
import {
  bigserial,
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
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
])

/** Timestamps are always stored with time zone; shown in Africa/Nairobi. */
const tstz = (name: string) => timestamp(name, { withTimezone: true, mode: "date" })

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
    // site_id (FK → site) is added in P2.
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
