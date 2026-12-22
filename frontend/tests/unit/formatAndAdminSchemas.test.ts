import { describe, expect, it } from "vitest";
import { assignSubscriptionSchema } from "@/features/admin/schemas/assignSubscriptionSchema";
import { formatDateIst, formatInr } from "@/lib/utils/format";

describe("format utilities & assignSubscriptionSchema", () => {
  it("formats INR currency and IST DD/MM/YYYY dates", () => {
    expect(formatInr("12000.5")).toBe("₹12,000.50");
    expect(formatInr(null)).toBe("₹0.00");
    expect(formatDateIst("2026-12-20T00:00:00.000Z")).toBe("20/12/2026");
    expect(formatDateIst(null)).toBe("—");
  });

  it("validates planId UUID and end date after start date", () => {
    const valid = assignSubscriptionSchema.safeParse({
      planId: "00000000-0000-4000-8000-000000000001",
      state: "ACTIVE",
      startsAtDate: "2026-12-01",
      endsAtDate: "2027-01-01",
    });
    expect(valid.success).toBe(true);

    const invalidDateOrder = assignSubscriptionSchema.safeParse({
      planId: "00000000-0000-4000-8000-000000000001",
      state: "TRIAL",
      startsAtDate: "2026-12-10",
      endsAtDate: "2026-12-05",
    });
    expect(invalidDateOrder.success).toBe(false);
  });
});
