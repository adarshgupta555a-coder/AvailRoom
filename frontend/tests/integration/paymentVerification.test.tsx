import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SnackbarProvider } from "notistack";
import { describe, expect, it, vi } from "vitest";
import { adminService } from "@/features/admin/services/adminService";
import { PaymentVerificationQueue } from "@/features/subscriptions/components/PaymentVerificationQueue";
import { AuthContext, type AuthContextValue } from "@/providers/AuthProvider";

vi.mock("@/features/admin/services/adminService", () => ({
  adminService: {
    listSubscriptionPayments: vi.fn(),
    verifySubscriptionPayment: vi.fn(),
    listOwners: vi.fn(),
    getOwnerDetail: vi.fn(),
    assignOwnerSubscription: vi.fn(),
    listPlans: vi.fn(),
  },
}));

function renderQueue() {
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
    permissions: ["subscription.verify"],
    isAuthenticated: true,
    isSuperAdmin: true,
    isLoading: false,
    authError: null,
    login: vi.fn(),
    logout: vi.fn(),
    refreshSession: vi.fn(),
    clearAuthError: vi.fn(),
    hasPermission: (code) => code === "subscription.verify",
  };

  return render(
    <QueryClientProvider client={queryClient}>
      <SnackbarProvider>
        <AuthContext.Provider value={authValue}>
          <PaymentVerificationQueue />
        </AuthContext.Provider>
      </SnackbarProvider>
    </QueryClientProvider>
  );
}

describe("PaymentVerificationQueue integration", () => {
  it("lists pending payments and verifies a payment on confirmation", async () => {
    const user = userEvent.setup();
    vi.mocked(adminService.listSubscriptionPayments).mockResolvedValue({
      items: [
        {
          id: "pay-1",
          ownerId: "owner-1",
          requestedPlanId: "plan-1",
          subscriptionId: null,
          amount: "999.00",
          paidOn: "2026-12-15T00:00:00.000Z",
          method: "UPI",
          reference: "UTR123456",
          status: "PENDING",
          verifiedById: null,
          verifiedAt: null,
          rejectionReason: null,
          createdAt: "2026-12-15T10:00:00.000Z",
        },
      ],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
    vi.mocked(adminService.verifySubscriptionPayment).mockResolvedValue({
      payment: {
        id: "pay-1",
        ownerId: "owner-1",
        requestedPlanId: "plan-1",
        subscriptionId: "sub-1",
        amount: "999.00",
        paidOn: "2026-12-15T00:00:00.000Z",
        method: "UPI",
        reference: "UTR123456",
        status: "VERIFIED",
        verifiedById: "admin-1",
        verifiedAt: "2026-12-16T10:00:00.000Z",
        rejectionReason: null,
        createdAt: "2026-12-15T10:00:00.000Z",
      },
      subscription: null,
    });

    renderQueue();

    await waitFor(() => {
      expect(screen.getByText("UTR123456")).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: /^verify$/i }));
    await user.click(
      screen.getByRole("button", { name: /verify & activate/i })
    );

    await waitFor(() => {
      expect(adminService.verifySubscriptionPayment).toHaveBeenCalledWith(
        "pay-1",
        { decision: "VERIFIED" }
      );
    });
  });
});
