import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app.js";
import { createAnalyticsController } from "../../src/controllers/analyticsController.js";
import type { IAnalyticsRepository } from "../../src/interfaces/analytics.js";
import { createJwtTokenService } from "../../src/middlewares/authMiddleware.js";
import { createRequirePermission } from "../../src/middlewares/permissionMiddleware.js";
import {
  createAdminAnalyticsRouter,
  createPublicAnalyticsRouter,
} from "../../src/routes/analyticsRoutes.js";
import { createAnalyticsService } from "../../src/services/analyticsService.js";

const SECRET = "test-analytics-secret-1234567890";

describe("Website Analytics API integration", () => {
  const buildTestApp = (
    repoOverrides: Partial<IAnalyticsRepository> = {},
    permissions: string[] = ["analytics.read"]
  ) => {
    const tokenService = createJwtTokenService(SECRET, "1h");
    const repo: IAnalyticsRepository = {
      recordActivity: vi.fn().mockResolvedValue({
        recorded: true,
        sessionId: "11111111-1111-4111-8111-111111111111",
        expiredAndRotated: false,
      }),
      getOverview: vi.fn().mockResolvedValue({
        range: {
          from: "2026-12-01T00:00:00.000Z",
          to: "2026-12-27T00:00:00.000Z",
          granularity: "daily",
        },
        retentionDays: 90,
        summary: {
          totalVisitors: 120,
          uniqueVisitors: 95,
          pageViews: 310,
          avgSessionDurationSec: 84,
          liveVisitors: 4,
          registrations: 6,
          conversionRate: 5,
        },
        trafficSeries: [],
        topPages: [{ path: "/", views: 220, uniqueVisitors: 90 }],
        locations: [{ country: "IN", city: "Ahmedabad", visitors: 42 }],
        devices: [{ label: "mobile", visitors: 80 }],
        browsers: [{ label: "Chrome", visitors: 75 }],
        sources: [{ label: "Instagram", visitors: 40 }],
      }),
      getRealtime: vi.fn().mockResolvedValue({
        windowMinutes: 5,
        liveVisitors: 4,
        activePages: [{ path: "/", visitors: 4 }],
        recentEvents: [],
      }),
      purgeOlderThan: vi.fn().mockResolvedValue(0),
      ...repoOverrides,
    };

    const service = createAnalyticsService({ analyticsRepo: repo });
    const controller = createAnalyticsController(service);
    const requirePermission = createRequirePermission({
      rbacService: {
        getUserPermissionCodes: vi.fn().mockResolvedValue(permissions),
        hasPermission: vi
          .fn()
          .mockImplementation(async (_userId, _role, code) =>
            permissions.includes(code)
          ),
        hasAnyPermission: vi.fn(),
        invalidateUserPermissions: vi.fn(),
      } as never,
    });

    const authenticate = (
      req: Parameters<typeof createApp>[0]["authenticate"] extends (
        req: infer R,
        ...args: unknown[]
      ) => unknown
        ? R
        : never,
      _res: unknown,
      next: () => void
    ) => {
      const authHeader = (req as { headers: Record<string, string> }).headers
        .authorization;
      if (authHeader?.startsWith("Bearer ")) {
        (req as { user?: unknown }).user = tokenService.verify(
          authHeader.slice(7)
        );
      }
      next();
    };

    const app = createApp({
      authenticate: authenticate as never,
      routes: [
        {
          path: "/api/v1/analytics",
          router: createPublicAnalyticsRouter({
            analyticsController: controller,
          }),
        },
        {
          path: "/api/v1/admin/analytics",
          router: createAdminAnalyticsRouter({
            analyticsController: controller,
            authenticate: (req, res, next) => {
              const auth = req.headers.authorization;
              if (!auth?.startsWith("Bearer ")) {
                res.status(401).json({ success: false, message: "Unauthorized" });
                return;
              }
              req.user = tokenService.verify(auth.slice(7));
              next();
            },
            requirePermission,
          }),
        },
      ],
    });

    return { app, tokenService, repo };
  };

  it("tracks public page_view and rejects private paths", async () => {
    const { app, repo } = buildTestApp();

    const validRes = await request(app)
      .post("/api/v1/analytics/track")
      .set("User-Agent", "Mozilla/5.0 (Linux; Android 14) Chrome/124.0 Mobile")
      .set("cf-ipcountry", "IN")
      .set("x-vercel-ip-city", "Surat")
      .send({
        type: "page_view",
        visitorId: "22222222-2222-4222-8222-222222222222",
        sessionId: "11111111-1111-4111-8111-111111111111",
        path: "/",
        referrer: "https://l.instagram.com/",
      });

    expect(validRes.status).toBe(202);
    expect(repo.recordActivity).toHaveBeenCalledWith(
      expect.objectContaining({
        deviceType: "mobile",
        browser: "Chrome",
        country: "IN",
        city: "Surat",
      }),
      expect.any(Date),
      30 * 60 * 1000
    );

    const blockedRes = await request(app)
      .post("/api/v1/analytics/track")
      .send({
        type: "page_view",
        visitorId: "22222222-2222-4222-8222-222222222222",
        sessionId: "11111111-1111-4111-8111-111111111111",
        path: "/admin/owners",
      });
    expect(blockedRes.status).toBe(400);
  });

  it("restricts overview & realtime analytics to SUPER_ADMIN with analytics.read", async () => {
    const { app: forbiddenApp, tokenService: ts1 } = buildTestApp({}, []);
    const ownerToken = ts1.sign({
      id: "owner-1",
      role: "OWNER",
    });

    const ownerRes = await request(forbiddenApp)
      .get("/api/v1/admin/analytics/overview?days=30")
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(ownerRes.status).toBe(403);

    const { app: allowedApp, tokenService: ts2 } = buildTestApp({}, [
      "analytics.read",
    ]);
    const adminToken = ts2.sign({
      id: "admin-1",
      role: "SUPER_ADMIN",
    });

    const overviewRes = await request(allowedApp)
      .get("/api/v1/admin/analytics/overview?days=30&granularity=weekly")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.data.summary.uniqueVisitors).toBe(95);
    expect(overviewRes.body.data.summary.conversionRate).toBe(5);

    const realtimeRes = await request(allowedApp)
      .get("/api/v1/admin/analytics/realtime")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(realtimeRes.status).toBe(200);
    expect(realtimeRes.body.data.liveVisitors).toBe(4);
  });
});
