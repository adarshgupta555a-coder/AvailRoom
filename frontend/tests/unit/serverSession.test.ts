import { afterEach, describe, expect, it, vi } from "vitest";
import { verifyAccessTokenOnServer } from "@/lib/auth/serverSession";

describe("verifyAccessTokenOnServer", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns unauthenticated when token cookie is missing", async () => {
    const result = await verifyAccessTokenOnServer(undefined);
    expect(result).toEqual({ status: "unauthenticated" });
  });

  it("returns authenticated for SUPER_ADMIN session", async () => {
    const sessionData = {
      user: {
        id: "user-1",
        name: "Platform Admin",
        email: "admin@availrent.local",
        mobile_no: "+919000000000",
        role: "SUPER_ADMIN",
        createdAt: "2026-12-16T00:00:00.000Z",
      },
      permissions: ["subscription.verify", "rbac.manage"],
    };

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ success: true, data: sessionData }),
      })
    );

    const result = await verifyAccessTokenOnServer("valid-jwt");
    expect(result).toEqual({ status: "authenticated", session: sessionData });
  });

  it("returns forbidden for non-SUPER_ADMIN accounts", async () => {
    const ownerSession = {
      user: {
        id: "user-2",
        name: "Property Owner",
        email: "owner@example.com",
        mobile_no: "+919876543210",
        role: "OWNER",
        createdAt: "2026-12-16T00:00:00.000Z",
      },
      permissions: ["property.read"],
    };

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ success: true, data: ownerSession }),
      })
    );

    const result = await verifyAccessTokenOnServer("owner-jwt");
    expect(result).toEqual({ status: "forbidden", session: ownerSession });
  });

  it("fails closed as unauthenticated when backend rejects or errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockRejectedValue(new Error("connect ECONNREFUSED"))
    );

    const result = await verifyAccessTokenOnServer("any-jwt");
    expect(result).toEqual({ status: "unauthenticated" });
  });
});
