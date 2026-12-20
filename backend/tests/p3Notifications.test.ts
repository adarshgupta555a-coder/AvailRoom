import { describe, expect, it, vi } from "vitest";
import { createLogger } from "../src/config/logger.js";
import type { IAuditService } from "../src/interfaces/audit.js";
import type {
  DispatchNotificationInput,
  INotificationService,
} from "../src/interfaces/notification.js";
import { createAdminService } from "../src/services/adminService.js";
import { createInvoiceService } from "../src/services/invoiceService.js";
import { createFcmPushSender } from "../src/services/notificationTransports.js";
import { createPaymentService } from "../src/services/paymentService.js";
import { createTenancyService } from "../src/services/tenancyService.js";
import { dispatchSafely } from "../src/utils/notify.js";

const createMockAudit = (): IAuditService => ({
  record: vi.fn(async () => undefined),
  listLogs: vi.fn(async () => ({
    items: [],
    meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
  })),
});

const createCapturingNotificationService = () => {
  const calls: DispatchNotificationInput[] = [];
  const service: INotificationService = {
    dispatchEvent: vi.fn(async (input) => {
      calls.push(input);
      return [];
    }),
    listMyNotifications: vi.fn(),
    markAsRead: vi.fn(),
    markAllAsRead: vi.fn(),
    getPreferences: vi.fn(),
    updatePreferences: vi.fn(),
    registerDevice: vi.fn(),
    removeDevice: vi.fn(),
  };
  return { calls, service };
};

describe("P3 Push Event Dispatches & FCM Hardening", () => {
  const logger = createLogger({ level: "silent" });

  it("dispatches PAYMENT_VERIFIED on both VERIFIED and REJECTED admin decisions", async () => {
    const { calls, service } = createCapturingNotificationService();
    const verifyPayment = vi
      .fn()
      .mockResolvedValueOnce({
        payment: {
          id: "sub-pay-1",
          ownerId: "owner-1",
          subscriptionId: "sub-1",
          requestedPlanId: "plan-1",
          amount: "999.00",
          paidOn: new Date("2026-12-01"),
          method: "UPI",
          reference: "UTR123",
          status: "VERIFIED",
          verifiedById: "admin-1",
          verifiedAt: new Date("2026-12-02"),
          rejectionReason: null,
          createdAt: new Date("2026-12-01"),
        },
        subscription: {
          id: "sub-1",
          ownerId: "owner-1",
          planId: "plan-1",
          state: "ACTIVE",
        },
      })
      .mockResolvedValueOnce({
        payment: {
          id: "sub-pay-2",
          ownerId: "owner-1",
          subscriptionId: null,
          requestedPlanId: "plan-1",
          amount: "999.00",
          paidOn: new Date("2026-12-01"),
          method: "UPI",
          reference: "UTR456",
          status: "REJECTED",
          verifiedById: "admin-1",
          verifiedAt: new Date("2026-12-02"),
          rejectionReason: "Invalid screenshot",
          createdAt: new Date("2026-12-01"),
        },
        subscription: null,
      });

    const adminService = createAdminService({
      adminRepo: {
        listOwners: vi.fn(),
        findOwnerById: vi.fn(),
        ownerExists: vi.fn(),
        listSubscriptionPayments: vi.fn(),
      },
      subscriptionRepo: {
        listActivePlans: vi.fn(),
        findPlanById: vi.fn(),
        findLatestSubscriptionByOwner: vi.fn(),
        listPaymentsByOwner: vi.fn(),
        createPendingPayment: vi.fn(),
        assignSubscriptionAtomically: vi.fn(),
        verifyOrRejectPaymentAtomically: verifyPayment,
      },
      auditService: createMockAudit(),
      notificationService: service,
      logger,
    });

    await adminService.verifySubscriptionPayment("admin-1", "sub-pay-1", {
      decision: "VERIFIED",
    });
    await adminService.verifySubscriptionPayment("admin-1", "sub-pay-2", {
      decision: "REJECTED",
      rejectionReason: "Invalid screenshot",
    });

    expect(calls).toHaveLength(2);
    expect(calls[0]).toMatchObject({
      userId: "owner-1",
      ownerId: "owner-1",
      eventType: "PAYMENT_VERIFIED",
      channels: ["IN_APP", "PUSH"],
      idempotencyBaseKey: "payment-verified:sub-pay-1:VERIFIED",
      payload: { paymentId: "sub-pay-1", status: "VERIFIED", amount: "999.00" },
    });
    expect(calls[1]).toMatchObject({
      userId: "owner-1",
      eventType: "PAYMENT_VERIFIED",
      channels: ["IN_APP", "PUSH"],
      idempotencyBaseKey: "payment-verified:sub-pay-2:REJECTED",
      payload: { paymentId: "sub-pay-2", status: "REJECTED", amount: "999.00" },
    });
  });

  it("dispatches INVOICE_ISSUED on manual invoice issue using shared idempotency key", async () => {
    const { calls, service } = createCapturingNotificationService();
    const invoiceService = createInvoiceService({
      invoiceRepo: {
        listByOwner: vi.fn(),
        findByIdForOwner: vi.fn(),
        createDraftAtomically: vi.fn(),
        updateDraftAtomically: vi.fn(),
        issueForOwner: vi.fn(async () => ({
          id: "inv-42",
          tenancyId: "ten-1",
          ownerId: "owner-1",
          billingYear: 2026,
          billingMonth: 12,
          issueDate: new Date("2026-12-01T00:00:00.000Z"),
          dueDate: new Date("2026-12-07T00:00:00.000Z"),
          status: "ISSUED",
          totalAmount: "12000.00",
          paidAmount: "0.00",
          outstandingAmount: "12000.00",
          isOverdue: false,
          items: [],
          createdAt: new Date("2026-12-01T00:00:00.000Z"),
          updatedAt: new Date("2026-12-01T00:00:00.000Z"),
        })),
        voidForOwner: vi.fn(),
      },
      tenancyRepo: {
        findByIdForOwner: vi.fn(),
      } as never,
      utilityRepo: {
        listUnbilledChargesForPeriod: vi.fn(),
      } as never,
      auditService: createMockAudit(),
      notificationService: service,
      resolveTenantUserId: vi.fn(async () => "tenant-user-1"),
      logger,
    });

    await invoiceService.issueInvoice("owner-1", "inv-42");

    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({
      userId: "tenant-user-1",
      ownerId: "owner-1",
      eventType: "INVOICE_ISSUED",
      channels: ["IN_APP", "PUSH"],
      idempotencyBaseKey: "invoice-issued:inv-42",
      payload: {
        invoiceId: "inv-42",
        tenancyId: "ten-1",
        billingYear: 2026,
        billingMonth: 12,
        totalAmount: "12000.00",
        dueDate: "2026-12-07",
      },
    });
  });

  it("dispatches PAYMENT_RECEIVED to both owner and tenant on recordPayment", async () => {
    const { calls, service } = createCapturingNotificationService();
    const paymentService = createPaymentService({
      paymentRepo: {
        listByOwner: vi.fn(),
        findByIdForOwner: vi.fn(),
        recordWithAllocationsAtomically: vi.fn(async () => ({
          id: "pay-99",
          tenancyId: "ten-1",
          ownerId: "owner-1",
          amount: "5000.00",
          method: "UPI",
          paidOn: new Date("2026-12-05T00:00:00.000Z"),
          reference: "UPI-REF",
          status: "POSTED",
          reversedAt: null,
          reversalReason: null,
          allocations: [
            {
              id: "alloc-1",
              paymentId: "pay-99",
              invoiceItemId: "item-1",
              amount: "5000.00",
            },
          ],
          createdAt: new Date("2026-12-05T00:00:00.000Z"),
        })),
        reversePaymentAtomically: vi.fn(),
      },
      auditService: createMockAudit(),
      notificationService: service,
      resolveTenantUserId: vi.fn(async () => "tenant-user-1"),
      logger,
    });

    await paymentService.recordPayment("owner-1", {
      tenancyId: "ten-1",
      amount: "5000.00",
      method: "UPI",
      paidOn: "2026-12-05",
      allocations: [{ invoiceItemId: "item-1", amount: "5000.00" }],
    });

    expect(calls).toHaveLength(2);
    expect(calls.map((c) => c.userId)).toEqual(["owner-1", "tenant-user-1"]);
    for (const call of calls) {
      expect(call).toMatchObject({
        eventType: "PAYMENT_RECEIVED",
        channels: ["IN_APP", "PUSH"],
        idempotencyBaseKey: "payment-received:pay-99",
        payload: {
          paymentId: "pay-99",
          tenancyId: "ten-1",
          amount: "5000.00",
          method: "UPI",
          paidOn: "2026-12-05",
        },
      });
    }
  });

  it("dispatches TENANT_CHECKOUT once and skips notification on idempotent replay", async () => {
    const { calls, service } = createCapturingNotificationService();
    const checkoutAtomically = vi
      .fn()
      .mockResolvedValueOnce({
        idempotentReplay: false,
        tenancyId: "ten-1",
        checkout: {
          id: "chk-1",
          tenancyId: "ten-1",
          checkoutDate: new Date("2026-12-10T00:00:00.000Z"),
          pendingAmountSnapshot: "2500.00",
          reason: "Relocation",
        },
      })
      .mockResolvedValueOnce({
        idempotentReplay: true,
        tenancyId: "ten-1",
        checkout: {
          id: "chk-1",
          tenancyId: "ten-1",
          checkoutDate: new Date("2026-12-10T00:00:00.000Z"),
          pendingAmountSnapshot: "2500.00",
          reason: "Relocation",
        },
      });

    const tenancyService = createTenancyService({
      tenancyRepo: {
        checkoutAtomically,
      } as never,
      tenantRepo: {} as never,
      roomRepo: {} as never,
      auditService: createMockAudit(),
      notificationService: service,
      resolveTenantUserId: vi.fn(async () => "tenant-user-1"),
      logger,
    });

    await tenancyService.checkoutTenancy("owner-1", "owner-1", "ten-1", {
      checkoutDate: "2026-12-10",
      reason: "Relocation",
    });
    await tenancyService.checkoutTenancy("owner-1", "owner-1", "ten-1", {
      checkoutDate: "2026-12-10",
      reason: "Relocation",
    });

    expect(calls).toHaveLength(2);
    expect(calls.map((c) => c.userId)).toEqual(["owner-1", "tenant-user-1"]);
    for (const call of calls) {
      expect(call).toMatchObject({
        eventType: "TENANT_CHECKOUT",
        channels: ["IN_APP", "PUSH"],
        idempotencyBaseKey: "tenant-checkout:ten-1",
        payload: {
          checkoutId: "chk-1",
          tenancyId: "ten-1",
          checkoutDate: "2026-12-10",
          pendingAmountSnapshot: "2500.00",
        },
      });
    }
  });

  it("swallows notification failures in dispatchSafely without throwing", async () => {
    const failingService: INotificationService = {
      dispatchEvent: vi.fn(async () => {
        throw new Error("FCM outage");
      }),
      listMyNotifications: vi.fn(),
      markAsRead: vi.fn(),
      markAllAsRead: vi.fn(),
      getPreferences: vi.fn(),
      updatePreferences: vi.fn(),
      registerDevice: vi.fn(),
      removeDevice: vi.fn(),
    };

    await expect(
      dispatchSafely(failingService, logger, {
        userId: "user-1",
        eventType: "PAYMENT_RECEIVED",
        title: "Payment Received",
        body: "Test",
        idempotencyBaseKey: "test:1",
        channels: ["IN_APP", "PUSH"],
      })
    ).resolves.toBeUndefined();
  });

  it("handles missing or malformed FCM credentials gracefully without throwing", async () => {
    const missingSender = createFcmPushSender({ logger });
    const missingRes = await missingSender.sendPush({
      tokens: ["tok-1"],
      title: "Hello",
      body: "World",
    });
    expect(missingRes.successCount).toBe(0);
    expect(missingRes.failureCount).toBe(1);
    expect(missingRes.errorMessage).toContain("not configured");

    const badKeySender = createFcmPushSender({
      projectId: "availrent",
      clientEmail: "firebase-adminsdk@availrent.iam.gserviceaccount.com",
      privateKey: '"not-a-valid-pem\\nline2"',
      logger,
    });
    const badRes = await badKeySender.sendPush({
      tokens: ["tok-1"],
      title: "Hello",
      body: "World",
    });
    expect(badRes.successCount).toBe(0);
    expect(badRes.failureCount).toBe(1);
    expect(badRes.errorMessage).toBeTruthy();
  });
});
