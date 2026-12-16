import { NextResponse, type NextRequest } from "next/server";
import {
  AUTH_COOKIE_NAME,
  verifyAccessTokenOnServer,
} from "@/lib/auth/serverSession";
import { APP_ROUTES, DORMANT_ROUTE_PREFIXES } from "@/lib/constants/routes";

function isDormantRoute(pathname: string): boolean {
  return DORMANT_ROUTE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function isAdminRoute(pathname: string): boolean {
  return (
    pathname === APP_ROUTES.ADMIN_ROOT ||
    pathname.startsWith(`${APP_ROUTES.ADMIN_ROOT}/`)
  );
}

export async function proxy(request: NextRequest): Promise<NextResponse> {
  const { pathname, search } = request.nextUrl;
  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;

  if (isDormantRoute(pathname)) {
    const session = await verifyAccessTokenOnServer(token);
    const target =
      session.status === "authenticated"
        ? APP_ROUTES.ADMIN_DASHBOARD
        : APP_ROUTES.LOGIN;
    return NextResponse.redirect(new URL(target, request.url));
  }

  if (isAdminRoute(pathname)) {
    const session = await verifyAccessTokenOnServer(token);

    if (session.status === "authenticated") {
      return NextResponse.next();
    }

    const loginUrl = new URL(APP_ROUTES.LOGIN, request.url);
    if (session.status === "forbidden") {
      loginUrl.searchParams.set("error", "forbidden");
    } else {
      const requestedPath = `${pathname}${search}`;
      if (requestedPath && requestedPath !== APP_ROUTES.ADMIN_DASHBOARD) {
        loginUrl.searchParams.set("redirect", requestedPath);
      }
    }

    const response = NextResponse.redirect(loginUrl);
    if (token) {
      response.cookies.delete(AUTH_COOKIE_NAME);
    }
    return response;
  }

  if (
    (pathname === APP_ROUTES.LOGIN || pathname === APP_ROUTES.REGISTER) &&
    token
  ) {
    const session = await verifyAccessTokenOnServer(token);
    if (session.status === "authenticated") {
      return NextResponse.redirect(
        new URL(APP_ROUTES.ADMIN_DASHBOARD, request.url)
      );
    }
    if (session.status === "forbidden") {
      const response = NextResponse.next();
      response.cookies.delete(AUTH_COOKIE_NAME);
      return response;
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
