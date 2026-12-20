import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { SnackbarProvider } from "notistack";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RbacManager } from "@/features/rbac/components/RbacManager";
import { rbacService } from "@/features/rbac/services/rbacService";
import { AuthContext, type AuthContextValue } from "@/providers/AuthProvider";

vi.mock("@/features/rbac/services/rbacService", () => ({
  rbacService: {
    listPermissions: vi.fn(),
    listRoles: vi.fn(),
    createCustomRole: vi.fn(),
    updateCustomRole: vi.fn(),
    disableCustomRole: vi.fn(),
    replaceRolePermissions: vi.fn(),
    getUserRoles: vi.fn(),
    replaceUserRoles: vi.fn(),
  },
}));

function renderRbac(permissions: string[]) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const authValue: AuthContextValue = {
    user: {
      id: "admin-1",
      name: "Admin",
      email: "admin@availrent.in",
      mobile_no: "6351098513",
      role: "SUPER_ADMIN",
      createdAt: "2026-12-16T00:00:00.000Z",
    },
    permissions,
    isAuthenticated: true,
    isSuperAdmin: true,
    isLoading: false,
    authError: null,
    login: vi.fn(),
    logout: vi.fn(),
    refreshSession: vi.fn(),
    clearAuthError: vi.fn(),
    hasPermission: (code) => permissions.includes(code),
  };

  return render(
    <QueryClientProvider client={queryClient}>
      <SnackbarProvider>
        <AuthContext.Provider value={authValue}>
          <RbacManager />
        </AuthContext.Provider>
      </SnackbarProvider>
    </QueryClientProvider>
  );
}

describe("RbacManager integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders roles list when rbac.manage permission is present", async () => {
    vi.mocked(rbacService.listPermissions).mockResolvedValue([
      {
        id: "perm-1",
        code: "rbac.manage",
        name: "Manage Roles",
        module: "rbac",
      },
    ]);
    vi.mocked(rbacService.listRoles).mockResolvedValue([
      {
        id: "role-1",
        name: "Platform Super Admin",
        accountRole: "SUPER_ADMIN",
        isSystem: true,
        isActive: true,
        description: "System role",
        permissionCodes: ["rbac.manage"],
        assignedUserCount: 1,
        createdAt: "2026-12-16T00:00:00.000Z",
        updatedAt: "2026-12-16T00:00:00.000Z",
      },
    ]);

    renderRbac(["rbac.manage"]);

    await waitFor(() => {
      expect(screen.getByText("Platform Super Admin")).toBeInTheDocument();
    });
  });

  it("shows Access Restricted with missing permission when rbac.manage is absent", () => {
    renderRbac([]);
    expect(screen.getByText("Access Restricted")).toBeInTheDocument();
    expect(screen.getByText(/rbac\.manage/)).toBeInTheDocument();
  });
});
