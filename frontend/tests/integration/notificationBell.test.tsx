import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SnackbarProvider } from "notistack";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NotificationBell } from "@/features/notifications/components/NotificationBell";
import { notificationService } from "@/features/notifications/services/notificationService";
import { AuthContext, type AuthContextValue } from "@/providers/AuthProvider";

vi.mock("@/features/notifications/services/notificationService", () => ({
  notificationService: {
    listNotifications: vi.fn(),
    markAsRead: vi.fn(),
    markAllAsRead: vi.fn(),
    getPreferences: vi.fn(),
    updatePreferences: vi.fn(),
  },
}));

function renderBell(permissions: string[]) {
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
          <NotificationBell />
        </AuthContext.Provider>
      </SnackbarProvider>
    </QueryClientProvider>
  );
}

describe("NotificationBell integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders unread count and marks all notifications as read", async () => {
    const user = userEvent.setup();
    vi.mocked(notificationService.listNotifications).mockResolvedValue({
      items: [
        {
          id: "notif-1",
          userId: "admin-1",
          ownerId: null,
          eventType: "PAYMENT_PENDING",
          channel: "IN_APP",
          title: "New Subscription Payment",
          body: "Owner submitted INR 999 via UPI",
          payload: null,
          status: "SENT",
          readAt: null,
          sentAt: "2026-12-16T10:00:00.000Z",
          createdAt: "2026-12-16T10:00:00.000Z",
        },
      ],
      unreadCount: 1,
      meta: { page: 1, limit: 15, total: 1, totalPages: 1 },
    });
    vi.mocked(notificationService.markAllAsRead).mockResolvedValue({
      updatedCount: 1,
    });

    renderBell(["notification.read", "notification.manage"]);

    await waitFor(() => {
      expect(screen.getByText("1")).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: "Open notifications" }));

    expect(
      await screen.findByText("New Subscription Payment")
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Mark all notifications as read" })
    );

    await waitFor(() => {
      expect(notificationService.markAllAsRead).toHaveBeenCalledTimes(1);
    });
  });

  it("does not render when notification.read permission is missing", () => {
    renderBell([]);
    expect(
      screen.queryByRole("button", { name: "Open notifications" })
    ).not.toBeInTheDocument();
  });
});
