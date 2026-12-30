/**
 * Next.js proxy (middleware) — guard portal routes.
 * Next 16 uses proxy.ts at project root in some setups; also export as middleware.
 */
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const COOKIE = "access_token";

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(COOKIE)?.value;

  const isAdmin = pathname.startsWith("/admin");
  const isOrg = pathname.startsWith("/org");
  const isChangePassword = pathname.startsWith("/change-password");
  const isAuthPage =
    pathname.startsWith("/login") ||
    pathname.startsWith("/signup") ||
    pathname.startsWith("/verify-otp");

  if ((isAdmin || isOrg) && !token) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  // Let page-level checks enforce must_change_password and role
  if (isAuthPage && token && !isChangePassword) {
    // optional: redirect logged-in users away from login
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/org/:path*", "/change-password"],
};

// Next.js middleware export alias
export { proxy as middleware };
