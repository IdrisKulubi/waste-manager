import { auth } from "@/auth";
import { NextResponse, type NextRequest } from "next/server";

// Public routes - accessible without authentication
const publicRoutes = ["/", "/login", "/signup", "/forgot-password", "/error"];


export async function proxy(request: NextRequest) {
  const session = await auth();
  const isAuth = !!session?.user;
  const pathname = request.nextUrl.pathname;

  // Public routes - allow access without authentication
  if (publicRoutes.some((route) => pathname === route)) {
    // Authenticated users visiting the login page go to their callback / home
    if (pathname === "/login" && isAuth) {
      const callbackUrl = request.nextUrl.searchParams.get("callbackUrl");
      if (callbackUrl && callbackUrl.startsWith("/") && !callbackUrl.startsWith("//") && callbackUrl !== "/login") {
        return NextResponse.redirect(new URL(callbackUrl, request.url));
      }
      return NextResponse.redirect(new URL("/post-login", request.url));
    }
    return NextResponse.next();
  }

  // Everything else requires a session (deny by default).
  if (!isAuth) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * 1. /api/ (API routes)
     * 2. /_next/ (Next.js internals)
     * 3. /static (public files)
     * 4. /*.* (files with extensions)
     */
    "/((?!api|_next/static|_next/image|favicon.ico|static|.*\\.).*)",
  ],
};
