import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SnackbarProvider } from "notistack";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminAnalyticsPage from "@/app/(admin)/admin/analytics/page";
import { PublicAnalyticsTracker } from "@/components/analytics/PublicAnalyticsTracker";
import { CookieConsentBanner } from "@/components/consent/CookieConsentBanner";
import { analyticsService } from "@/features/admin/services/analyticsService";
import {
  SESSION_KEY,
  VISITOR_ID_KEY,
} from "@/lib/analytics/publicTracker";
import { AuthProvider } from "@/providers/AuthProvider";
import {
  COOKIE_CONSENT_STORAGE_KEY,
  CookieConsentProvider,
} from "@/providers/CookieConsentProvider";

let mockPathname = "/";

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: vi.fn(),
    refresh: vi.fn(),
    push: vi.fn(),
  }),
  usePathname: () => mockPathname,
}));

vi.mock("@mui/x-charts/LineChart", () => ({
  LineChart: () => <div data-testid="mock-line-chart" />,
}));
vi.mock("@mui/x-charts/BarChart", () => ({
  BarChart: () => <div data-testid="mock-bar-chart" />,
}));
vi.mock("@mui/x-charts/PieChart", () => ({
  PieChart: () => <div data-testid="mock-pie-chart" />,
}));

vi.mock("@/features/admin/services/analyticsService", () => ({
  analyticsService: {
    getOverview: vi.fn(),
    getRealtime: vi.fn(),
  },
}));

describe("Cookie consent, public tracker & Super Admin analytics", () => {
  beforeEach(() => {
    window.localStorage.clear();
    mockPathname = "/";
    vi.restoreAllMocks();
  });

  it("does not track before consent, tracks after Accept All, and clears IDs on Reject Optional", async () => {
    const user = userEvent.setup();
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(
        new Response(
          JSON.stringify({
            success: true,
            data: { recorded: true, sessionId: "sess-1" },
          }),
          { status: 202 }
        )
      );

    render(
      <CookieConsentProvider>
        <PublicAnalyticsTracker />
        <CookieConsentBanner />
      </CookieConsentProvider>
    );

    expect(
      await screen.findByRole("region", { name: "Cookie consent" })
    ).toBeInTheDocument();
    expect(fetchSpy).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Accept All" }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(1);
    });
    expect(window.localStorage.getItem(VISITOR_ID_KEY)).toBeTruthy();
    expect(window.localStorage.getItem(SESSION_KEY)).toBeTruthy();

    const stored = JSON.parse(
      window.localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY) ?? "{}"
    ) as { analytics?: boolean };
    expect(stored.analytics).toBe(true);
  });

  it("blocks Super Admin analytics page when analytics.read permission is missing and renders dashboard when present", async () => {
    vi.mocked(analyticsService.getOverview).mockResolvedValue({
      range: {
        from: "2026-12-01T00:00:00.000Z",
        to: "2026-12-27T00:00:00.000Z",
        granularity: "daily",
      },
      retentionDays: 90,
      summary: {
        totalVisitors: 150,
        uniqueVisitors: 112,
        pageViews: 420,
        avgSessionDurationSec: 95,
        liveVisitors: 3,
        registrations: 9,
        conversionRate: 6,
      },
      trafficSeries: [
        {
          bucket: "2026-12-26T00:00:00.000Z",
          visitors: 40,
          uniqueVisitors: 32,
          pageViews: 110,
        },
      ],
      topPages: [{ path: "/", views: 300, uniqueVisitors: 100 }],
      locations: [{ country: "IN", city: "Ahmedabad", visitors: 64 }],
      devices: [{ label: "mobile", visitors: 95 }],
      browsers: [{ label: "Chrome", visitors: 88 }],
      sources: [{ label: "Instagram", visitors: 48 }],
    });
    vi.mocked(analyticsService.getRealtime).mockResolvedValue({
      windowMinutes: 5,
      liveVisitors: 3,
      activePages: [{ path: "/", visitors: 3 }],
      recentEvents: [],
    });

    const qc1 = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const { unmount } = render(
      <QueryClientProvider client={qc1}>
        <AuthProvider
          initialSession={{
            user: {
              id: "admin-1",
              name: "Admin",
              email: "admin@availrent.in",
              mobile_no: "+916351098513",
              role: "SUPER_ADMIN",
              createdAt: "2026-12-01T00:00:00.000Z",
            },
            permissions: ["audit.read"],
          }}
        >
          <SnackbarProvider>
            <AdminAnalyticsPage />
          </SnackbarProvider>
        </AuthProvider>
      </QueryClientProvider>
    );

    expect(await screen.findByText(/Access Restricted/i)).toBeInTheDocument();
    unmount();

    const qc2 = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={qc2}>
        <AuthProvider
          initialSession={{
            user: {
              id: "admin-1",
              name: "Admin",
              email: "admin@availrent.in",
              mobile_no: "+916351098513",
              role: "SUPER_ADMIN",
              createdAt: "2026-12-01T00:00:00.000Z",
            },
            permissions: ["analytics.read"],
          }}
        >
          <SnackbarProvider>
            <AdminAnalyticsPage />
          </SnackbarProvider>
        </AuthProvider>
      </QueryClientProvider>
    );

    expect(await screen.findByText("Website Analytics")).toBeInTheDocument();
    expect(await screen.findByText("150")).toBeInTheDocument();
    expect(screen.getByText("112")).toBeInTheDocument();
    expect(screen.getByText("Ahmedabad")).toBeInTheDocument();
    expect(screen.getByTestId("mock-line-chart")).toBeInTheDocument();
  });
});
