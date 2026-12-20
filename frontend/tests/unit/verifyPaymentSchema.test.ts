import { describe, expect, it } from "vitest";
import { assignSubscriptionFormSchema } from "@/features/admin/schemas/assignSubscriptionSchema";
import { verifySubscriptionPaymentSchema } from "@/features/subscriptions/schemas/verifyPaymentSchema";

describe("subscription and payment schemas", () => {
  it("requires rejectionReason when REJECTED and forbids it when VERIFIED", () => {
    expect(
      verifySubscriptionPaymentSchema.safeParse({
        decision: "VERIFIED",
      }).success
    ).toBe(true);

    expect(
      verifySubscriptionPaymentSchema.safeParse({
        decision: "VERIFIED",
        rejectionReason: "Should not be present",
      }).success
    ).toBe(false);

    expect(
      verifySubscriptionPaymentSchema.safeParse({
        decision: "REJECTED",
      }).success
    ).toBe(false);

    expect(
      verifySubscriptionPaymentSchema.safeParse({
        decision: "REJECTED",
        rejectionReason: "UTR mismatch",
      }).success
    ).toBe(true);
  });

  it("validates endsAt is after startsAt on subscription assignment", () => {
    const valid = assignSubscriptionFormSchema.safeParse({
      planId: "11111111-1111-4111-8111-111111111111",
      state: "ACTIVE",
      startsAt: "2026-12-01",
      endsAt: "2027-01-01",
    });
    expect(valid.success).toBe(true);

    const invalid = assignSubscriptionFormSchema.safeParse({
      planId: "11111111-1111-4111-8111-111111111111",
      state: "ACTIVE",
      startsAt: "2026-12-10",
      endsAt: "2026-12-01",
    });
    expect(invalid.success).toBe(false);
  });
});
