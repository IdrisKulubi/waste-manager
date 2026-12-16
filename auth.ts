import NextAuth, { CredentialsSignin, type DefaultSession } from "next-auth"
import Credentials from "next-auth/providers/credentials"
import bcrypt from "bcryptjs"
import { eq, sql } from "drizzle-orm"
import db from "./db/drizzle"
import { appUser } from "./db/schema"
import { audit, ipFromHeaders } from "./src/lib/audit"
import { decideLogin, parseLoginIdentifier } from "./src/lib/auth/credentials"
import { isAppRole, type AppRole } from "./src/lib/auth/roles"

/**
 * Auth.js (NextAuth v5): username or phone + password only (ADM-01).
 * No self-registration, no social login (ADM-02). JWT sessions, 8 hours (§12.1 item 3).
 *
 * The token is only a hint for the proxy. Every page, action and route re-reads the
 * user from the database through src/lib/auth/session.ts, so a deactivated user or a
 * role change takes effect at once, not when the token expires.
 */

declare module "next-auth" {
  interface Session {
    user: {
      id: string
      username: string
      role: AppRole
      mustChangePassword: boolean
      siteId: string | null
    } & DefaultSession["user"]
  }
  interface User {
    username?: string
    role?: AppRole
    mustChangePassword?: boolean
    siteId?: string | null
  }
}

/** Shown to the person when their account is locked (ADM-09). */
class AccountLocked extends CredentialsSignin {
  code = "locked"
}

const SESSION_HOURS = 8

// Compared against when the username does not exist, so a wrong username takes
// as long as a wrong password (no way to probe which usernames exist).
const DUMMY_HASH = "$2b$12$ziR/Jjkj6pMfP4IRgOuA4e4mQGf.6qXeWsRaf5P8NBnNK4/NaK1Di"

export const { handlers, auth, signIn, signOut, unstable_update } = NextAuth({
  session: { strategy: "jwt", maxAge: SESSION_HOURS * 60 * 60 },
  jwt: { maxAge: SESSION_HOURS * 60 * 60 },
  pages: { signIn: "/login", error: "/login" },
  trustHost: true,
  providers: [
    Credentials({
      name: "Username or phone",
      credentials: {
        identifier: { label: "Username or phone number", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials, request) {
        const identifier = typeof credentials?.identifier === "string" ? credentials.identifier : ""
        const password = typeof credentials?.password === "string" ? credentials.password : ""
        const ip = ipFromHeaders(request.headers)
        const parsed = parseLoginIdentifier(identifier)
        if (!parsed || !password) return null

        const [user] = await db
          .select()
          .from(appUser)
          .where(
            parsed.kind === "phone"
              ? eq(appUser.phone, parsed.phone)
              : sql`lower(${appUser.username}) = ${parsed.username}`
          )
          .limit(1)

        if (!user) {
          await bcrypt.compare(password, DUMMY_HASH)
          await audit(db, {
            user: null,
            action: "login_failed",
            model: "user",
            changes: { reason: "unknown_user", identifier: identifier.trim().slice(0, 64) },
            ip,
          })
          return null
        }

        const passwordOk = await bcrypt.compare(password, user.passwordHash)
        const decision = decideLogin(user, passwordOk, new Date())
        const who = { id: user.id, username: user.username }

        if (decision.outcome === "success") {
          await db.transaction(async (tx) => {
            await tx.update(appUser).set(decision.update).where(eq(appUser.id, user.id))
            await audit(tx, { user: who, action: "login", model: "user", recordId: user.id, ip })
          })
          return {
            id: user.id,
            name: user.fullName,
            email: user.email,
            username: user.username,
            role: user.role,
            mustChangePassword: user.mustChangePassword,
            siteId: user.siteId ?? null,
          }
        }

        await db.transaction(async (tx) => {
          if (decision.update) {
            await tx.update(appUser).set(decision.update).where(eq(appUser.id, user.id))
          }
          await audit(tx, {
            user: who,
            action: "login_failed",
            model: "user",
            recordId: user.id,
            changes: {
              reason: decision.outcome,
              ...(decision.outcome === "bad_password" && decision.nowLocked ? { locked: true } : {}),
            },
            ip,
          })
        })

        if (decision.outcome === "locked" || (decision.outcome === "bad_password" && decision.nowLocked)) {
          throw new AccountLocked()
        }
        return null
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger }) {
      if (user) {
        token.sub = user.id
        token.username = user.username
        token.role = user.role
        token.mustChangePassword = user.mustChangePassword ?? false
        token.siteId = user.siteId ?? null
      }
      // After a password change or profile edit: re-read from the database,
      // never from data the browser sent.
      if (trigger === "update" && token.sub) {
        const [fresh] = await db
          .select({
            username: appUser.username,
            fullName: appUser.fullName,
            role: appUser.role,
            mustChangePassword: appUser.mustChangePassword,
            siteId: appUser.siteId,
          })
          .from(appUser)
          .where(eq(appUser.id, token.sub))
          .limit(1)
        if (fresh) {
          token.username = fresh.username
          token.name = fresh.fullName
          token.role = fresh.role
          token.mustChangePassword = fresh.mustChangePassword
          token.siteId = fresh.siteId
        }
      }
      return token
    },
    async session({ session, token }) {
      session.user.id = token.sub ?? ""
      session.user.username = typeof token.username === "string" ? token.username : ""
      session.user.role = isAppRole(token.role) ? token.role : "viewer"
      session.user.mustChangePassword = token.mustChangePassword === true
      session.user.siteId = typeof token.siteId === "string" ? token.siteId : null
      return session
    },
  },
})
