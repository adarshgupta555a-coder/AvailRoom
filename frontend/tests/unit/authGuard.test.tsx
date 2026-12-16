import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AuthGuard } from "@/components/guards/AuthGuard";
import { PermissionGuard } from "@/components/guards/PermissionGuard";
import { AuthContext, type AuthContextValue } from "@/providers/AuthProvider";

const replaceMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: replaceMock,
    refresh: vi.fn(),
  }),
  usePathname: () => "/admin/dashboard",
}));

function buildAuthValue(
  overrides: Partial<AuthContextValue> = {}
): AuthContextValue {
  return {
    user: null,
    permissions: [],
    isAuthenticated: false,
    isSuperAdmin: false,
    isLoading: false,
    authError: null,
    login: vi.fn(),
    logout: vi.fn().mockResolvedValue(undefined),
    refreshSession: vi.fn().mockResolvedValue(null),
    clearAuthError: vi.fn(),
    hasPermission: () => false,
    ...overrides,
  };
}

describe("AuthGuard & PermissionGuard", () => {
  it("renders children for authenticated SUPER_ADMIN", () => {
    const value = buildAuthValue({
      user: {
        id: "admin-1",
        name: "Admin",
        email: "admin@availrent.local",
        mobile_no: "+919000000000",
        role: "SUPER_ADMIN",
        createdAt: "2026-12-16T00:00:00.000Z",
      },
      isAuthenticated: true,
      isSuperAdmin: true,
      permissions: ["subscription.verify"],
      hasPermission: (code) => code === "subscription.verify",
    });

    render(
      <AuthContext.Provider value={value}>
        <AuthGuard>
          <div>Protected Admin View</div>
        </AuthGuard>
      </AuthContext.Provider>
    );

    expect(screen.getByText("Protected Admin View")).toBeInTheDocument();
  });

  it("redirects unauthenticated users to /login", async () => {
    const value = buildAuthValue();

    render(
      <AuthContext.Provider value={value}>
        <AuthGuard>
          <div>Protected Admin View</div>
        </AuthGuard>
      </AuthContext.Provider>
    );

    expect(screen.queryByText("Protected Admin View")).not.toBeInTheDocument();
    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith("/login");
    });
  });

  it("forces logout when authenticated user is not SUPER_ADMIN", async () => {
    const logoutMock = vi.fn().mockResolvedValue(undefined);
    const value = buildAuthValue({
      user: {
        id: "owner-1",
        name: "Owner",
        email: "owner@example.com",
        mobile_no: "+919876543210",
        role: "OWNER",
        createdAt: "2026-12-16T00:00:00.000Z",
      },
      isAuthenticated: true,
      isSuperAdmin: false,
      logout: logoutMock,
    });

    render(
      <AuthContext.Provider value={value}>
        <AuthGuard>
          <div>Protected Admin View</div>
        </AuthGuard>
      </AuthContext.Provider>
    );

    expect(screen.queryByText("Protected Admin View")).not.toBeInTheDocument();
    await waitFor(() => {
      expect(logoutMock).toHaveBeenCalledTimes(1);
    });
  });

  it("blocks content in PermissionGuard when permission is missing", () => {
    const value = buildAuthValue({
      isAuthenticated: true,
      isSuperAdmin: true,
      permissions: [],
      hasPermission: () => false,
    });

    render(
      <AuthContext.Provider value={value}>
        <PermissionGuard permission="rbac.manage">
          <div>RBAC Editor</div>
        </PermissionGuard>
      </AuthContext.Provider>
    );

    expect(screen.queryByText("RBAC Editor")).not.toBeInTheDocument();
    expect(screen.getByText("Access Restricted")).toBeInTheDocument();
  });
});
