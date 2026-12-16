import { cookies } from "next/headers";
import { ROLES } from "@/lib/constants/roles";
import type { ApiSuccessResponse } from "@/types/api";
import type { AuthSessionData } from "@/types/auth";

export const AUTH_COOKIE_NAME = "access_token";

export type ServerSessionResult =
  | { status: "authenticated"; session: AuthSessionData }
  | { status: "forbidden"; session: AuthSessionData }
  | { status: "unauthenticated" };

export function getBackendInternalUrl(): string {
  return (process.env.BACKEND_URL || "http://localhost:8000").replace(
    /\/+$/,
    ""
  );
}

/**
 * Verifies the HttpOnly `access_token` cookie directly against the backend `/api/v1/auth/me` endpoint.
 * Fails closed on missing token, expired token, or backend errors.
 */
export async function verifyAccessTokenOnServer(
  accessToken: string | undefined
): Promise<ServerSessionResult> {
  if (!accessToken) {
    return { status: "unauthenticated" };
  }

  try {
    const response = await fetch(`${getBackendInternalUrl()}/api/v1/auth/me`, {
      method: "GET",
      headers: {
        Cookie: `${AUTH_COOKIE_NAME}=${accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });

    if (!response.ok) {
      return { status: "unauthenticated" };
    }

    const body =
      (await response.json()) as Partial<ApiSuccessResponse<AuthSessionData>>;

    if (!body?.success || !body.data?.user) {
      return { status: "unauthenticated" };
    }

    if (body.data.user.role !== ROLES.SUPER_ADMIN) {
      return { status: "forbidden", session: body.data };
    }

    return { status: "authenticated", session: body.data };
  } catch {
    return { status: "unauthenticated" };
  }
}

/**
 * Reads `access_token` from Next.js request cookies and validates the SUPER_ADMIN session server-side.
 */
export async function getServerSession(): Promise<ServerSessionResult> {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
  return verifyAccessTokenOnServer(token);
}
