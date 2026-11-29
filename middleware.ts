import { NextResponse, type NextRequest } from "next/server";
import { adminAuthCookieOptions, adminCookieName, adminMarkerName, isValidAdminSession } from "@/lib/admin-auth";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (!pathname.startsWith("/manage-shop") || pathname.startsWith("/manage-shop/login")) {
    return NextResponse.next();
  }

  const token = request.cookies.get(adminCookieName())?.value;
  if (await isValidAdminSession(token)) {
    const response = NextResponse.next();
    if (request.cookies.get(adminMarkerName())?.value !== "1") {
      response.cookies.set(adminMarkerName(), "1", adminAuthCookieOptions(false));
    }
    return response;
  }

  const login = request.nextUrl.clone();
  login.pathname = "/manage-shop/login";
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/manage-shop", "/manage-shop/:path*"],
};
