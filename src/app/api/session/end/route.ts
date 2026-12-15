import { NextResponse, type NextRequest } from "next/server"
import { clearAuthCookies } from "@/lib/auth/cookies"

/**
 * Ends a session whose user is no longer allowed in (deactivated, deleted, or a
 * token from before P1). requireUser() sends such requests here. The cookies are
 * deleted directly, so the still-valid token cannot bounce between /login and home.
 */
export function GET(request: NextRequest) {
  return clearAuthCookies(request, NextResponse.redirect(new URL("/login", request.url)))
}
