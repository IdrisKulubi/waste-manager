import { NextResponse } from "next/server"
import { unstable_update } from "@/auth"
import { homeForRole } from "@/lib/auth/roles"
import { getCurrentUser } from "@/lib/auth/session"

/**
 * Re-reads the session token from the database and goes home. Used when the token
 * is out of date (e.g. it still says "must change password" after it was changed).
 */
export async function GET(request: Request) {
  const user = await getCurrentUser()
  if (!user) return NextResponse.redirect(new URL("/api/session/end", request.url))
  await unstable_update({})
  return NextResponse.redirect(new URL(user.mustChangePassword ? "/change-password" : homeForRole(user.role), request.url))
}
