import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { LoginForm } from "@/features/auth/components/LoginForm";
import { authService } from "@/features/auth/services/authService";
import { AuthProvider } from "@/providers/AuthProvider";

const replaceMock = vi.fn();
const refreshMock = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: replaceMock,
    refresh: refreshMock,
  }),
  usePathname: () => "/login",
}));

vi.mock("@/features/auth/services/authService", () => ({
  authService: {
    login: vi.fn(),
    logout: vi.fn(),
    me: vi.fn(),
  },
}));

function renderLogin() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider initialSession={null}>
        <LoginForm />
      </AuthProvider>
    </QueryClientProvider>
  );
}

describe("LoginForm integration", () => {
  it("logs in SUPER_ADMIN and redirects to /admin/dashboard", async () => {
    const user = userEvent.setup();
    vi.mocked(authService.me).mockRejectedValue(new Error("Unauthorized"));
    vi.mocked(authService.login).mockResolvedValue({
      user: {
        id: "admin-1",
        name: "Platform Admin",
        email: "admin@availrent.local",
        mobile_no: "+919000000000",
        role: "SUPER_ADMIN",
        createdAt: "2026-12-16T00:00:00.000Z",
      },
      token: "jwt-token",
      permissions: ["subscription.verify", "rbac.manage"],
    });

    renderLogin();

    await user.type(
      screen.getByLabelText(/email or mobile number/i),
      "admin@availrent.local"
    );
    await user.type(screen.getByLabelText(/^password/i), "AdminPass123!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => {
      expect(authService.login).toHaveBeenCalledWith({
        identifier: "admin@availrent.local",
        password: "AdminPass123!",
      });
      expect(replaceMock).toHaveBeenCalledWith("/admin/dashboard");
    });
  });

  it("rejects OWNER login, calls logout immediately, and shows restriction error", async () => {
    const user = userEvent.setup();
    vi.mocked(authService.me).mockRejectedValue(new Error("Unauthorized"));
    vi.mocked(authService.logout).mockResolvedValue(undefined);
    vi.mocked(authService.login).mockResolvedValue({
      user: {
        id: "owner-1",
        name: "Owner One",
        email: "owner@example.com",
        mobile_no: "+919876543210",
        role: "OWNER",
        createdAt: "2026-12-16T00:00:00.000Z",
      },
      token: "owner-jwt",
      permissions: ["property.read"],
    });

    renderLogin();

    await user.type(
      screen.getByLabelText(/email or mobile number/i),
      "owner@example.com"
    );
    await user.type(screen.getByLabelText(/^password/i), "OwnerPass123!");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => {
      expect(authService.logout).toHaveBeenCalledTimes(1);
      expect(
        screen.getByText(
          "Access restricted to System Administrators (SUPER_ADMIN) only."
        )
      ).toBeInTheDocument();
    });
    expect(replaceMock).not.toHaveBeenCalledWith("/admin/dashboard");
  });
});
