import { NextRequest, NextResponse } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

export function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/services/chat")) {
    return NextResponse.redirect(new URL("/chat", request.url));
  }
  if (!getSessionCookie(request)) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }
  return NextResponse.next();
}


export const config = {
  matcher: ["/dashboard/:path*", "/analytics/:path*", "/settings/:path*", "/services/:path*"],
};
