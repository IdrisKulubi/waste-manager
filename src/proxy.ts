import { NextResponse, type NextRequest } from "next/server"
import { auth } from "@/auth"
import { clearAuthCookies } from "@/lib/auth/cookies"
import { homeForRole } from "@/lib/auth/roles"

/**
 * First line of defence only: redirects signed-out people to /login and sends a
 * pending forced password change to /change-password. Every page, action and
 * route checks again on the server (src/lib/auth/session.ts), never trusting this.
 */

const PUBLIC_PATHS = new Set(["/login"])
const PASSWORD_CHANGE_PATH = "/change-password"
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function safeCallback(value: string | null): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value === "/login") return null
  return value
}

export async function proxy(request: NextRequest) {
  const session = await auth()
  const { pathname, search } = request.nextUrl

  // A token from before P1 (no username, or a non-uuid id) can never match a user:
  // drop it and treat the visitor as signed out, instead of looping.
  const stale = !!session?.user?.id && (!session.user.username || !UUID_RE.test(session.user.id))
  if (stale) {
    return clearAuthCookies(request, NextResponse.redirect(new URL("/login", request.url)))
  }
  const user = session?.user

  // Development-only design pages (/dev/...): never public in production (the pages 404 there too).
  if (process.env.NODE_ENV === "development" && pathname.startsWith("/dev/")) return NextResponse.next()

  if (PUBLIC_PATHS.has(pathname)) {
    if (user?.id) {
      const target = user.mustChangePassword
        ? PASSWORD_CHANGE_PATH
        : (safeCallback(request.nextUrl.searchParams.get("callbackUrl")) ?? homeForRole(user.role))
      return NextResponse.redirect(new URL(target, request.url))
    }
    return NextResponse.next()
  }

  if (!user?.id) {
    const loginUrl = new URL("/login", request.url)
    if (pathname !== "/") loginUrl.searchParams.set("callbackUrl", pathname + search)
    return NextResponse.redirect(loginUrl)
  }

  if (user.mustChangePassword && pathname !== PASSWORD_CHANGE_PATH) {
    return NextResponse.redirect(new URL(PASSWORD_CHANGE_PATH, request.url))
  }

  if (pathname === "/") {
    return NextResponse.redirect(new URL(homeForRole(user.role), request.url))
  }

  // Role checks happen on the server in each page (requireRole → 403), using the
  // role from the database, not the token.
  return NextResponse.next()
}

export const config = {
  matcher: [
    // Everything except API routes, Next.js internals and files with an extension.
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.).*)",
  ],
}
