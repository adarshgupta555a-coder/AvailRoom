import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createApp } from "../../src/app.js";
import { createAppVersionController } from "../../src/controllers/appVersionController.js";
import { createAppVersionRouter } from "../../src/routes/appVersionRoutes.js";
import { createAppVersionService } from "../../src/services/appVersionService.js";
import { createNotificationService } from "../../src/services/notificationService.js";

describe("App Version OTA & Accept-Language integration", () => {
  it("serves GET /api/v1/app/version with Cache-Control: no-cache", async () => {
    const appVersionService = createAppVersionService({
      appVersionRepo: {
        findByPlatform: vi.fn().mockResolvedValue({
          platform: "android",
          versionCode: 2,
          versionName: "1.0.1",
          apkUrl: "https://availrent.in/app-release.apk",
          minSupportedVersionCode: 1,
          forceUpdate: false,
          notes: "Bug fixes",
        }),
        upsert: vi.fn(),
      },
      fallbackEnv: {
        appAndroidVersionCode: 1,
        appAndroidVersionName: "1.0.0",
        appAndroidMinSupportedVersionCode: 1,
        appAndroidForceUpdate: false,
        appAndroidReleaseNotes: "",
      },
    });

    const controller = createAppVersionController(appVersionService);
    const app = createApp({
      authenticate: (_req, _res, next) => next(),
      routes: [
        {
          path: "/api/v1/app",
          router: createAppVersionRouter({ appVersionController: controller }),
        },
      ],
    });

    const res = await request(app).get("/api/v1/app/version?platform=android");
    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).toBe("no-cache");
    expect(res.body).toEqual({
      success: true,
      data: {
        platform: "android",
        versionCode: 2,
        versionName: "1.0.1",
        apkUrl: "https://availrent.in/app-release.apk",
        minSupportedVersionCode: 1,
        forceUpdate: false,
        notes: "Bug fixes",
      },
    });
  });

  it("sets Content-Language and localizes validation error message for hi and gu", async () => {
    const appVersionService = createAppVersionService({
      appVersionRepo: {
        findByPlatform: vi.fn(),
        upsert: vi.fn(),
      },
      fallbackEnv: {
        appAndroidVersionCode: 1,
        appAndroidVersionName: "1.0.0",
        appAndroidMinSupportedVersionCode: 1,
        appAndroidForceUpdate: false,
        appAndroidReleaseNotes: "",
      },
    });
    const controller = createAppVersionController(appVersionService);
    const app = createApp({
      authenticate: (_req, _res, next) => next(),
      routes: [
        {
          path: "/api/v1/app",
          router: createAppVersionRouter({ appVersionController: controller }),
        },
      ],
    });

    const hiRes = await request(app)
      .get("/api/v1/app/version?platform=ios")
      .set("Accept-Language", "hi-IN,hi;q=0.9");
    expect(hiRes.status).toBe(400);
    expect(hiRes.headers["content-language"]).toBe("hi");
    expect(hiRes.body.code).toBe("VALIDATION_ERROR");
    expect(hiRes.body.message).toBe("डेटा सत्यापन विफल रहा");

    const guRes = await request(app)
      .get("/api/v1/app/version?platform=ios")
      .set("Accept-Language", "gu");
    expect(guRes.status).toBe(400);
    expect(guRes.headers["content-language"]).toBe("gu");
    expect(guRes.body.code).toBe("VALIDATION_ERROR");
    expect(guRes.body.message).toBe("ડેટા ચકાસણી નિષ્ફળ ગઈ");
  });

  it("dispatches localized FCM push notifications using lang & templateParams", async () => {
    const sendPush = vi.fn().mockResolvedValue({
      successCount: 1,
      failureCount: 0,
      invalidTokens: [],
    });

    const notificationService = createNotificationService({
      notificationRepo: {
        getOrDefaultPreference: vi.fn(),
        upsertPreference: vi.fn(),
        upsertDeviceToken: vi.fn(),
        deactivateDeviceToken: vi.fn(),
        getRecipientContext: vi.fn().mockResolvedValue({
          id: "user-1",
          email: null,
          name: "Aarav",
          role: "TENANT",
          portalEnabled: true,
          preference: {
            userId: "user-1",
            inAppEnabled: false,
            emailEnabled: false,
            pushEnabled: true,
            overdueReminderDays: 3,
            updatedAt: new Date(),
          },
          activeTokens: ["fcm-token-1"],
        }),
        listUserNotifications: vi.fn(),
        markAsRead: vi.fn(),
        markAllAsRead: vi.fn(),
        findByIdempotencyKey: vi.fn(),
        createPendingOrSkip: vi.fn().mockResolvedValue({
          created: true,
          record: {
            id: "notif-1",
            userId: "user-1",
            ownerId: null,
            eventType: "PAYMENT_RECEIVED",
            channel: "PUSH",
            title: "t",
            body: "b",
            payload: null,
            idempotencyKey: "k",
            status: "PENDING",
            readAt: null,
            sentAt: null,
            failureReason: null,
            attempts: 0,
            createdAt: new Date(),
          },
        }),
        markDeliveryResult: vi.fn().mockResolvedValue({
          id: "notif-1",
          status: "SENT",
        }),
        deactivateTokensByValues: vi.fn(),
      },
      emailSender: { sendEmail: vi.fn() },
      pushSender: { sendPush },
      logger: {
        warn: vi.fn(),
        error: vi.fn(),
        info: vi.fn(),
      } as never,
    });

    await notificationService.dispatchEvent({
      userId: "user-1",
      eventType: "PAYMENT_RECEIVED",
      title: "Payment received",
      body: "Fallback English body",
      lang: "hi",
      templateParams: {
        amount: "₹5,000",
        method: "UPI",
        invoiceNumber: "INV-01",
        roomNumber: "101",
      },
      idempotencyBaseKey: "pay:1",
      channels: ["PUSH"],
    });

    expect(sendPush).toHaveBeenCalledWith(
      expect.objectContaining({
        tokens: ["fcm-token-1"],
        title: "भुगतान प्राप्त हुआ (₹5,000)",
      })
    );
  });
});
