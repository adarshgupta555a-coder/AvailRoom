import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SnackbarProvider } from "notistack";
import { describe, expect, it, vi } from "vitest";
import AdminOwnersPage from "@/app/(admin)/admin/owners/page";
import AdminPlansPage from "@/app/(admin)/admin/plans/page";
import { adminService } from "@/features/admin/services/adminService";
import { AuthProvider } from "@/providers/AuthProvider";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: vi.fn(),
    refresh: vi.fn(),
    push: vi.fn(),
  }),
  usePathname: () => "/admin/owners",
}));

vi.mock("@/features/admin/services/adminService", () => ({
  adminService: {
    listOwners: vi.fn(),
    getOwnerDetail: vi.fn(),
    listPlans: vi.fn(),
    assignOwnerSubscription: vi.fn(),
  },
}));

function renderWithProviders(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider
        initialSession={{
          user: {
            id: "admin-1",
            name: "Platform Admin",
            email: "admin@availrent.in",
            mobile_no: "+916351098513",
            role: "SUPER_ADMIN",
            createdAt: "2026-12-01T00:00:00.000Z",
          },
          permissions: ["subscription.verify", "rbac.manage", "audit.read"],
        }}
      >
        <SnackbarProvider>{ui}</SnackbarProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

describe("Admin Owners & Plans pages", () => {
  it("renders owners list, opens detail drawer, and assigns a plan", async () => {
    const user = userEvent.setup();
    vi.mocked(adminService.listOwners).mockResolvedValue({
      items: [
        {
          id: "owner-1",
          name: "Ramesh Patel",
          email: "ramesh@example.com",
          mobile_no: "+919876543210",
          createdAt: "2026-12-01T00:00:00.000Z",
          propertyCount: 2,
          roomCount: 14,
          liveSubscription: {
            id: "sub-1",
            ownerId: "owner-1",
            planId: "00000000-0000-4000-8000-000000000001",
            state: "ACTIVE",
            startsAt: "2026-12-01T00:00:00.000Z",
            endsAt: "2027-01-01T00:00:00.000Z",
            trialEndsAt: null,
            graceEndsAt: null,
            priceSnapshot: "999.00",
            propertyLimitSnapshot: 5,
            roomLimitSnapshot: 100,
            createdAt: "2026-12-01T00:00:00.000Z",
            plan: {
              code: "PAID_MONTHLY",
              name: "Pro Monthly",
              tier: "PAID",
              billingInterval: "MONTHLY",
            },
          },
        },
      ],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });

    vi.mocked(adminService.getOwnerDetail).mockResolvedValue({
      id: "owner-1",
      name: "Ramesh Patel",
      email: "ramesh@example.com",
      mobile_no: "+919876543210",
      createdAt: "2026-12-01T00:00:00.000Z",
      propertyCount: 2,
      roomCount: 14,
      subscriptions: [
        {
          id: "sub-1",
          ownerId: "owner-1",
          planId: "00000000-0000-4000-8000-000000000001",
          state: "ACTIVE",
          startsAt: "2026-12-01T00:00:00.000Z",
          endsAt: "2027-01-01T00:00:00.000Z",
          trialEndsAt: null,
          graceEndsAt: null,
          priceSnapshot: "999.00",
          propertyLimitSnapshot: 5,
          roomLimitSnapshot: 100,
          createdAt: "2026-12-01T00:00:00.000Z",
          plan: {
            code: "PAID_MONTHLY",
            name: "Pro Monthly",
            tier: "PAID",
            billingInterval: "MONTHLY",
          },
        },
      ],
      payments: [],
      properties: [],
      rooms: [],
      tenants: [],
    });

    vi.mocked(adminService.listPlans).mockResolvedValue([
      {
        id: "00000000-0000-4000-8000-000000000001",
        code: "PAID_MONTHLY",
        name: "Pro Monthly",
        tier: "PAID",
        billingInterval: "MONTHLY",
        price: "999.00",
        propertyLimit: 5,
        roomLimit: 100,
        trialDays: 14,
        graceDays: 7,
        isActive: true,
      },
    ]);

    vi.mocked(adminService.assignOwnerSubscription).mockResolvedValue({
      id: "sub-2",
      ownerId: "owner-1",
      planId: "00000000-0000-4000-8000-000000000001",
      state: "ACTIVE",
      startsAt: "2026-12-20T00:00:00.000Z",
      endsAt: "2027-01-20T00:00:00.000Z",
      trialEndsAt: null,
      graceEndsAt: null,
      priceSnapshot: "999.00",
      propertyLimitSnapshot: 5,
      roomLimitSnapshot: 100,
      createdAt: "2026-12-20T00:00:00.000Z",
    });

    renderWithProviders(<AdminOwnersPage />);

    expect(await screen.findByText("Ramesh Patel")).toBeInTheDocument();
    expect(screen.getByText("ACTIVE")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Details" }));
    await user.click(
      await screen.findByRole("button", { name: "Assign Subscription" })
    );
    expect(
      await screen.findByText("Owner: Ramesh Patel")
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Assign Plan" })
      ).not.toBeDisabled();
    });
  });

  it("renders SaaS plans catalog on /admin/plans", async () => {
    vi.mocked(adminService.getOwnerDetail).mockResolvedValue({
      id: "owner-1",
      name: "Ramesh Patel",
      email: "ramesh@example.com",
      mobile_no: "+919876543210",
      createdAt: "2026-12-01T00:00:00.000Z",
      propertyCount: 2,
      roomCount: 14,
      subscriptions: [
        {
          id: "sub-1",
          ownerId: "owner-1",
          planId: "00000000-0000-4000-8000-000000000001",
          state: "ACTIVE",
          startsAt: "2026-12-01T00:00:00.000Z",
          endsAt: "2027-01-01T00:00:00.000Z",
          trialEndsAt: null,
          graceEndsAt: null,
          priceSnapshot: "999.00",
          propertyLimitSnapshot: 5,
          roomLimitSnapshot: 100,
          createdAt: "2026-12-01T00:00:00.000Z",
          plan: {
            code: "PAID_MONTHLY",
            name: "Pro Monthly",
            tier: "PAID",
            billingInterval: "MONTHLY",
          },
        },
      ],
      payments: [],
      properties: [],
      rooms: [],
      tenants: [],
    });

    vi.mocked(adminService.listPlans).mockResolvedValue([
      {
        id: "00000000-0000-4000-8000-000000000001",
        code: "FREE",
        name: "Starter Free",
        tier: "FREE",
        billingInterval: null,
        price: "0.00",
        propertyLimit: 1,
        roomLimit: 20,
        trialDays: 0,
        graceDays: 0,
        isActive: true,
      },
    ]);

    renderWithProviders(<AdminPlansPage />);

    expect(await screen.findByText("Starter Free")).toBeInTheDocument();
    expect(screen.getAllByText("FREE").length).toBeGreaterThanOrEqual(1);
  });
});
