import type { NextRequest, NextResponse } from "next/server"

/** Auth.js cookie names (plain, __Secure- / __Host- prefixed, and chunked .0 .1 …). */
const AUTH_COOKIE_RE = /^(__Secure-|__Host-)?(authjs|next-auth)\./

/**
 * Delete every Auth.js cookie on the response. Used to end a session that can no
 * longer be valid (old pre-P1 token, deactivated user) without relying on signOut(),
 * so a stale cookie can never cause a redirect loop.
 */
export function clearAuthCookies(request: NextRequest, response: NextResponse): NextResponse {
  for (const { name } of request.cookies.getAll()) {
    if (AUTH_COOKIE_RE.test(name)) response.cookies.delete(name)
  }
  return response
}
